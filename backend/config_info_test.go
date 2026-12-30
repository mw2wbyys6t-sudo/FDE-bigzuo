package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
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

func TestConfigAPIExposesEvidenceRulesAndP4DataAssets(t *testing.T) {
	t.Setenv("ISSUEPILOT_MODE", "")
	app := &App{}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/config", app.handleConfig)
	req := httptest.NewRequest(http.MethodGet, "/api/config", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("config API HTTP %d: %s", rec.Code, rec.Body.String())
	}
	var payload map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &payload); err != nil {
		t.Fatalf("config API JSON: %v", err)
	}

	evidence := toMap(payload["evidenceRules"])
	patterns := toMap(evidence["patterns"])
	if str(patterns["Repro"]) == "" || str(patterns["Logs"]) == "" {
		t.Errorf("evidence patterns missing: %#v", patterns)
	}
	if got := len(toMap(evidence["missingLabels"])); got < 9 {
		t.Errorf("missingLabels = %d, want >= 9", got)
	}
	if got := len(toMap(evidence["followUpQuestions"])); got < 9 {
		t.Errorf("followUpQuestions = %d, want >= 9", got)
	}
	assets := toMap(payload["p4DataAssets"])
	if len(assets) != 4 {
		t.Errorf("p4DataAssets = %d, want 4", len(assets))
	}
	for skill, files := range assets {
		if len(toStrings(files)) == 0 {
			t.Errorf("P4 skill %q has no data assets", skill)
		}
	}

	framework := toMap(payload["framework"])
	p4SkillsWithData := 0
	for _, skill := range toMaps(framework["skills"]) {
		if str(skill["owner"]) != "P4" {
			continue
		}
		p4SkillsWithData++
		if str(skill["key"]) == "" || len(toStrings(skill["data_assets"])) == 0 {
			t.Errorf("P4 skill %q lacks key/data_assets: %#v", str(skill["name"]), skill)
		}
	}
	if p4SkillsWithData != 4 {
		t.Errorf("framework P4 skill count = %d, want 4", p4SkillsWithData)
	}
}
