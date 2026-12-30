package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLLMAggregateGuardsSummary(t *testing.T) {
	modelSummary := "我们会尽快修复，可以关闭 Issue。"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		content, _ := json.Marshal(map[string]any{"summary": modelSummary})
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []any{map[string]any{"message": map[string]any{"content": string(content)}}},
		})
	}))
	defer server.Close()

	issue := map[string]any{"number": 1, "title": "普通提问"}
	typeResult := map[string]any{"type": "question"}
	pre := map[string]any{"is_security": false}
	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})

	unsafe, err := llmAggregateMain(issue, typeResult, nil, nil, nil, pre, client)
	if err != nil {
		t.Fatal(err)
	}
	want := str(aggregateMain(issue, typeResult, nil, nil, nil, pre)["summary"])
	if unsafe["summary"] != want {
		t.Fatalf("unsafe model summary was not replaced: %q", unsafe["summary"])
	}

	modelSummary = "请维护者复核这条提问。"
	safe, err := llmAggregateMain(issue, typeResult, nil, nil, nil, pre, client)
	if err != nil {
		t.Fatal(err)
	}
	if safe["summary"] != modelSummary {
		t.Fatalf("safe model summary was not preserved: %q", safe["summary"])
	}
}
