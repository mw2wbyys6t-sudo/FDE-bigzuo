package main

import (
	"testing"
	"time"
)

func TestBuildSubAgentStagesByRoute(t *testing.T) {
	bug := buildSubAgentStages("bug")
	if bug.Mode != "dag-parallel" || len(bug.Stages) != 2 {
		t.Fatalf("bug plan = %+v", bug)
	}
	if !bug.Stages[0].Parallel || len(bug.Stages[0].Agents) != 2 || bug.Stages[0].Agents[0] != "evidence_check" || bug.Stages[0].Agents[1] != "label_owner" {
		t.Fatalf("bug analyze stage = %+v", bug.Stages[0])
	}
	if bug.Stages[1].Parallel || bug.Stages[1].Agents[0] != "reply_draft" {
		t.Fatalf("bug respond stage = %+v", bug.Stages[1])
	}
	if len(bug.SkippedAgents) != 0 {
		t.Fatalf("bug skippedAgents = %v", bug.SkippedAgents)
	}

	question := buildSubAgentStages("question")
	if len(question.Stages) != 2 || len(question.SkippedAgents) != 0 {
		t.Fatalf("question plan = %+v", question)
	}

	unknown := buildSubAgentStages("unknown")
	if len(unknown.SkippedAgents) != 3 || len(unknown.Stages) != 2 {
		t.Fatalf("unknown plan = %+v", unknown)
	}
}

