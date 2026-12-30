package main

import (
	"database/sql"
	"errors"
	"fmt"
	"maps"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
)

type Store struct {
	mu      sync.RWMutex
	issues  map[string]map[string]any
	triages map[string]map[string]any
	traces  map[string]map[string]any
	audit   []map[string]any

	// P2 · SQLite 持久化（db.go）；db 为 nil 时退化为纯内存存储。
	db      *sql.DB
	dbPath  string
	storage string
}

func NewStore() *Store {
	return &Store{
		issues:  map[string]map[string]any{},
		triages: map[string]map[string]any{},
		traces:  map[string]map[string]any{},
		audit:   []map[string]any{},
		storage: "memory",
	}
}

func (s *Store) init(settings Settings) {
	for _, issue := range seedIssues() {
		s.issues[str(issue["id"])] = issue
	}
	if settings.Mode != "mock" {
		return
	}
	// 仅显式 Mock 测试模式预置分诊样本
	for _, issue := range s.issues {
		if issue["pre_triage"] != true {
			continue
		}
		triage, trace, audit, err := runPipeline(issue, settings)
		if err != nil {
			continue
		}
		s.saveTriage(triage, trace, audit)
		switch str(triage["type"]) {
		case "security":
			issue["status"] = "security_escalated"
		case "unknown":
			issue["status"] = "human_queue"
		default:
			issue["status"] = "triaged"
		}
	}
	if issue, ok := s.issues["ISS-1285"]; ok {
		if tri, ok := s.triages[str(issue["triageId"])]; ok {
			_ = s.applyApproval(issue, tri, []string{"add_labels", "assign_owner"}, "演示样本：维护者已确认")
		}
	}
}

func (s *Store) saveTriage(triage, trace map[string]any, audit []map[string]any) {
	s.triages[str(triage["id"])] = triage
	s.traces[str(trace["traceId"])] = trace
	s.audit = append(s.audit, audit...)
	issue, hasIssue := s.issues[str(triage["issueId"])]
	if hasIssue {
		issue["triageId"] = triage["id"]
		issue["traceId"] = trace["traceId"]
		issue["updatedAt"] = triage["createdAt"]
	}
	// 写穿 SQLite：分诊结果、轨迹、审计记录与 Issue 指针一起落库。
	s.persistTriage(triage)
	s.persistTrace(trace)
	for _, item := range audit {
		s.persistAuditItem(item)
	}
	if hasIssue {
		s.persistIssue(issue)
	}
}

func (s *Store) applyApproval(issue, triage map[string]any, actions []string, note string) error {
	trActions := toMap(triage["actions"])
	allowed := map[string]bool{}
	for _, a := range toStrings(trActions["allowed_writes"]) {
		allowed[a] = true
	}
	if len(actions) == 0 {
		return errors.New("至少选择一项白名单写回动作")
	}
	for _, action := range actions {
		if !allowed[action] {
			if strings.Contains(action, "close") {
				return errors.New("红线拦截：系统不支持自动关闭 Issue，且不提供 close 能力。")
			}
			return fmt.Errorf("越权写回：动作 %s 不在白名单内。", action)
		}
	}
	appliedOwner := any(nil)
	if contains(actions, "assign_owner") {
		owner := primaryOwnerName(triage["owners"])
		if owner == "" {
			return errors.New("缺少有效的负责人候选，请重新分诊或取消指派")
		}
		appliedOwner = owner
	}
	appliedLabels := []string{}
	commentPosted := false
	if contains(actions, "add_labels") {
		appliedLabels = toStrings(triage["labels"])
		existing := toStrings(issue["labels"])
		issue["labels"] = uniqueStrings(append(existing, appliedLabels...))
	}
	if appliedOwner != nil {
		issue["owner"] = appliedOwner
	}
	if contains(actions, "add_comment") {
		commentPosted = true
	}
	issue["status"] = "approved"
	issue["appliedActions"] = actions
	issue["updatedAt"] = nowISO()
	approval := map[string]any{
		"approvedAt": nowISO(), "actions": actions, "note": note,
		"appliedLabels": appliedLabels, "appliedOwner": appliedOwner,
		"commentPosted": commentPosted, "confirmedBy": "maintainer (human)",
	}
	triage["approval"] = approval
	triage["status"] = "approved"
	auditItem := map[string]any{
		"id": shortID("aud"), "traceId": triage["traceId"], "triageId": triage["id"],
		"issueId": issue["id"], "issueNumber": issue["number"], "agent": "human_approval",
		"agentTitle": "人工确认（维护者）", "owner": "human", "action": "approve", "status": "completed",
		"matchedRules": []string{"writes_require_human_approval=true", "auto_close=false"},
		"type": triage["type"], "evidence": toMap(triage["evidence"])["status"], "labels": appliedLabels,
		"ownerCandidate": firstNonEmpty(str(appliedOwner), "—"), "timestamp": nowISO(), "note": note, "actions": actions,
	}
	s.appendAudit(auditItem)
	s.persistIssue(issue)
	s.persistTriage(triage)
	return nil
}

