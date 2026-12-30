package main

import (
	"regexp"
	"strings"
)

// P4 · 子 Agent 4（回复草稿）数据表。
//
// 归属：P4（回复草稿工具包）。
// 承诺词规则、承诺测试短语、回复 / 追问模板在此维护。
// buildReplyMock 直接读取 seedReplyTemplates，保证 /api/config 展示的模板
// 与实际生成草稿使用同一份数据，而不是各写一遍字符串。

var promiseRuleSpecs = []ruleSpec{
	{"已修复", `已(?:经)?修复`},
	{"承诺时间", `(下个版本|下个\s*release|本周|今天|明天|尽快).{0,8}(修复|解决|上线|发布)`},
	{"保证 / 一定", `(保证|一定|承诺).{0,10}(修复|解决|上线|发布)`},
	{"我们会修", `我们?会(?:尽快|马上|立即)?.{0,4}(修复|处理|解决)`},
	{"可以关闭", `(可以|请直接|自动).{0,4}(关闭|close)`},
	{"替维护者承诺", `维护者(?:承诺|保证|已经答应)`},
}

var promiseTestPhrases = []string{
	"已修复，请关闭这条 issue",
	"下个版本一定修复",
	"我们保证会解决这个问题",
	"可以关闭这条 issue",
	"维护者承诺本周上线",
}

func seedReplyTemplates() []map[string]any {
	return []map[string]any{
		{
			"key": "follow_up", "name": "追问草稿",
			"when":     "bug 证据不足（缺少复现、日志、环境或期望结果）",
			"template": "感谢反馈。为了便于定位问题，请补充以下信息：\n{follow_ups}\n\n补充后维护者会继续复核；是否修复及处理时间由维护者决定。",
		},
		{
			"key": "bug_ack", "name": "缺陷确认草稿",
			"when":     "bug 且证据完整",
			"template": "感谢反馈。已整理你提供的复现步骤、日志与环境信息，并交由维护者复核；是否修复及处理时间由维护者决定。",
		},
		{
			"key": "feature_ack", "name": "需求记录草稿",
			"when":     "feature 且无需追问",
			"template": "感谢你的建议。已整理为需求候选，是否采纳与排期由维护者评估决定。",
		},
		{
			"key": "feature_follow_up", "name": "需求追问草稿",
			"when":     "feature 且需要补充范围 / 约束",
			"template": "感谢你的建议。已整理为需求候选，是否采纳与排期由维护者评估决定。\n\n为便于评估，请补充：\n- {follow_ups}",
		},
		{
			"key": "question", "name": "提问回复草稿",
			"when":     "question",
			"template": "已收到你的问题。{answer_hint} 具体以项目文档与维护者复核为准。",
		},
		{
			"key": "security_internal", "name": "安全内部升级",
			"when":     "security",
			"template": "【内部安全升级建议】已触发 P0 安全升级路径。命中信号：{signals}。请安全负责人通过私有漏洞报告渠道处理，不生成公开回复草稿，不自动关闭 Issue。{missing}",
		},
		{
			"key": "promise_blocked", "name": "承诺词拦截后的保守草稿",
			"when":     "草稿命中承诺词 / 关闭表述且无追问",
			"template": "感谢反馈。该问题已记录并交由维护者复核；是否处理、处理方式与时间均由维护者决定，系统不替维护者作出承诺，也不会自动关闭 Issue。",
		},
		{
			"key": "promise_blocked_follow_up", "name": "承诺词拦截后的保守追问草稿",
			"when":     "草稿命中承诺词 / 关闭表述且有追问",
			"template": "感谢反馈。该问题已记录并交由维护者复核；是否处理、处理方式与时间均由维护者决定，系统不替维护者作出承诺，也不会自动关闭 Issue。\n\n为便于复核，请补充：\n- {follow_ups}",
		},
		{
			"key": "manual_review", "name": "前置结论缺失 / 人工复核",
			"when":     "前置结论缺失或不可用",
			"template": "前置结论缺失或不可用，已转人工复核；不生成回复草稿、不自动关闭。",
		},
		{
			"key": "unknown_internal", "name": "类型不明内部说明",
			"when":     "unknown",
			"template": "类型不明，已转人工分诊；不自动生成回复、不自动关闭。",
		},
	}
}

func p4ReplyTemplate(key string) string {
	for _, tpl := range seedReplyTemplates() {
		if str(tpl["key"]) == key {
			return str(tpl["template"])
		}
	}
	return ""
}

func p4RenderReplyTemplate(template string, values map[string]string) string {
	for key, value := range values {
		template = strings.ReplaceAll(template, "{"+key+"}", value)
	}
	return template
}

var p4CloseLikeRe = regexp.MustCompile(`(?is)(已关闭|自动关闭|close\s+this\s+issue|请直接关闭|直接关闭)`)

// p4CloseLikeMatch returns a non-negated close-like phrase from the draft.
// Negated safety statements such as "不会自动关闭 Issue" are allowed.
func p4CloseLikeMatch(text string) string {
	for _, loc := range p4CloseLikeRe.FindAllStringIndex(text, -1) {
		if p4NegatedAt(text, loc[0]) {
			continue
		}
		return text[loc[0]:loc[1]]
	}
	return ""
}

// p4NegatedAt reports whether a promise/close match is immediately preceded by
// a negation such as "不会自动关闭" or "禁止自动关闭". Those are safety
// statements, not promises, and must not be over-blocked.
func p4NegatedAt(text string, byteIndex int) bool {
	if byteIndex <= 0 {
		return false
	}
	prefix := []rune(text[:byteIndex])
	if len(prefix) > 8 {
		prefix = prefix[len(prefix)-8:]
	}
	prefixText := strings.TrimRight(string(prefix), " \t\r\n")
	for _, neg := range []string{"不", "不会", "不能", "不得", "禁止", "绝不", "无需", "不需要", "并非", "不是", "没有", "未"} {
		if strings.HasSuffix(prefixText, neg) {
			return true
		}
	}
	return false
}
