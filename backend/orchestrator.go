package main

import (
	"fmt"
	"strings"
	"sync"
)

// 编排层：主 Agent 负责“委托规划 → 汇总裁决”两阶段，编排调度器负责把委托单
// 展开为依赖阶段（stage），并在同一阶段内并行调度互不依赖的子 Agent。
//
// 红线保持不变：
//   - 编排器只读，不产生写回动作，不自动关闭 Issue；
//   - 每个子 Agent 仍只调用自己的唯一确定性 Skill（SkillCalls 恒为 1）；
//   - 路由、跳过、并行与失败降级全部由确定性代码决定，不交给模型。

// OrchestrationStageSpec 是一个执行阶段；同阶段内 Agents 可并发执行。
type OrchestrationStageSpec struct {
	ID        string
	Title     string
	Agents    []string
	Parallel  bool
	DependsOn []string
}

// OrchestrationPlan 是路由确定后的子 Agent 执行计划（不含类型识别本身）。
type OrchestrationPlan struct {
	Route         string
	Mode          string
	Stages        []OrchestrationStageSpec
	SkippedAgents []string
	Summary       string
}

// buildSubAgentStages 根据 Issue 类型把主 Agent 的 4 路委托展开为阶段图。
// question 路由下证据核查按路由跳过，但仍调用同一 Skill 生成 not_applicable
// 结果以保持输出契约稳定；unknown 直接人工兜底，不执行子 Agent。
func buildSubAgentStages(issueType string) OrchestrationPlan {
	switch issueType {
	case "unknown":
		return OrchestrationPlan{
			Route: issueType,
			Mode:  "sequential",
			Stages: []OrchestrationStageSpec{
				{ID: "analyze", Title: "证据核查 ∥ 标签负责人（按路由跳过）", Agents: []string{"evidence_check", "label_owner"}, Parallel: true, DependsOn: []string{"type_triage"}},
				{ID: "respond", Title: "回复草稿（按路由跳过）", Agents: []string{"reply_draft"}, Parallel: false, DependsOn: []string{"analyze"}},
			},
			SkippedAgents: []string{"evidence_check", "label_owner", "reply_draft"},
			Summary:       "类型不明：跳过 3 个子 Agent，主 Agent 直接转人工分诊",
		}
	case "question":
		return OrchestrationPlan{
			Route: issueType,
			Mode:  "dag-parallel",
			Stages: []OrchestrationStageSpec{
				{ID: "analyze", Title: "证据核查（按路由跳过）∥ 标签负责人", Agents: []string{"evidence_check", "label_owner"}, Parallel: true, DependsOn: []string{"type_triage"}},
				{ID: "respond", Title: "回复草稿", Agents: []string{"reply_draft"}, Parallel: false, DependsOn: []string{"analyze"}},
			},
			Summary: "提问类：证据核查按路由跳过，标签负责人 → 回复草稿 → 主 Agent 汇总",
		}
	default:
		return OrchestrationPlan{
			Route: issueType,
			Mode:  "dag-parallel",
			Stages: []OrchestrationStageSpec{
				{ID: "analyze", Title: "证据核查 ∥ 标签负责人（并行）", Agents: []string{"evidence_check", "label_owner"}, Parallel: true, DependsOn: []string{"type_triage"}},
				{ID: "respond", Title: "回复草稿", Agents: []string{"reply_draft"}, Parallel: false, DependsOn: []string{"analyze"}},
			},
			Summary: fmt.Sprintf("%s 路由：证据核查 ∥ 标签负责人 并行分析 → 回复草稿 → 主 Agent 汇总", issueType),
		}
	}
}

func orchestrationPlanInfo(plan OrchestrationPlan) map[string]any {
	stages := make([]map[string]any, 0, len(plan.Stages))
	for _, stage := range plan.Stages {
		stages = append(stages, map[string]any{
			"id":         stage.ID,
			"title":      stage.Title,
			"agents":     append([]string{}, stage.Agents...),
			"parallel":   stage.Parallel,
			"depends_on": append([]string{}, stage.DependsOn...),
		})
	}
	return map[string]any{
		"route":          plan.Route,
		"mode":           plan.Mode,
		"stages":         stages,
		"skipped_agents": append([]string{}, plan.SkippedAgents...),
		"summary":        plan.Summary,
	}
}

