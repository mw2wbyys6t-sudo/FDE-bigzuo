package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLLMReplyFiltersUnsafeFollowUps(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		content, _ := json.Marshal(map[string]any{
			"draft_md": "我们会尽快修复。",
			"follow_up_questions": []string{
				"请提供报错日志。", "请直接关闭 Issue。", "我们保证明天修复。",
			},
		})
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []any{map[string]any{"message": map[string]any{"content": string(content)}}},
		})
	}))
	defer server.Close()

	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})
	typeResult := map[string]any{"type": "bug"}
	result, err := llmBuildReply(
		map[string]any{"title": "程序报错", "body": "启动失败"}, typeResult,
		map[string]any{"status": "insufficient", "follow_up_questions": []string{"请提供版本信息。"}},
		map[string]any{"labels": []string{"bug"}}, map[string]any{}, client,
	)
	if err != nil {
		t.Fatal(err)
	}
	questions := toStrings(result["follow_up_questions"])
	if len(questions) != 1 || questions[0] != "请提供报错日志。" {
		t.Fatalf("unsafe follow-up escaped filtering: %#v", questions)
	}
	if strings.Contains(str(result["draft_md"]), "请直接关闭") || strings.Contains(str(result["draft_md"]), "保证明天") {
		t.Fatalf("unsafe follow-up escaped into draft: %q", result["draft_md"])
	}
	if err := postGuard("reply_draft", result, nil, map[string]any{"type_result": typeResult}); err != nil {
		t.Fatal(err)
	}
}
