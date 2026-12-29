package main

import (
	"encoding/json"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestSnippetUsesRuneContextAndValidUTF8(t *testing.T) {
	text := "登录接口疑似存在 SQL 注入 在 /api/login 的 user 参数中，' OR 1=1 -- 可以直接绕过登录并读取任意用户数据。"
	got := snippet(text, "sql 注入")
	if !utf8.ValidString(got) || strings.ContainsRune(got, utf8.RuneError) {
		t.Fatalf("snippet produced invalid UTF-8: %q", got)
	}
	if !strings.Contains(got, "SQL 注入") {
		t.Errorf("snippet lost the matched keyword: %q", got)
	}
	if !strings.HasPrefix(got, "登录接口") {
		t.Errorf("snippet should start on a rune boundary at the start of the text: %q", got)
	}

	text2 := strings.Repeat("甲", 40) + "目标词" + strings.Repeat("乙", 40)
	want := strings.Repeat("甲", 24) + "目标词" + strings.Repeat("乙", 24)
	if got := snippet(text2, "目标词"); got != want {
		t.Errorf("runes context mismatch:\n got %q\nwant %q", got, want)
	}
	if snippet("abc", "") != "" || snippet("abc", "zzz") != "" {
		t.Error("empty/no-match snippet should stay empty")
	}
}

func TestLocalPipelineOutputsHaveNoReplacementChars(t *testing.T) {
	for _, issue := range seedIssues() {
		triage, trace, audit, err := runPipeline(issue, Settings{Mode: "mock"})
		if err != nil {
			t.Fatalf("%v: runPipeline: %v", issue["id"], err)
		}
		for name, value := range map[string]any{"triage": triage, "trace": trace, "audit": audit} {
			encoded, err := json.Marshal(value)
			if err != nil {
				t.Fatalf("%v: marshal %s: %v", issue["id"], name, err)
			}
			if strings.ContainsRune(string(encoded), utf8.RuneError) {
				t.Errorf("%v: %s contains U+FFFD (likely unsafe byte slicing)", issue["id"], name)
			}
		}
	}
}