func contains(list []string, target string) bool {
	for _, v := range list {
		if v == target {
			return true
		}
	}
	return false
}

func (s *Store) serializeIssue(issue map[string]any) map[string]any {
	out := map[string]any{}
	for k, v := range issue {
		if k == "pre_triage" {
			continue
		}
		out[k] = v
	}
	var triage map[string]any
	if id := str(issue["triageId"]); id != "" {
		triage = s.triages[id]
	}
	if triage == nil {
		out["triage"] = nil
		return out
	}
	out["triage"] = map[string]any{
		"id": triage["id"], "traceId": triage["traceId"], "type": triage["type"],
		"priority": triage["priority"], "summary": triage["summary"], "confidence": triage["confidence"],
		"labels": triage["labels"], "owners": triage["owners"], "security": triage["security"],
		"evidence": map[string]any{
			"status": toMap(triage["evidence"])["status"], "missing": toMap(triage["evidence"])["missing"],
			"missing_labels": toMap(triage["evidence"])["missing_labels"],
		},
		"nextStep": toMap(triage["mainAgent"])["nextStep"], "status": triage["status"],
		"approval": triage["approval"], "actions": triage["actions"],
	}
	return out
}

func (s *Store) sortedIssues(q, typ, status string) []map[string]any {
	items := []map[string]any{}
	for _, issue := range s.issues {
		serialized := s.serializeIssue(issue)
		if q != "" {
			hay := strings.ToLower(fmt.Sprintf("%v %v %v %v", serialized["number"], serialized["title"], serialized["body"], serialized["author"]))
			if !strings.Contains(hay, strings.ToLower(q)) {
				continue
			}
		}
		tr := toMap(serialized["triage"])
		isSecurity := tr != nil && str(tr["type"]) == "security"
		// 安全类始终置顶且不可被类型/状态筛选掉；类型筛选只约束非安全 Issue。
		if typ != "" && typ != "all" {
			if typ == "security" {
				if !isSecurity {
					continue
				}
			} else if !isSecurity && (tr == nil || str(tr["type"]) != typ) {
				continue
			}
		}
		if !isSecurity && status != "" && status != "all" && str(serialized["status"]) != status {
			continue
		}
		items = append(items, serialized)
	}
	sort.Slice(items, func(i, j int) bool {
		ti, tj := toMap(items[i]["triage"]), toMap(items[j]["triage"])
		si := ti != nil && str(ti["type"]) == "security"
		sj := tj != nil && str(tj["type"]) == "security"
		if si != sj {
			return si
		}
		return toFloat(items[i]["number"], 0) > toFloat(items[j]["number"], 0)
	})
	return items
}

// 分诊结束后仍会追加人工操作。读取时按轨迹重建时间顺序，不修改原始快照。
func (s *Store) traceWithAudit(traceID string) map[string]any {
	trace := s.traces[traceID]
	if trace == nil || traceID == "" {
		return nil
	}
	out := maps.Clone(trace)
	records := s.sortedAudit("", traceID)
	if len(records) > 0 {
		slices.Reverse(records)
		out["audit"] = records
	}
	return out
}

func (s *Store) sortedAudit(issueID, traceID string) []map[string]any {
	out := []map[string]any{}
	for i := len(s.audit) - 1; i >= 0; i-- {
		a := s.audit[i]
		if issueID != "" && str(a["issueId"]) != issueID {
			continue
		}
		if traceID != "" && str(a["traceId"]) != traceID {
			continue
		}
		out = append(out, a)
	}
	return out
}

func (s *Store) nextNumber() int {
	max := 1000
	for _, issue := range s.issues {
		if n := int(toFloat(issue["number"], 0)); n > max {
			max = n
		}
	}
	return max + 1
}

