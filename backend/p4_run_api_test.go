package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func p4RunPost(t *testing.T, mux *http.ServeMux, agent string, body []byte) (int, map[string]any) {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/p4/agents/"+agent+"/run", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	var out map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatalf("%s response is not JSON (HTTP %d): %s", agent, rec.Code, rec.Body.String())
	}
	return rec.Code, out
}

func TestP4SingleAgentRunEndpointRunsOneSkillAndDoesNotPersist(t *testing.T) {
	store := NewStore()
	store.init(Settings{Mode: "mock"})
	issue := store.issues["ISS-1275"]
	if issue == nil {
		t.Fatal("seed issue ISS-1275 missing")
	}
	pre := securityPrecheck(str(issue["title"]) + "\n" + str(issue["body"]))
	beforeUpdated, beforeStatus := str(issue["updatedAt"]), str(issue["status"])
	triages, traces, audit := len(store.triages), len(store.traces), len(store.audit)

	app := &App{store: store}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/p4/agents/{agentKey}/run", app.handleP4Run)

	payload := map[string]any{"issue": issue, "precheck": pre}
	expectedSkill := map[string]string{
		"type_triage": "classify_issue", "evidence_check": "check_evidence",
		"label_owner": "match_labels_and_owner", "reply_draft": "draft_reply",
	}
	for _, agent := range []string{"type_triage", "evidence_check", "label_owner", "reply_draft"} {
		body, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload for %s: %v", agent, err)
		}
		code, response := p4RunPost(t, mux, agent, body)
		if code != http.StatusOK {
			t.Fatalf("%s HTTP %d: %#v", agent, code, response)
		}
		if str(response["agent"]) != agent || str(response["skill"]) != expectedSkill[agent] {
			t.Errorf("%s metadata = %#v, want skill %s", agent, response, expectedSkill[agent])
		}
		if got, _ := response["skill_calls"].(float64); got != 1 {
			t.Errorf("%s skill_calls = %v, want 1", agent, response["skill_calls"])
		}
		if used, _ := response["brain_used"].(bool); used {
			t.Errorf("%s unexpectedly used an LLM brain", agent)
		}
		if readOnly, _ := response["read_only"].(bool); !readOnly {
			t.Errorf("%s response missing read_only=true", agent)
		}
		result := toMap(response["result"])
		meta := toMap(result["_p4"])
		if str(meta["skill"]) != expectedSkill[agent] || str(meta["agent"]) != agent {
			t.Errorf("%s result _p4 = %#v", agent, meta)
		}
		if got, _ := meta["skill_calls"].(float64); got != 1 {
			t.Errorf("%s result _p4.skill_calls = %v, want 1", agent, meta["skill_calls"])
		}
		switch agent {
		case "type_triage":
			payload["type_result"] = result
		case "evidence_check":
			payload["evidence"] = result
		case "label_owner":
			payload["label_result"] = result
		}
	}

	if str(issue["updatedAt"]) != beforeUpdated || str(issue["status"]) != beforeStatus {
		t.Errorf("single-agent endpoint mutated issue: %#v", issue)
	}
	if len(store.triages) != triages || len(store.traces) != traces || len(store.audit) != audit {
		t.Errorf("single-agent endpoint persisted data: triages %d->%d traces %d->%d audit %d->%d",
			triages, len(store.triages), traces, len(store.traces), audit, len(store.audit))
	}
}

func TestP4SingleAgentRunEndpointRejectsUnknownAgentAndBadBody(t *testing.T) {
	app := &App{}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/p4/agents/{agentKey}/run", app.handleP4Run)

	code, response := p4RunPost(t, mux, "not_an_agent", []byte(`{}`))
	if code != http.StatusNotFound {
		t.Fatalf("unknown agent HTTP %d, want 404: %#v", code, response)
	}
	if got := len(toStrings(response["available"])); got != 4 {
		t.Errorf("available agents = %d, want 4: %#v", got, response["available"])
	}
	code, _ = p4RunPost(t, mux, "type_triage", []byte(`{"issue":`))
	if code != http.StatusBadRequest {
		t.Fatalf("malformed body HTTP %d, want 400", code)
	}
}
