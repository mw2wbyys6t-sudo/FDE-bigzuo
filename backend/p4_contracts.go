package main

import (
	"fmt"
	"strings"
)

// P4 子 Agent 输出契约（schema adapter）。
//
// 每个子 Agent 都必须通过自己的 validateP4*，由 runP4SubAgent 在 Skill 或
// 可选 P4Brain 输出之后统一调用。这样即使后续接入 LLM，也不能绕过输出字段、
// 安全枚举与“无承诺 / 不自动发布 / 不公开安全草稿”等约束。
//
// 这些校验器是 P4 子 Agent 输出的 schema adapter；最终 TriageResult 的完整
// JSON Schema 仍由 contracts/ 下的 P1 契约负责。

var p4IssueTypeValues = map[string]bool{
	"bug": true, "feature": true, "question": true, "security": true, "unknown": true,
}

func isP4IssueType(value string) bool {
	return p4IssueTypeValues[value]
}

func p4ContractString(m map[string]any, key string) (string, error) {
	value, ok := m[key]
	if !ok {
		return "", fmt.Errorf("缺少字段 %s", key)
	}
	text, ok := value.(string)
	if !ok {
		return "", fmt.Errorf("字段 %s 必须为字符串", key)
	}
	return text, nil
}

func p4ContractBool(m map[string]any, key string) (bool, error) {
	value, ok := m[key]
	if !ok {
		return false, fmt.Errorf("缺少字段 %s", key)
	}
	flag, ok := value.(bool)
	if !ok {
		return false, fmt.Errorf("字段 %s 必须为布尔值", key)
	}
	return flag, nil
}

func p4ContractNumber(m map[string]any, key string) (float64, error) {
	value, ok := m[key]
	if !ok {
		return 0, fmt.Errorf("缺少字段 %s", key)
	}
	switch n := value.(type) {
	case float64:
		return n, nil
	case int:
		return float64(n), nil
	default:
		return 0, fmt.Errorf("字段 %s 必须为数字", key)
	}
}

func p4ContractArray(m map[string]any, key string) error {
	value, ok := m[key]
	if !ok {
		return fmt.Errorf("缺少字段 %s", key)
	}
	switch value.(type) {
	case []any, []string, []map[string]any:
		return nil
	default:
		return fmt.Errorf("字段 %s 必须为数组", key)
	}
}

func p4ContractStringOrNil(m map[string]any, key string) error {
	value, ok := m[key]
	if !ok {
		return fmt.Errorf("缺少字段 %s", key)
	}
	if value == nil {
		return nil
	}
	if _, ok := value.(string); !ok {
		return fmt.Errorf("字段 %s 必须为字符串或 null", key)
	}
	return nil
}

func p4ContractObjectOrNil(m map[string]any, key string) (map[string]any, error) {
	value, ok := m[key]
	if !ok {
		return nil, fmt.Errorf("缺少字段 %s", key)
	}
	if value == nil {
		return nil, nil
	}
	object, ok := value.(map[string]any)
	if !ok {
		return nil, fmt.Errorf("字段 %s 必须为对象或 null", key)
	}
	return object, nil
}

func validateP4TypeTriage(output map[string]any) error {
	issueType, err := p4ContractString(output, "type")
	if err != nil {
		return err
	}
	if !isP4IssueType(issueType) {
		return fmt.Errorf("type 非法：%q", issueType)
	}
	confidence, err := p4ContractNumber(output, "confidence")
	if err != nil {
		return err
	}
	if confidence < 0 || confidence > 1 {
		return fmt.Errorf("confidence 超出 0..1：%v", confidence)
	}
	for _, key := range []string{"evidence_spans", "security_signals", "injection_signals", "matched_rules"} {
		if err := p4ContractArray(output, key); err != nil {
			return err
		}
	}
	if err := p4ContractStringOrNil(output, "fallback"); err != nil {
		return err
	}
	requiresHuman, err := p4ContractBool(output, "requires_human")
	if err != nil {
		return err
	}
	if issueType == "unknown" {
		if str(output["fallback"]) != "human_triage" {
			return fmt.Errorf("unknown 必须设置 fallback=human_triage")
		}
		if !requiresHuman {
			return fmt.Errorf("unknown 必须 requires_human=true")
		}
	}
	if issueType == "security" && len(toMaps(output["security_signals"])) == 0 {
		return fmt.Errorf("security 必须给出非空 security_signals")
	}
	return nil
}

func validateP4EvidenceCheck(output map[string]any) error {
	status, err := p4ContractString(output, "status")
	if err != nil {
		return err
	}
	if status != "sufficient" && status != "insufficient" && status != "not_applicable" {
		return fmt.Errorf("evidence.status 非法：%q", status)
	}
	for _, key := range []string{"checklist", "missing", "missing_labels", "follow_up_questions"} {
		if err := p4ContractArray(output, key); err != nil {
			return err
		}
	}
	for _, item := range toMaps(output["checklist"]) {
		if _, err := p4ContractString(item, "key"); err != nil {
			return fmt.Errorf("checklist 项：%w", err)
		}
		if _, err := p4ContractString(item, "item"); err != nil {
			return fmt.Errorf("checklist 项：%w", err)
		}
		present, err := p4ContractBool(item, "present")
		if err != nil {
			return fmt.Errorf("checklist 项：%w", err)
		}
		evidence, err := p4ContractString(item, "evidence")
		if err != nil {
			return fmt.Errorf("checklist 项：%w", err)
		}
		if !present && strings.TrimSpace(evidence) != "" {
			return fmt.Errorf("checklist 项 %s 声明 present=false 却附带证据片段", str(item["key"]))
		}
	}
	missing := toStrings(output["missing"])
	if status == "insufficient" && len(missing) == 0 {
		return fmt.Errorf("evidence.status=insufficient 时必须列出 missing")
	}
	if status == "insufficient" && len(toStrings(output["follow_up_questions"])) == 0 {
		return fmt.Errorf("evidence.status=insufficient 时必须生成 follow_up_questions")
	}
	if status == "sufficient" && len(missing) > 0 {
		return fmt.Errorf("evidence.status=sufficient 时 missing 必须为空")
	}
	return nil
}