func (s *Store) stats(settings Settings) map[string]any {
	items := s.sortedIssues("", "all", "all")
	counts := map[string]any{
		"total": len(items), "pending": 0, "awaitingReview": 0, "security": 0, "humanQueue": 0, "approved": 0,
	}
	typeCounts := map[string]int{"bug": 0, "feature": 0, "question": 0, "security": 0, "unknown": 0}
	securityQueue := []map[string]any{}
	humanQueue := []map[string]any{}
	for _, item := range items {
		st := str(item["status"])
		switch st {
		case "pending":
			counts["pending"] = counts["pending"].(int) + 1
		case "triaged", "security_escalated":
			counts["awaitingReview"] = counts["awaitingReview"].(int) + 1
		case "approved":
			counts["approved"] = counts["approved"].(int) + 1
		case "human_queue":
			counts["humanQueue"] = counts["humanQueue"].(int) + 1
			humanQueue = append(humanQueue, item)
		}
		if tr := toMap(item["triage"]); tr != nil {
			t := str(tr["type"])
			typeCounts[t]++
			if t == "security" {
				counts["security"] = counts["security"].(int) + 1
				securityQueue = append(securityQueue, item)
			}
		}
	}
	colors := map[string]string{"bug": "#c2410c", "feature": "#2563eb", "question": "#0e7490", "security": "#b42318", "unknown": "#9a6700"}
	names := map[string]string{"bug": "缺陷 bug", "feature": "需求 feature", "question": "提问 question", "security": "安全 security", "unknown": "待人工 unknown"}
	dist := []map[string]any{}
	for _, k := range []string{"bug", "feature", "question", "security", "unknown"} {
		dist = append(dist, map[string]any{"type": k, "name": names[k], "value": typeCounts[k], "color": colors[k]})
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	trend := []map[string]any{}
	for offset := 6; offset >= 0; offset-- {
		day := today.AddDate(0, 0, -offset)
		n, sec := 0, 0
		for _, item := range items {
			t, err := time.Parse(time.RFC3339Nano, str(item["createdAt"]))
			if err != nil {
				continue
			}
			if t.UTC().Truncate(24 * time.Hour).Equal(day) {
				n++
				if tr := toMap(item["triage"]); tr != nil && str(tr["type"]) == "security" {
					sec++
				}
			}
		}
		trend = append(trend, map[string]any{"date": day.Format("01-02"), "issues": n, "security": sec})
	}
	avgMs := 0
	if len(s.traces) > 0 {
		total := 0
		for _, tr := range s.traces {
			total += int(toFloat(tr["durationMs"], 0))
		}
		avgMs = total / len(s.traces)
	}
	activity := s.sortedAudit("", "")
	if len(activity) > 10 {
		activity = activity[:10]
	}
	recentActivity := make([]map[string]any, 0, len(activity))
	for _, record := range activity {
		entry := make(map[string]any, len(record)+1)
		for key, value := range record {
			entry[key] = value
		}
		entry["summary"] = fmt.Sprintf("%v · %v", entry["agentTitle"], entry["action"])
		recentActivity = append(recentActivity, entry)
	}
	agentDefs := [][3]string{
		{"main_plan", "主 Agent · 入口与汇总", "P3"},
		{"type_triage", "子 Agent 1 · 类型识别", "P4"},
		{"evidence_check", "子 Agent 2 · 证据核查", "P4"},
		{"label_owner", "子 Agent 3 · 标签负责人", "P4"},
		{"reply_draft", "子 Agent 4 · 回复草稿", "P4"},
		{"router", "编排底座 · 路由 / 契约 / 审计", "P1"},
	}
	agentHealth := []map[string]any{}
	for _, def := range agentDefs {
		sum, n := 0, 0
		for _, tr := range s.traces {
			for _, ev := range toMaps(tr["events"]) {
				if str(ev["agent"]) == def[0] {
					sum += int(toFloat(ev["durationMs"], 0))
					n++
				}
			}
		}
		avg := 0
		if n > 0 {
			avg = sum / n
		}
		agentHealth = append(agentHealth, map[string]any{"key": def[0], "name": def[1], "owner": def[2], "status": "healthy", "avgMs": avg, "runs": n})
	}
	if len(securityQueue) > 4 {
		securityQueue = securityQueue[:4]
	}
	if len(humanQueue) > 4 {
		humanQueue = humanQueue[:4]
	}
	return map[string]any{
		"counts": counts, "avgTriageMs": avgMs, "typeDistribution": dist, "trend": trend,
		"recentActivity": recentActivity, "agentHealth": agentHealth,
		"securityQueue": securityQueue, "humanQueue": humanQueue,
		"llm": settings.PublicInfo(), "generatedAt": nowISO(),
	}
}
