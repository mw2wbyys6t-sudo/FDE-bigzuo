package main

import "fmt"

// P4 agents are deliberately thin: each sub-agent owns exactly one deterministic
// Skill. The final LLM is not wired here. An optional P4Brain can be supplied by
// the owner later; when it is nil the Skill result is returned as-is.
//
// Ownership: P4 (four sub-agents + four toolkits).
// Non-goals: no orchestration, no LLM provider configuration, no write actions.

// P4SkillInput carries the read-only context a P4 Skill is allowed to consume.
// Each Skill reads only the fields documented in its AllowedInputs list.
type P4SkillInput struct {
	Issue       map[string]any
	Precheck    map[string]any
	TypeResult  map[string]any
	Evidence    map[string]any
	LabelResult map[string]any
}

// P4Skill is a deterministic, read-only tool. It must never call an LLM or
// write to the Issue.
type P4Skill struct {
	Key           string
	DisplayName   string
	Owner         string
	AllowedInputs []string
	Description   string
	Call          func(P4SkillInput) map[string]any
}

// P4Brain is the extension point for the final LLM integration. The owner can
// implement this interface with an OpenAI-compatible client. The Skill is
// always called first; the brain receives the deterministic Skill result and
// may refine it. Returning (nil, nil) keeps the Skill result.
//
// Production code in this branch leaves the brain nil on purpose.
type P4Brain interface {
	Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error)
}

// P4BrainFunc adapts a function to P4Brain for tests or a future adapter.
type P4BrainFunc func(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error)

func (f P4BrainFunc) Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error) {
	return f(agentKey, input, skillResult)
}

// P4SubAgent binds one agent key to exactly one Skill. It intentionally has no
// orchestration logic of its own.
type P4SubAgent struct {
	Key          string
	Title        string
	Owner        string
	SkillKey     string
	InputSummary string
	DataAssets   []string
}

// P4AgentInvocation records the Skill call for tests, traces and audit-friendly
// UI metadata. SkillCalls must be 1 for every executed P4 sub-agent.
type P4AgentInvocation struct {
	AgentKey   string
	AgentTitle string
	Owner      string
	SkillKey   string
	SkillName  string
	SkillCalls int
	BrainUsed  bool
	DataAssets []string
}

var p4SkillOrder = []string{
	"classify_issue",
	"check_evidence",
	"match_labels_and_owner",
	"draft_reply",
}

var p4SkillRegistry = map[string]P4Skill{
	"classify_issue": {
		Key:           "classify_issue",
		DisplayName:   "类型识别工具包",
		Owner:         "P4",
		AllowedInputs: []string{"issue", "precheck"},
		Description:   "安全预检 + 类型规则判定 type / confidence / evidence_spans / security_signals，安全类零漏，低置信或冲突输出 unknown。",
		Call: func(in P4SkillInput) map[string]any {
			issue := p4NonNilMap(in.Issue)
			return classifyIssueMock(str(issue["title"]), str(issue["body"]))
		},
	},
	"check_evidence": {
		Key:           "check_evidence",
		DisplayName:   "证据核查工具包",
		Owner:         "P4",
		AllowedInputs: []string{"issue", "type_result"},
		Description:   "按类型检查复现步骤 / 日志 / 环境 / 期望与实际或需求的场景、目标、范围，缺失项与追问项由规则生成，不臆造证据。",
		Call: func(in P4SkillInput) map[string]any {
			return checkEvidenceMock(p4NonNilMap(in.Issue), p4NonNilMap(in.TypeResult))
		},
	},
	"match_labels_and_owner": {
		Key:           "match_labels_and_owner",
		DisplayName:   "标签负责人工具包",
		Owner:         "P4",
		AllowedInputs: []string{"issue", "type_result", "evidence_result"},
		Description:   "只读标签规范 / 模块表 / 负责人映射，输出白名单内标签与负责人候选；模块不明返回 pending_confirm。",
		Call: func(in P4SkillInput) map[string]any {
			return matchLabelsMock(p4NonNilMap(in.Issue), p4NonNilMap(in.TypeResult), p4NonNilMap(in.Evidence))
		},
	},
	"draft_reply": {
		Key:           "draft_reply",
		DisplayName:   "回复草稿工具包",
		Owner:         "P4",
		AllowedInputs: []string{"issue", "type_result", "evidence_result", "label_result", "precheck"},
		Description:   "按模板生成回复或追问草稿；安全类只出内部升级建议；承诺词 / 关闭表述 / 安全公开细节均被拦截。",
		Call: func(in P4SkillInput) map[string]any {
			return buildReplyMock(p4NonNilMap(in.Issue), p4NonNilMap(in.TypeResult), p4NonNilMap(in.Evidence), p4NonNilMap(in.LabelResult), p4NonNilMap(in.Precheck))
		},
	},
}

var p4SubAgents = []P4SubAgent{
	{Key: "type_triage", Title: "子 Agent 1 · 类型识别", Owner: "P4", SkillKey: "classify_issue", InputSummary: "只读 Issue 文本 + 安全预检", DataAssets: []string{"p4_type_triage_data.go", "p4_type_triage_safety_data.go"}},
	{Key: "evidence_check", Title: "子 Agent 2 · 证据核查", Owner: "P4", SkillKey: "check_evidence", InputSummary: "只读 Issue 内容 + 类型结果", DataAssets: []string{"p4_evidence_check_data.go"}},
	{Key: "label_owner", Title: "子 Agent 3 · 标签负责人", Owner: "P4", SkillKey: "match_labels_and_owner", InputSummary: "只读类型结果 + 证据结果 + 标签 / 模块 / 负责人表", DataAssets: []string{"p4_label_owner_data.go"}},
	{Key: "reply_draft", Title: "子 Agent 4 · 回复草稿", Owner: "P4", SkillKey: "draft_reply", InputSummary: "只读 Issue + 类型 + 证据 + 标签负责人结果 + 模板", DataAssets: []string{"p4_reply_draft_data.go"}},
}

