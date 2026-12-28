package main

import (
	"strings"
	"testing"
)

func TestHarnessInfoAlignsOfficialSevenSkills(t *testing.T) {
	harness := harnessInfo()
	framework := frameworkInfo()
	harnessSkills := toMaps(harness["skills"])
	frameworkSkills := toMaps(framework["skills"])
	if len(harnessSkills) != 7 || len(frameworkSkills) != 7 {
		t.Fatalf("skill counts: harness=%d framework=%d, want 7/7", len(harnessSkills), len(frameworkSkills))
	}
	for i := range harnessSkills {
		if str(harnessSkills[i]["name"]) != str(frameworkSkills[i]["name"]) {
			t.Errorf("skill[%d] harness=%q framework=%q", i, str(harnessSkills[i]["name"]), str(frameworkSkills[i]["name"]))
		}
	}
	if got := len(toMaps(harness["guardrails"])); got != 7 {
		t.Errorf("guardrails = %d, want 7", got)
	}
	if len(toMaps(harness["skills"])) != 7 {
		t.Fatalf("harness official skill count changed")
	}
}

func TestConfigInfoDescribesLocalSkillRuntime(t *testing.T) {
	harness := harnessInfo()
	if !containsString(toStrings(harness["loop"]), "skill_or_brain_call") {
		t.Errorf("harness loop does not expose skill_or_brain_call: %v", harness["loop"])
	}
	if !containsString(toStrings(harness["loop"]), "contract_validation") {
		t.Errorf("harness loop lost contract_validation: %v", harness["loop"])
	}
	if modelLayer := str(harness["modelLayer"]); !strings.Contains(modelLayer, "当前阶段：本地") || !strings.Contains(modelLayer, "最终 LLM") {
		t.Errorf("harness.modelLayer not aligned: %q", modelLayer)
	}

	framework := frameworkInfo()
	if modelLayer := str(framework["modelLayer"]); !strings.Contains(modelLayer, "当前阶段：本地") {
		t.Errorf("framework.modelLayer not aligned: %q", modelLayer)
	}
	agents := toMaps(framework["agents"])
	if len(agents) != 5 {
		t.Fatalf("agent count = %d, want 5", len(agents))
	}
	wantSkills := map[string]string{
		"type_triage": "classify_issue", "evidence_check": "check_evidence",
		"label_owner": "match_labels_and_owner", "reply_draft": "draft_reply",
	}
	for _, agent := range agents {
		model := str(agent["model"])
		if strings.Contains(model, "两阶段") || (strings.Contains(model, "远端大模型") && !strings.Contains(model, "待接入")) {
			t.Errorf("agent %s model still describes an active remote LLM: %q", str(agent["key"]), model)
		}
		if key, ok := wantSkills[str(agent["key"])]; ok && !strings.Contains(model, key) {
			t.Errorf("agent %s model does not mention skill %q: %q", str(agent["key"]), key, model)
		}
	}
}
