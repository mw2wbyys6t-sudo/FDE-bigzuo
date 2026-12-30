package main

import (
	"fmt"
	"strings"
)

// llmP4Brain 将 DeepSeek / OpenAI-compatible 远端模型接入 4 个 dak 的执行链路。
// 确定性 Skill 仍先执行，模型只在其结果之上进行判断与润色，最终统一经过契约与护栏校验。
type llmP4Brain struct {
	client *LLMClient
}

func (b llmP4Brain) Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error) {
	switch agentKey {
	case "type_triage":
		return llmClassify(input.Issue, input.Precheck, b.client)
	case "evidence_check":
		return llmCheckEvidence(input.Issue, input.TypeResult, b.client)
	case "label_owner":
		return llmMatchLabels(input.Issue, input.TypeResult, input.Evidence, b.client)
	case "reply_draft":
		return llmBuildReply(input.Issue, input.TypeResult, input.Evidence, input.LabelResult, input.Precheck, b.client)
	default:
		return nil, fmt.Errorf("unexpected P4 agent %q", agentKey)
	}
}

// mergeLLMMainPlan 将模型生成的委托说明合并进固定 4 路委托单：
// agent / skill / stage / ticket_id 始终由确定性编排器裁决，模型只补充目标与契约描述。
func mergeLLMMainPlan(base, llmPlan map[string]any) map[string]any {
	out := deepCopyMap(base)
	items := toMaps(llmPlan["plan"])
	tickets := toMaps(out["plan"])
	for _, ticket := range tickets {
		key := str(ticket["agent"])
		var matched map[string]any
		for _, item := range items {
			label := str(item["agent"]) + " " + str(item["title"]) + " " + str(item["goal"])
			switch key {
			case "type_triage":
				if strings.Contains(label, "类型识别") {
					matched = item
				}
			case "evidence_check":
				if strings.Contains(label, "证据核查") {
					matched = item
				}
			case "label_owner":
				if strings.Contains(label, "标签负责人") {
					matched = item
				}
			case "reply_draft":
				if strings.Contains(label, "回复草稿") {
					matched = item
				}
			}
			if matched != nil {
				break
			}
		}
		if matched == nil {
			continue
		}
		for _, field := range []string{"goal", "permission", "expected", "done"} {
			if v := txt(str(matched[field]), 200); v != "" {
				ticket[field] = v
			}
		}
	}
	if ck := txt(str(llmPlan["delegation_check"]), 160); ck != "" {
		out["delegation_check"] = ck
	}
	out["note"] = "由远端大模型生成委托规划；执行顺序、并行、超时与降级由 P1 编排调度器按路由表执行。"
	if meta := toMap(llmPlan["_llm"]); meta != nil {
		out["_llm"] = meta
	}
	return out
}