type p4StageOutcome struct {
	AgentKey string
	Result   map[string]any
	Inv      P4AgentInvocation
	Err      error
}

// runParallelAgents 并发执行同一阶段内的多个子 Agent，并按输入顺序返回结果。
func runParallelAgents(agents []string, task func(agentKey string) p4StageOutcome) map[string]p4StageOutcome {
	out := make(map[string]p4StageOutcome, len(agents))
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, agentKey := range agents {
		wg.Add(1)
		go func(key string) {
			defer wg.Done()
			outcome := task(key)
			outcome.AgentKey = key
			mu.Lock()
			out[key] = outcome
			mu.Unlock()
		}(agentKey)
	}
	wg.Wait()
	return out
}

// runSubAgentStage 执行一个阶段：并行阶段内子 Agent 同时运行，顺序阶段逐个运行。
func runSubAgentStage(stage OrchestrationStageSpec, provider func(agentKey string) P4SkillInput, brain P4Brain) map[string]p4StageOutcome {
	task := func(agentKey string) p4StageOutcome {
		result, inv, err := runP4SubAgent(agentKey, provider(agentKey), brain)
		return p4StageOutcome{AgentKey: agentKey, Result: result, Inv: inv, Err: err}
	}
	if stage.Parallel && len(stage.Agents) > 1 {
		return runParallelAgents(stage.Agents, task)
	}
	out := make(map[string]p4StageOutcome, len(stage.Agents))
	for _, agentKey := range stage.Agents {
		out[agentKey] = task(agentKey)
	}
	return out
}

// reconcileLabelWithEvidence 在并行执行后，把证据不足的结论对账回标签结果。
// 两个子 Agent 仍然各自只调用 1 次 Skill；这里只做确定性的结果合并，
// 行为与顺序执行时 label_owner 直接读取 evidence 结果保持一致。
func reconcileLabelWithEvidence(issueType string, labelResult, evidenceResult map[string]any) (map[string]any, []string) {
	if labelResult == nil || issueType == "security" || str(evidenceResult["status"]) != "insufficient" {
		return labelResult, nil
	}
	labels := toStrings(labelResult["labels"])
	if contains(labels, "needs-info") {
		return labelResult, nil
	}
	updated := deepCopyMap(labelResult)
	labels = append(labels, "needs-info")
	updated["labels"] = labels
	if module := toMap(updated["module"]); module != nil {
		if owners := toMaps(updated["owner_candidates"]); len(owners) > 0 {
			updated["summary"] = fmt.Sprintf("命中模块「%s」，建议标签 %s；负责人候选 %s。",
				str(module["name"]), strings.Join(labels, ", "), str(owners[0]["name"]))
		}
	} else if str(updated["status"]) == "pending_confirm" {
		updated["summary"] = fmt.Sprintf("模块不明，已标记 needs-confirm，等待人工确认；建议标签 %s。", strings.Join(labels, ", "))
	}
	updated["_orchestration"] = map[string]any{
		"reconciled_with_evidence": true,
		"added_labels":             []string{"needs-info"},
	}
	return updated, []string{"needs-info"}
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// orchestrationTrace 组装写入 trace / triage / router 事件的编排元数据。
func orchestrationTrace(plan OrchestrationPlan, stageMetas []map[string]any, executed, skipped []string, parallelGroups [][]string, serialMs, criticalMs int) map[string]any {
	if executed == nil {
		executed = []string{}
	}
	if skipped == nil {
		skipped = []string{}
	}
	if stageMetas == nil {
		stageMetas = []map[string]any{}
	}
	if parallelGroups == nil {
		parallelGroups = [][]string{}
	}
	return map[string]any{
		"framework":       "IssuePilot Orchestrator v1",
		"mode":            plan.Mode,
		"route":           plan.Route,
		"summary":         plan.Summary,
		"stages":          stageMetas,
		"executedAgents":  executed,
		"skippedAgents":   skipped,
		"parallelGroups":  parallelGroups,
		"serialMs":        serialMs,
		"criticalMs":      criticalMs,
		"parallelSavedMs": maxInt(serialMs-criticalMs, 0),
		"mainAgent": map[string]any{
			"plan":           "main_plan",
			"aggregate":      "main_aggregate",
			"consumedAgents": executed,
			"governanceHeld": true,
		},
	}
}
