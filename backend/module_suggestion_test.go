package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLLMModuleSuggestionRequiresIssueKeyword(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		content, _ := json.Marshal(map[string]any{
			"module_id": "api", "matched_keywords": []string{"invented-api-evidence"},
		})
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []any{map[string]any{"message": map[string]any{"content": string(content)}}},
		})
	}))
	defer server.Close()
	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})
	typeResult := map[string]any{"type": "bug"}
	evidence := map[string]any{"status": "sufficient"}

	ungrounded, err := llmMatchLabels(map[string]any{"title": "按钮颜色", "body": "页面显示不对"}, typeResult, evidence, client)
	if err != nil {
		t.Fatal(err)
	}
	if ungrounded["module"] != nil || len(toMaps(ungrounded["owner_candidates"])) != 0 || ungrounded["status"] != "pending_confirm" {
		t.Fatalf("ungrounded module got owner: %#v", ungrounded)
	}

	grounded, err := llmMatchLabels(map[string]any{"title": "API 接口报错", "body": "请求失败"}, typeResult, evidence, client)
	if err != nil {
		t.Fatal(err)
	}
	if grounded["status"] != "matched" || str(toMap(grounded["module"])["id"]) != "api" {
		t.Fatalf("grounded module was rejected: %#v", grounded)
	}
	if len(toStrings(grounded["matched_keywords"])) == 0 || toStrings(grounded["matched_keywords"])[0] == "invented-api-evidence" {
		t.Fatalf("model keyword was trusted: %#v", grounded["matched_keywords"])
	}
}
