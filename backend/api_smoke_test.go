package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

// TestTriageAPIRunsWithoutLLMKey 防止“默认 api 模式 / 无 Key 时 503”的运行回归。
// 当前 tty 阶段必须能在没有任何 LLM 配置、没有 .env 的情况下跑通分诊接口。
func TestTriageAPIRunsWithoutLLMKey(t *testing.T) {
	t.Setenv("ISSUEPILOT_MODE", "")
	t.Setenv("LLM_API_KEY", "")
	t.Setenv("LLM_DEEPSEEK_API_KEY", "")
	t.Setenv("LLM_BASE_URL", "")
	t.Setenv("LLM_MODEL", "")

	settings := getSettings()
	if settings.Mode != "mock" {
		t.Fatalf("default mode = %q, want mock", settings.Mode)
	}
	store := NewStore()
	store.init(settings)
	app := &App{store: store}
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/issues/{id}/triage", app.handleTriage)

	req := httptest.NewRequest(http.MethodPost, "/api/issues/ISS-1275/triage", nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("triage HTTP %d: %s", rec.Code, rec.Body.String())
	}
	var payload map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &payload); err != nil {
		t.Fatalf("triage response JSON: %v", err)
	}
	triage := toMap(payload["triage"])
	if str(triage["type"]) == "" {
		t.Fatalf("triage type missing: %#v", payload)
	}
	agents := toMaps(triage["agentResults"])
	if len(agents) == 0 {
		t.Fatalf("triage has no agentResults")
	}
	for _, result := range agents {
		if _, ok := toMap(result["data"])["_llm"]; ok {
			t.Errorf("agent %s unexpectedly called an LLM", str(result["agent"]))
		}
	}
}
