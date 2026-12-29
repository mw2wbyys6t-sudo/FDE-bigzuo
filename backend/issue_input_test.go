package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestCreateIssueBoundsUserInput(t *testing.T) {
	app := &App{store: NewStore()}
	for _, tc := range []struct {
		name   string
		title  string
		body   string
		author string
		status int
	}{
		{"valid", "正常标题", "正常正文", "提交者", http.StatusOK},
		{"long title", strings.Repeat("题", 201), "正常正文", "提交者", http.StatusBadRequest},
		{"long body", "正常标题", strings.Repeat("文", 20001), "提交者", http.StatusBadRequest},
		{"long author", "正常标题", "正常正文", strings.Repeat("人", 81), http.StatusBadRequest},
	} {
		t.Run(tc.name, func(t *testing.T) {
			payload, _ := json.Marshal(map[string]string{"title": tc.title, "body": tc.body, "author": tc.author})
			w := httptest.NewRecorder()
			app.handleCreateIssue(w, httptest.NewRequest(http.MethodPost, "/api/issues", strings.NewReader(string(payload))))
			if w.Code != tc.status {
				t.Fatalf("status = %d, want %d: %s", w.Code, tc.status, w.Body.String())
			}
		})
	}
	if len(app.store.issues) != 1 {
		t.Fatalf("rejected issues were stored: %d", len(app.store.issues))
	}
}
