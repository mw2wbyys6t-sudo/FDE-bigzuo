package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestReadJSONRequiresOneBoundedValue(t *testing.T) {
	for _, tc := range []struct {
		name    string
		body    string
		wantErr bool
	}{
		{"valid", `{"title":"问题"}`, false},
		{"trailing whitespace", `{"title":"问题"}   `, false},
		{"second value", `{"title":"问题"}{"title":"另一个"}`, true},
		{"trailing junk", `{"title":"问题"}oops`, true},
		{"oversized", `{}` + strings.Repeat(" ", 1<<20), true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest("POST", "/api/issues", strings.NewReader(tc.body))
			var payload struct {
				Title string `json:"title"`
			}
			err := readJSON(r, &payload)
			if (err != nil) != tc.wantErr {
				t.Fatalf("readJSON error = %v, wantErr = %v", err, tc.wantErr)
			}
		})
	}
}