var p4SubAgentByKey = map[string]P4SubAgent{}

func init() {
	if len(p4SkillOrder) != 4 || len(p4SkillRegistry) != 4 {
		panic("P4: 必须恰好提供 4 个 Skill")
	}
	if len(p4SubAgents) != 4 {
		panic("P4: 必须恰好提供 4 个子 Agent")
	}
	for _, key := range p4SkillOrder {
		if _, ok := p4SkillRegistry[key]; !ok {
			panic("P4: Skill 清单与注册表不一致: " + key)
		}
	}
	for _, agent := range p4SubAgents {
		if _, ok := p4SkillRegistry[agent.SkillKey]; !ok {
			panic("P4: 子 Agent 绑定了不存在的 Skill: " + agent.Key + " -> " + agent.SkillKey)
		}
		if len(agent.DataAssets) == 0 {
			panic("P4: 子 Agent 没有绑定数据表: " + agent.Key)
		}
		if _, exists := p4SubAgentByKey[agent.Key]; exists {
			panic("P4: 子 Agent key 重复: " + agent.Key)
		}
		p4SubAgentByKey[agent.Key] = agent
	}
}

// runP4SubAgent is the only entry point for executing a P4 sub-agent. It calls
// exactly one Skill, then optionally lets a P4Brain refine the result.
func runP4SubAgent(agentKey string, input P4SkillInput, brain P4Brain) (map[string]any, P4AgentInvocation, error) {
	agent, ok := p4SubAgentByKey[agentKey]
	inv := P4AgentInvocation{AgentKey: agentKey}
	if !ok {
		return nil, inv, fmt.Errorf("P4: 未知子 Agent: %s", agentKey)
	}
	inv.AgentTitle = agent.Title
	inv.Owner = agent.Owner
	inv.SkillKey = agent.SkillKey

	skill, ok := p4SkillRegistry[agent.SkillKey]
	if !ok {
		return nil, inv, fmt.Errorf("P4: 子 Agent %s 绑定的 Skill 不存在: %s", agentKey, agent.SkillKey)
	}
	inv.SkillName = skill.DisplayName
	inv.DataAssets = append([]string{}, agent.DataAssets...)

	// Normalise only the fields each Skill is allowed to read. This keeps a
	// sub-agent from accidentally depending on another agent's output.
	input.Issue = p4NonNilMap(input.Issue)
	input.Precheck = p4NonNilMap(input.Precheck)
	input.TypeResult = p4NonNilMap(input.TypeResult)
	input.Evidence = p4NonNilMap(input.Evidence)
	input.LabelResult = p4NonNilMap(input.LabelResult)

	output := skill.Call(input)
	if output == nil {
		output = map[string]any{}
	}
	inv.SkillCalls = 1

	if brain != nil {
		refined, err := brain.Think(agentKey, input, output)
		if err != nil {
			return nil, inv, fmt.Errorf("P4: 子 Agent %s 的 brain 调用失败: %w", agentKey, err)
		}
		inv.BrainUsed = true
		if refined != nil {
			// The optional LLM brain must not bypass the existing governance
			// guardrails. The deterministic Skill result is still the fallback
			// when the brain returns nil.
			guardCtx := map[string]any{
				"type_result": input.TypeResult,
				"evidence":    input.Evidence,
			}
			if err := postGuard(agentKey, refined, input.Precheck, guardCtx); err != nil {
				return nil, inv, fmt.Errorf("P4: 子 Agent %s 的 brain 输出未通过护栏: %w", agentKey, err)
			}
			output = refined
		}
	}

	if err := p4Validate(agentKey, output); err != nil {
		return nil, inv, fmt.Errorf("P4: 子 Agent %s 输出未通过契约校验: %w", agentKey, err)
	}

	// Metadata is deliberately attached to the output so the trace and the
	// Issue Detail page can prove which Skill each sub-agent ran. It is never
	// used as a substitute for the Skill result.
	output["_p4"] = map[string]any{
		"agent":       agent.Key,
		"owner":       agent.Owner,
		"skill":       skill.Key,
		"skill_name":  skill.DisplayName,
		"skill_calls": 1,
		"brain_used":  inv.BrainUsed,
		"data_assets": agent.DataAssets,
	}
	return output, inv, nil
}

func p4NonNilMap(in map[string]any) map[string]any {
	if in == nil {
		return map[string]any{}
	}
	return in
}

// p4SubAgentSkillBindings returns the one-to-one agent -> Skill map for tests,
// trace labels and the docs.
func p4SubAgentSkillBindings() map[string]string {
	out := make(map[string]string, len(p4SubAgents))
	for _, agent := range p4SubAgents {
		out[agent.Key] = agent.SkillKey
	}
	return out
}

// p4SkillDataAssets returns the data files owned by each P4 Skill. It is used by
// /api/config so the rule/data page can show where every toolkit's tables live.
func p4SkillDataAssets() map[string][]string {
	out := make(map[string][]string, len(p4SubAgents))
	for _, agent := range p4SubAgents {
		out[agent.SkillKey] = append([]string{}, agent.DataAssets...)
	}
	return out
}

// p4SkillDisplayName is used by docs/tests and future UI labels.
func p4SkillDisplayName(key string) string {
	if skill, ok := p4SkillRegistry[key]; ok {
		return skill.DisplayName
	}
	return ""
}
