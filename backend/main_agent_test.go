package main

import "testing"

func TestMainAgentPlanIsFourSimpleDelegations(t *testing.T) {
	plan := toMaps(toMap(buildMainPlanMock(p4TestIssue(p4BugTitle, p4BugBody)))["plan"])
	if len(plan) != len(p4SubAgents) {
		t.Fatalf("主 Agent 委托 %d 个子 Agent，want %d", len(plan), len(p4SubAgents))
	}
	bindings := p4SubAgentSkillBindings()
	for i, item := range plan {
		agentKey := str(item["agent_key"])
		skillKey := str(item["skill"])
		if agentKey != p4SubAgents[i].Key {
			t.Errorf("plan[%d].agent_key = %q, want %q", i, agentKey, p4SubAgents[i].Key)
		}
		if bindings[agentKey] != skillKey {
			t.Errorf("plan[%d].skill = %q, want %q", i, skillKey, bindings[agentKey])
		}
		if str(item["owner"]) != "P4" {
			t.Errorf("plan[%d].owner = %q, want P4", i, str(item["owner"]))
		}
	}
}

func TestPipelineUsesNoLLMForMainOrSubAgents(t *testing.T) {
	// 显式 api 模式也必须在没有任何 LLM 配置时跑通；当前 tty 阶段不接最终 LLM。
	triage, trace, audit, err := runPipeline(p4TestIssue(p4BugTitle, p4BugBody), Settings{Mode: "api"})
	if err != nil {
		t.Fatalf("runPipeline without LLM config: %v", err)
	}
	if len(audit) == 0 || len(toMaps(triage["agentResults"])) == 0 {
		t.Fatalf("pipeline did not produce audit/agent results")
	}
	if len(toMaps(trace["events"])) == 0 {
		t.Fatalf("pipeline did not produce trace events")
	}
	for _, result := range toMaps(triage["agentResults"]) {
		key := str(result["agent"])
		data := toMap(result["data"])
		if _, ok := data["_llm"]; ok {
			t.Errorf("agent %s unexpectedly has _llm metadata", key)
		}
	}
	mainPlan := toMap(toMap(triage["mainAgent"])["plan"])
	if len(toMaps(mainPlan["plan"])) != len(p4SubAgents) {
		t.Fatalf("main plan step count = %d, want %d", len(toMaps(mainPlan["plan"])), len(p4SubAgents))
	}
}

func TestDefaultModeIsLocalSkills(t *testing.T) {
	t.Setenv("ISSUEPILOT_MODE", "")
	settings := getSettings()
	if settings.Mode != "mock" {
		t.Fatalf("default settings.Mode = %q, want mock", settings.Mode)
	}
}

func TestMainAgentDelegationCheck(t *testing.T) {
	plan := buildMainPlanMock(p4TestIssue(p4BugTitle, p4BugBody))
	if got := str(plan["delegation_check"]); got != "固定 4 路委托：每个子 Agent 只调用 1 个 Skill" {
		t.Errorf("delegation_check = %q", got)
	}
}