func TestRunParallelAgentsExecutesConcurrently(t *testing.T) {
	started := make(chan string, 2)
	release := make(chan struct{})
	done := make(chan map[string]p4StageOutcome, 1)
	go func() {
		done <- runParallelAgents([]string{"a", "b"}, func(agentKey string) p4StageOutcome {
			started <- agentKey
			<-release
			return p4StageOutcome{Result: map[string]any{"agent": agentKey}}
		})
	}()

	seen := map[string]bool{}
	for i := 0; i < 2; i++ {
		select {
		case key := <-started:
			seen[key] = true
		case <-time.After(2 * time.Second):
			t.Fatal("agents did not start concurrently (barrier timeout)")
		}
	}
	if !seen["a"] || !seen["b"] {
		t.Fatalf("started agents = %v", seen)
	}
	close(release)
	select {
	case out := <-done:
		if len(out) != 2 || str(out["a"].Result["agent"]) != "a" || str(out["b"].Result["agent"]) != "b" {
			t.Fatalf("parallel outcomes = %#v", out)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("runParallelAgents did not finish")
	}
}

func TestReconcileLabelWithEvidenceAddsNeedsInfo(t *testing.T) {
	issue := p4TestIssue("上传大文件偶尔失败", p4IncompleteBugBody)
	typeResult, _, err := runP4SubAgent("type_triage", P4SkillInput{Issue: issue}, nil)
	if err != nil {
		t.Fatal(err)
	}
	evidence, _, err := runP4SubAgent("evidence_check", P4SkillInput{Issue: issue, TypeResult: typeResult}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if str(evidence["status"]) != "insufficient" {
		t.Fatalf("evidence status = %q, want insufficient", str(evidence["status"]))
	}
	// 并行阶段标签负责人拿不到证据结果，先独立执行 Skill。
	labelOnly, _, err := runP4SubAgent("label_owner", P4SkillInput{Issue: issue, TypeResult: typeResult}, nil)
	if err != nil {
		t.Fatal(err)
	}
	if contains(toStrings(labelOnly["labels"]), "needs-info") {
		t.Fatalf("label without evidence unexpectedly had needs-info: %v", labelOnly["labels"])
	}
	reconciled, added := reconcileLabelWithEvidence("bug", labelOnly, evidence)
	if len(added) != 1 || added[0] != "needs-info" {
		t.Fatalf("reconciled labels added = %v", added)
	}
	if !contains(toStrings(reconciled["labels"]), "needs-info") {
		t.Fatalf("reconciled labels = %v", reconciled["labels"])
	}
	if meta := toMap(reconciled["_orchestration"]); meta["reconciled_with_evidence"] != true {
		t.Fatalf("reconcile metadata = %#v", reconciled["_orchestration"])
	}

	security := p4TestIssue(p4SecurityTitle, p4SecurityBody)
	secEvidence := map[string]any{"status": "insufficient"}
	secLabel, _, err := runP4SubAgent("label_owner", P4SkillInput{Issue: security, TypeResult: map[string]any{"type": "security"}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	merged, secAdded := reconcileLabelWithEvidence("security", secLabel, secEvidence)
	if len(secAdded) != 0 || contains(toStrings(merged["labels"]), "needs-info") {
		t.Fatalf("security must not get needs-info: %#v", merged["labels"])
	}
}

func TestPipelineOrchestrationMetadata(t *testing.T) {
	issue := p4TestIssue(p4BugTitle, p4BugBody)
	triage, trace, _, err := runPipeline(issue, Settings{Mode: "mock"})
	if err != nil {
		t.Fatal(err)
	}
	orch := toMap(triage["orchestration"])
	if str(orch["framework"]) != "IssuePilot Orchestrator v1" || str(orch["mode"]) != "dag-parallel" || str(orch["route"]) != "bug" {
		t.Fatalf("orchestration meta = %#v", orch)
	}
	if traceOrch := toMap(trace["orchestration"]); str(traceOrch["route"]) != "bug" {
		t.Fatalf("trace orchestration meta missing: %#v", traceOrch)
	}
	if serial, critical := toFloat(orch["serialMs"], 0), toFloat(orch["criticalMs"], 0); critical >= serial {
		t.Fatalf("parallel stage did not reduce critical path: serial=%v critical=%v", serial, critical)
	}
	if saved := toFloat(orch["parallelSavedMs"], 0); saved <= 0 {
		t.Fatalf("parallelSavedMs = %v, want > 0", saved)
	}
	groups, ok := orch["parallelGroups"].([][]string)
	if !ok || len(groups) != 1 || len(groups[0]) != 2 {
		t.Fatalf("parallelGroups = %#v", orch["parallelGroups"])
	}
	executed := toStrings(orch["executedAgents"])
	for _, want := range []string{"type_triage", "evidence_check", "label_owner", "reply_draft"} {
		if !contains(executed, want) {
			t.Errorf("executedAgents missing %q: %v", want, executed)
		}
	}
	stages := toMaps(orch["stages"])
	if len(stages) != 4 { // classify / analyze / respond / aggregate
		t.Fatalf("stage count = %d, stages=%#v", len(stages), stages)
	}
	analyze := stages[1]
	if analyze["parallel"] != true || str(analyze["id"]) != "analyze" {
		t.Fatalf("analyze stage meta = %#v", analyze)
	}
	if statuses := toMap(analyze["agentStatuses"]); str(statuses["evidence_check"]) != "completed" || str(statuses["label_owner"]) != "completed" {
		t.Fatalf("analyze agent statuses = %#v", statuses)
	}

	// 主 Agent 委托单包含编排所需的阶段 / 并行分组 / 依赖字段。
	plan := toMaps(toMap(toMap(triage["mainAgent"])["plan"])["plan"])
	if len(plan) != 4 {
		t.Fatalf("plan tickets = %d", len(plan))
	}
	if toFloat(plan[0]["stage"], 0) != 1 || str(plan[1]["parallel_group"]) != "analyze" {
		t.Fatalf("plan ticket orchestration fields = %#v", plan)
	}
	if deps := toStrings(plan[3]["depends_on"]); !contains(deps, "evidence_check") || !contains(deps, "label_owner") {
		t.Fatalf("reply ticket depends_on = %v", deps)
	}

	// router 事件带出编排计划，轨迹页可直接展示。
	foundRouter := false
	for _, ev := range toMaps(trace["events"]) {
		if str(ev["agent"]) == "router" {
			foundRouter = true
			planInfo := toMap(toMap(ev["output"])["orchestration"])
			if str(planInfo["route"]) != "bug" || len(toMaps(planInfo["stages"])) != 2 {
				t.Fatalf("router orchestration output = %#v", planInfo)
			}
		}
	}
	if !foundRouter {
		t.Fatal("router event missing")
	}
}

func TestPipelineOrchestrationQuestionAndUnknownRoutes(t *testing.T) {
	question := p4TestIssue("如何配置代理访问私有仓库？", "公司网络需要代理，文档里没找到配置方式，请问怎么设置代理访问私有仓库？")
	triage, trace, _, err := runPipeline(question, Settings{Mode: "mock"})
	if err != nil {
		t.Fatal(err)
	}
	orch := toMap(triage["orchestration"])
	if str(orch["route"]) != "question" {
		t.Fatalf("question route = %q", str(orch["route"]))
	}
	if !contains(toStrings(orch["skippedAgents"]), "evidence_check") {
		t.Fatalf("question skippedAgents = %v", orch["skippedAgents"])
	}
	evStatus := ""
	for _, ev := range toMaps(trace["events"]) {
		if str(ev["agent"]) == "evidence_check" {
			evStatus = str(ev["status"])
		}
	}
	if evStatus != "skipped" {
		t.Fatalf("question evidence event status = %q, want skipped", evStatus)
	}

	unknown := p4TestIssue("asdf qwer", "123456")
	triage, _, _, err = runPipeline(unknown, Settings{Mode: "mock"})
	if err != nil {
		t.Fatal(err)
	}
	if str(triage["type"]) != "unknown" {
		t.Fatalf("unknown type = %q", str(triage["type"]))
	}
	orch = toMap(triage["orchestration"])
	if len(toStrings(orch["skippedAgents"])) != 3 {
		t.Fatalf("unknown skippedAgents = %v", orch["skippedAgents"])
	}
	stages := toMaps(orch["stages"])
	for _, st := range stages {
		if str(st["id"]) == "analyze" && str(st["status"]) != "skipped" {
			t.Fatalf("unknown analyze stage status = %q, want skipped", str(st["status"]))
		}
	}
}

func TestPipelineParallelReconciliationKeepsNeedsInfo(t *testing.T) {
	issue := p4TestIssue("上传大文件偶尔失败", p4IncompleteBugBody)
	triage, _, _, err := runPipeline(issue, Settings{Mode: "mock"})
	if err != nil {
		t.Fatal(err)
	}
	if !contains(toStrings(triage["labels"]), "needs-info") {
		t.Fatalf("triage labels = %v, want needs-info", triage["labels"])
	}
	labelResult := toMap(triage["labelResult"])
	if !contains(toStrings(labelResult["labels"]), "needs-info") {
		t.Fatalf("labelResult labels = %v, want needs-info", labelResult["labels"])
	}
	if meta := toMap(labelResult["_orchestration"]); meta["reconciled_with_evidence"] != true {
		t.Fatalf("label reconciliation metadata = %#v", labelResult["_orchestration"])
	}
	// 每个子 Agent 仍然只调用 1 次自己的 Skill。
	for _, key := range []string{"type_triage", "evidence_check", "label_owner", "reply_draft"} {
		result := p4AgentResultByKey(t, triage, key)
		if toFloat(result["skill_calls"], 0) != 1 {
			t.Errorf("%s skill_calls = %v, want 1", key, result["skill_calls"])
		}
	}
}
