package main

import (
	"encoding/json"
	"net/http/httptest"
	"testing"
)

func TestTraceAgentCountExcludesInfrastructureAndSkippedAgents(t *testing.T) {
	store := NewStore()
	store.traces["tr-1"] = map[string]any{
		"traceId": "tr-1", "issueId": "ISS-1", "issueNumber": 1, "issueTitle": "测试",
		"type": "bug", "status": "completed", "startedAt": "2026-01-01T00:00:00Z",
		"durationMs": 10, "eventCount": 6,
		"events": []map[string]any{
			{"agent": "main_plan", "status": "completed"},
			{"agent": "main_aggregate", "status": "completed"},
			{"agent": "type_triage", "status": "completed"},
			{"agent": "evidence_check", "status": "skipped"},
			{"agent": "label_owner", "status": "completed"},
			{"agent": "router", "status": "completed"},
		},
	}
	w := httptest.NewRecorder()
	(&App{store: store}).handleListTraces(w, httptest.NewRequest("GET", "/api/traces", nil))
	var response struct {
		Items []struct {
			AgentCount int `json:"agentCount"`
		} `json:"items"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatal(err)
	}
	if len(response.Items) != 1 || response.Items[0].AgentCount != 3 {
		t.Fatalf("agent count should be main + type + label: %#v", response.Items)
	}
}
