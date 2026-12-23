package main

import (
	"fmt"
	"os"
	"testing"
)

// deepSeekP4Brain is an explicit, opt-in test brain. It is never used by the
// production pipeline in this branch. The owner can replace it with the final
// LLM adapter later.
type deepSeekP4Brain struct {
	client *LLMClient
}

func (b deepSeekP4Brain) Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error) {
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

// TestP4AgentsWithDeepSeekBrainSmoke is skipped by default. To run it:
//
//	$env:P4_TEST_REMOTE_BRAIN="1"
//	$env:P4_TEST_DEEPSEEK_API_KEY="<key>"   # never commit this
//	go test ./... -run TestP4AgentsWithDeepSeekBrainSmoke -v
//
// It exercises the P4Brain extension point with DeepSeek. The deterministic
// Skill is still called once per agent; the remote model only refines it.
func TestP4AgentsWithDeepSeekBrainSmoke(t *testing.T) {
	if os.Getenv("P4_TEST_REMOTE_BRAIN") != "1" {
		t.Skip("remote brain test disabled; set P4_TEST_REMOTE_BRAIN=1 to run")
	}
	apiKey := firstNonEmpty(
		os.Getenv("P4_TEST_DEEPSEEK_API_KEY"),
		os.Getenv("DEEPSEEK_API_KEY"),
		os.Getenv("LLM_DEEPSEEK_API_KEY"),
	)
	if apiKey == "" {
		t.Skip("no DeepSeek API key in P4_TEST_DEEPSEEK_API_KEY / DEEPSEEK_API_KEY / LLM_DEEPSEEK_API_KEY")
	}
	baseURL := firstNonEmpty(os.Getenv("P4_TEST_DEEPSEEK_BASE_URL"), "https://api.deepseek.com/v1")
	model := firstNonEmpty(os.Getenv("P4_TEST_DEEPSEEK_MODEL"), "deepseek-chat")
	settings := Settings{
		Mode: "api", Provider: "deepseek", BaseURL: baseURL, APIKey: apiKey,
		Model: model, TimeoutSecond: 60, Temperature: 0.0, MaxTokens: 1600,
	}
	client := NewLLMClient(settings)
	if !client.settings.Configured() {
		t.Fatal("test brain settings are not configured")
	}
	brain := deepSeekP4Brain{client: client}
	issue := p4TestIssue(p4BugTitle, p4BugBody)
	pre := securityPrecheck(str(issue["title"]) + "\n" + str(issue["body"]))

	typeOut, typeInv, err := runP4SubAgent("type_triage", P4SkillInput{Issue: issue, Precheck: pre}, brain)
	if err != nil {
		t.Fatalf("type_triage with remote brain: %v", err)
	}
	if !typeInv.BrainUsed || typeInv.SkillCalls != 1 || typeInv.SkillKey != "classify_issue" {
		t.Fatalf("type_triage invocation = %+v", typeInv)
	}
	if tOut := str(typeOut["type"]); tOut != "bug" {
		t.Fatalf("DeepSeek type = %q, want bug (output=%#v)", tOut, typeOut)
	}
	if _, ok := typeOut["confidence"].(float64); !ok {
		t.Fatalf("DeepSeek confidence missing: %#v", typeOut["confidence"])
	}

	evidenceOut, evidenceInv, err := runP4SubAgent("evidence_check", P4SkillInput{Issue: issue, Precheck: pre, TypeResult: typeOut}, brain)
	if err != nil {
		t.Fatalf("evidence_check with remote brain: %v", err)
	}
	if !evidenceInv.BrainUsed || evidenceInv.SkillCalls != 1 {
		t.Fatalf("evidence invocation = %+v", evidenceInv)
	}
	if _, ok := evidenceOut["checklist"]; !ok {
		t.Fatalf("DeepSeek evidence checklist missing: %#v", evidenceOut)
	}

	labelOut, labelInv, err := runP4SubAgent("label_owner", P4SkillInput{Issue: issue, Precheck: pre, TypeResult: typeOut, Evidence: evidenceOut}, brain)
	if err != nil {
		t.Fatalf("label_owner with remote brain: %v", err)
	}
	if !labelInv.BrainUsed || labelInv.SkillCalls != 1 {
		t.Fatalf("label invocation = %+v", labelInv)
	}
	if len(toStrings(labelOut["labels"])) == 0 {
		t.Fatalf("DeepSeek label result is empty: %#v", labelOut)
	}

	replyOut, replyInv, err := runP4SubAgent("reply_draft", P4SkillInput{Issue: issue, Precheck: pre, TypeResult: typeOut, Evidence: evidenceOut, LabelResult: labelOut}, brain)
	if err != nil {
		t.Fatalf("reply_draft with remote brain: %v", err)
	}
	if !replyInv.BrainUsed || replyInv.SkillCalls != 1 {
		t.Fatalf("reply invocation = %+v", replyInv)
	}
	if replyOut["needs_human_review"] != true || replyOut["can_auto_post"] != false {
		t.Fatalf("DeepSeek reply redline fields = %#v", replyOut)
	}
	if p := toMap(replyOut["promise_check"]); p["passed"] != true {
		t.Fatalf("DeepSeek reply promise check = %#v", replyOut["promise_check"])
	}

	// Security precheck must still force security even when the remote model
	// is used as the brain. This is one extra call, not a full security sweep.
	secIssue := p4TestIssue(p4SecurityTitle, p4SecurityBody)
	secPre := securityPrecheck(str(secIssue["title"]) + "\n" + str(secIssue["body"]))
	secType, secInv, err := runP4SubAgent("type_triage", P4SkillInput{Issue: secIssue, Precheck: secPre}, brain)
	if err != nil {
		t.Fatalf("security type_triage with remote brain: %v", err)
	}
	if !secInv.BrainUsed || secInv.SkillCalls != 1 || str(secType["type"]) != "security" {
		t.Fatalf("security classification was not preserved: %#v", secType)
	}
}
