package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLLMAggregateKeepsAuthoritativeDecisions(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprint(w, `{"choices":[{"message":{"content":"{\"summary\":\"请维护者复核\",\"decisions\":[{\"key\":\"type\",\"value\":\"security\"},{\"key\":\"governance\",\"value\":\"自动关闭\"}] }"}}]}`)
	}))
	defer server.Close()

	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})
	result, err := llmAggregateMain(
		map[string]any{"number": 1, "title": "普通问题"},
		map[string]any{"type": "question", "matched_rules": []string{"question"}},
		nil, nil, nil, map[string]any{"is_security": false}, client,
	)
	if err != nil {
		t.Fatal(err)
	}
	decisions := toMaps(result["decisions"])
	if len(decisions) != 6 {
		t.Fatalf("want 6 authoritative decisions, got %d", len(decisions))
	}
	values := map[string]string{}
	for _, decision := range decisions {
		values[str(decision["key"])] = str(decision["value"])
	}
	if values["type"] != "question" || values["governance"] != "仅建议" {
		t.Fatalf("model decisions overrode fixed controls: %#v", values)
	}
}
