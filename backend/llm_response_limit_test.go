package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChatJSONRejectsOversizedResponse(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = w.Write([]byte(strings.Repeat("x", 1<<20+1)))
	}))
	defer server.Close()
	client := NewLLMClient(Settings{Mode: "api", BaseURL: server.URL, APIKey: "test-only", Model: "test-model", TimeoutSecond: 5})
	_, _, err := client.ChatJSON("system", "user", 128)
	if err == nil || !strings.Contains(err.Error(), "大小上限") {
		t.Fatalf("oversized response was accepted: %v", err)
	}
}
