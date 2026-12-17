package main

import (
	"path/filepath"
	"testing"
)

// P2 自测：SQLite 持久化跨重启恢复、安全类置顶与不可被筛选掉、分页参数解析。
func TestSQLitePersistenceAcrossRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "p2-test.db")

	s1 := NewStore()
	if err := s1.initPersistent(Settings{Mode: "mock"}, path); err != nil {
		t.Fatalf("initPersistent: %v", err)
	}
	if s1.db == nil || s1.storage != "sqlite" {
		t.Fatalf("expected sqlite storage, got %q", s1.storage)
	}
	t.Cleanup(s1.closeDB)
	baseIssues := len(s1.issues)
	baseTraces := len(s1.traces)
	baseAudit := len(s1.audit)
	if baseIssues == 0 || baseTraces == 0 || baseAudit == 0 {
		t.Fatalf("mock seed should persist issues/traces/audit, got %d/%d/%d", baseIssues, baseTraces, baseAudit)
	}

	// 新建一条 bug 类 Issue（模拟 POST /api/issues 后的写穿），后续应得到白名单写回动作。
	issue := map[string]any{
		"id": "ISS-2001", "number": 2001,
		"title": "导出报表时页面崩溃", "body": "点击导出后页面卡死，控制台报错 timeout。复现步骤：1. 打开报表页；2. 点击导出按钮。期望导出成功，实际页面无响应。环境 Windows 11，版本 v2.3.1。",
		"author": "p2-tester", "repo": "issuepilot/demo-repo", "createdAt": nowISO(), "updatedAt": nowISO(),
		"status": "pending", "labels": []any{}, "owner": nil, "appliedActions": []any{},
		"triageId": nil, "traceId": nil, "pre_triage": false,
	}
	s1.mu.Lock()
	s1.issues["ISS-2001"] = issue
	s1.persistIssue(issue)
	// 对新 Issue 跑一次分诊并人工确认，验证三张表都写穿。
	triage, trace, audit, err := runPipeline(issue, Settings{Mode: "mock"})
	if err != nil {
		s1.mu.Unlock()
		t.Fatalf("runPipeline: %v", err)
	}
	s1.saveTriage(triage, trace, audit)
	issue["status"] = "triaged"
	if err := s1.applyApproval(issue, triage, []string{"add_labels", "assign_owner"}, "P2 自测确认"); err != nil {
		s1.mu.Unlock()
		t.Fatalf("applyApproval: %v", err)
	}
	s1.persistIssue(issue)
	expectedIssues := baseIssues + 1
	expectedTraces := baseTraces + 1
	expectedAudit := baseAudit + len(audit) + 1
	s1.mu.Unlock()
	s1.closeDB()

	// 模拟进程重启：新 Store 使用同一数据库；api 模式不会重新播种，也不能调用远端模型。
	s2 := NewStore()
	if err := s2.initPersistent(Settings{Mode: "api"}, path); err != nil {
		t.Fatalf("reopen: %v", err)
	}
	defer s2.closeDB()
	if len(s2.issues) != expectedIssues || len(s2.traces) != expectedTraces || len(s2.audit) != expectedAudit {
		t.Fatalf("restored counts mismatch: issues=%d/%d traces=%d/%d audit=%d/%d",
			len(s2.issues), expectedIssues, len(s2.traces), expectedTraces, len(s2.audit), expectedAudit)
	}
	restored := s2.issues["ISS-2001"]
	if restored == nil {
		t.Fatal("new issue lost after restart")
	}
	if str(restored["status"]) != "approved" {
		t.Fatalf("approved status lost: %v", restored["status"])
	}
	if int(toFloat(restored["number"], 0)) != 2001 {
		t.Fatalf("number lost: %v", restored["number"])
	}
	tr := s2.triages[str(restored["triageId"])]
	if tr == nil || toMap(tr["approval"]) == nil {
		t.Fatalf("triage/approval lost: %v", tr)
	}
	if s2.traces[str(restored["traceId"])] == nil {
		t.Fatal("trace lost after restart")
	}
	// 已确认样本 ISS-1285 的确认状态同样应保留。
	if demo := s2.issues["ISS-1285"]; demo == nil || str(demo["status"]) != "approved" {
		t.Fatalf("seed approved sample lost: %v", demo)
	}

	// 再次以 mock 模式打开同一数据库：不应重复播种。
	s3 := NewStore()
	if err := s3.initPersistent(Settings{Mode: "mock"}, path); err != nil {
		t.Fatalf("reopen mock: %v", err)
	}
	defer s3.closeDB()
	if len(s3.issues) != expectedIssues {
		t.Fatalf("mock reopen reseeded: %d != %d", len(s3.issues), expectedIssues)
	}
}

func TestSQLiteMemoryFallback(t *testing.T) {
	s := NewStore()
	if err := s.initPersistent(Settings{Mode: "mock"}, "memory"); err != nil {
		t.Fatalf("memory mode: %v", err)
	}
	if s.db != nil || s.storageInfo()["persistent"] != false {
		t.Fatalf("expected memory storage, got %v", s.storageInfo())
	}
	if len(s.issues) == 0 {
		t.Fatal("memory mode should still seed issues")
	}
}

func TestSecurityAlwaysPinnedAndNeverFiltered(t *testing.T) {
	s := NewStore()
	s.init(Settings{Mode: "mock"})
	s.mu.RLock()
	defer s.mu.RUnlock()

	bugList := s.sortedIssues("", "bug", "all")
	secCount, bugCount := 0, 0
	seenNonSecurity := false
	for _, item := range bugList {
		tr := toMap(item["triage"])
		typ := str(tr["type"])
		if typ == "security" {
			if seenNonSecurity {
				t.Fatal("security item not pinned at top of list")
			}
			secCount++
			continue
		}
		seenNonSecurity = true
		if typ != "bug" {
			t.Fatalf("type=bug filter leaked %q", typ)
		}
		bugCount++
	}
	if secCount == 0 || bugCount == 0 {
		t.Fatalf("expected both security and bug items, got security=%d bug=%d", secCount, bugCount)
	}

	// 状态筛选同样不能把安全类过滤掉。
	approved := s.sortedIssues("", "all", "approved")
	hasSecurity := false
	for _, item := range approved {
		tr := toMap(item["triage"])
		if str(tr["type"]) == "security" {
			hasSecurity = true
			continue
		}
		if str(item["status"]) != "approved" {
			t.Fatalf("status=approved filter leaked %q", str(item["status"]))
		}
	}
	if !hasSecurity {
		t.Fatal("security items must not be filtered out by status filter")
	}

	// 仅看安全分类时只返回安全类。
	onlySec := s.sortedIssues("", "security", "all")
	for _, item := range onlySec {
		if str(toMap(item["triage"])["type"]) != "security" {
			t.Fatalf("type=security returned non-security item")
		}
	}
	if len(onlySec) == 0 {
		t.Fatal("type=security should return security items")
	}
}

func TestParsePagination(t *testing.T) {
	cases := []struct {
		pageStr, sizeStr string
		page, size       int
	}{
		{"", "", 1, 0},
		{"2", "10", 2, 10},
		{"0", "-5", 1, 0},
		{"abc", "1000", 1, 100},
		{"3", "25", 3, 25},
	}
	for _, c := range cases {
		page, size := parsePagination(c.pageStr, c.sizeStr)
		if page != c.page || size != c.size {
			t.Fatalf("parsePagination(%q,%q) = (%d,%d), want (%d,%d)", c.pageStr, c.sizeStr, page, size, c.page, c.size)
		}
	}
}
