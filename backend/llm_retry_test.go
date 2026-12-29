package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestChatJSONLatencyIncludesRetry(t *testing.T) {
	var calls atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if calls.Add(1) == 1 {
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"choices": []any{map[string]any{"message": map[string]any{"content": `{"ok":true}`}}},
		})
	}))
	defer server.Close()

	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})
	data, meta, err := client.ChatJSON("system", "user", 128)
	if err != nil {
		t.Fatal(err)
	}
	if calls.Load() != 2 || data["ok"] != true {
		t.Fatalf("retry did not return model result: calls=%d data=%#v", calls.Load(), data)
	}
	if ms := toFloat(meta["latency_ms"], 0); ms < 700 {
		t.Fatalf("reported latency excluded the 800ms retry wait: %v", ms)
	}
	if ms := durationFrom(map[string]any{"_llm": meta}, 12); ms < 700 {
		t.Fatalf("trace duration used the default instead of measured latency: %d", ms)
	}
}