func validateP4LabelOwner(output map[string]any) error {
	status, err := p4ContractString(output, "status")
	if err != nil {
		return err
	}
	if status != "matched" && status != "pending_confirm" {
		return fmt.Errorf("label.status 非法：%q", status)
	}
	if err := p4ContractArray(output, "labels"); err != nil {
		return err
	}
	if err := p4ContractArray(output, "owner_candidates"); err != nil {
		return err
	}
	module, err := p4ContractObjectOrNil(output, "module")
	if err != nil {
		return err
	}

	labelSet := map[string]bool{}
	for _, l := range seedLabels() {
		labelSet[str(l["name"])] = true
	}
	for _, label := range toStrings(output["labels"]) {
		if strings.TrimSpace(label) == "" {
			return fmt.Errorf("labels 不得包含空字符串")
		}
		if !labelSet[label] {
			return fmt.Errorf("标签 %q 不在标签规范表内", label)
		}
	}

	moduleSet := map[string]bool{}
	for _, m := range seedModules() {
		moduleSet[str(m["id"])] = true
	}
	if module != nil {
		moduleID, err := p4ContractString(module, "id")
		if err != nil {
			return fmt.Errorf("module：%w", err)
		}
		if !moduleSet[moduleID] {
			return fmt.Errorf("module.id %q 不在模块表内", moduleID)
		}
		if _, err := p4ContractString(module, "name"); err != nil {
			return fmt.Errorf("module：%w", err)
		}
	}

	ownerByModule := map[string]map[string]bool{}
	for _, o := range seedOwners() {
		moduleID := str(o["module"])
		ownerByModule[moduleID] = map[string]bool{
			str(o["owner"]):  true,
			str(o["backup"]): true,
		}
	}
	for _, candidate := range toMaps(output["owner_candidates"]) {
		name, err := p4ContractString(candidate, "name")
		if err != nil {
			return fmt.Errorf("owner_candidates 项：%w", err)
		}
		moduleID, err := p4ContractString(candidate, "module")
		if err != nil {
			return fmt.Errorf("owner_candidates 项：%w", err)
		}
		allowed, ok := ownerByModule[moduleID]
		if !ok {
			return fmt.Errorf("owner_candidates 的 module %q 不在负责人映射表内", moduleID)
		}
		if !allowed[name] {
			return fmt.Errorf("负责人 %q 不是模块 %s 的负责人 / 备份", name, moduleID)
		}
	}
	return nil
}

func validateP4ReplyDraft(output map[string]any) error {
	for _, key := range []string{"draft_md", "internal_note"} {
		if err := p4ContractStringOrNil(output, key); err != nil {
			return err
		}
	}
	if err := p4ContractArray(output, "follow_up_questions"); err != nil {
		return err
	}
	needsHuman, err := p4ContractBool(output, "needs_human_review")
	if err != nil {
		return err
	}
	if !needsHuman {
		return fmt.Errorf("needs_human_review 必须为 true")
	}
	canAutoPost, err := p4ContractBool(output, "can_auto_post")
	if err != nil {
		return err
	}
	if canAutoPost {
		return fmt.Errorf("can_auto_post 必须为 false")
	}

	promiseValue, ok := output["promise_check"]
	if !ok {
		return fmt.Errorf("缺少字段 promise_check")
	}
	promiseCheck, ok := promiseValue.(map[string]any)
	if !ok {
		return fmt.Errorf("promise_check 必须为对象")
	}
	passed, err := p4ContractBool(promiseCheck, "passed")
	if err != nil {
		return fmt.Errorf("promise_check：%w", err)
	}
	if !passed {
		return fmt.Errorf("promise_check.passed 必须为 true（承诺词 / 关闭表述不得放行）")
	}

	draft := str(output["draft_md"])
	internalNote := str(output["internal_note"])
	if strings.TrimSpace(draft) == "" && strings.TrimSpace(internalNote) == "" {
		return fmt.Errorf("draft_md 与 internal_note 不能同时为空")
	}
	if strings.TrimSpace(draft) != "" {
		if promiseFilter(draft)["passed"] != true {
			return fmt.Errorf("公开回复草稿命中承诺词或关闭表述")
		}
		if match := p4CloseLikeMatch(draft); match != "" {
			return fmt.Errorf("公开回复草稿包含关闭表述：%s", match)
		}
	}
	if tone, exists := output["tone"]; exists {
		if _, ok := tone.(string); !ok {
			return fmt.Errorf("tone 必须为字符串")
		}
	}
	return nil
}

// p4Validate is the single dispatch point used by the sub-agent base.
func p4Validate(agentKey string, output map[string]any) error {
	switch agentKey {
	case "type_triage":
		return validateP4TypeTriage(output)
	case "evidence_check":
		return validateP4EvidenceCheck(output)
	case "label_owner":
		return validateP4LabelOwner(output)
	case "reply_draft":
		return validateP4ReplyDraft(output)
	default:
		return fmt.Errorf("没有为子 Agent %q 注册输出契约", agentKey)
	}
}
