package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

type App struct {
	store    *Store
	authOnce sync.Once
	auth     *AuthManager
	repoMu   sync.Mutex
	repo     repoState
}

func main() {
	settings := getSettings()
	store := NewStore()
	// P2 · 默认启用 SQLite 持久化（ISSUEPILOT_DB 可指定路径；设为 memory 退回内存存储）。
	dbPath := strings.TrimSpace(os.Getenv("ISSUEPILOT_DB"))
	if dbPath == "" {
		dbPath = defaultDBFile
	}
	if err := store.initPersistent(settings, dbPath); err != nil {
		log.Printf("SQLite 持久化不可用，已降级为内存存储: %v", err)
		store.init(settings)
	} else if store.db != nil {
		log.Printf("SQLite persistence enabled: %s", store.dbPath)
	}
	app := &App{store: store}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", app.handleHealth)
	mux.HandleFunc("GET /api/ready", app.handleReady)
	mux.HandleFunc("POST /api/auth/login", app.handleAuthLogin)
	mux.HandleFunc("GET /api/auth/me", app.handleAuthMe)
	mux.HandleFunc("POST /api/auth/logout", app.handleAuthLogout)
	mux.HandleFunc("GET /api/stats", app.handleStats)
	mux.HandleFunc("GET /api/issues", app.handleListIssues)
	mux.HandleFunc("POST /api/issues", app.handleCreateIssue)
	mux.HandleFunc("GET /api/issues/{id}", app.handleGetIssue)
	mux.HandleFunc("POST /api/issues/{id}/triage", app.handleTriage)
	mux.HandleFunc("POST /api/issues/{id}/approve", app.handleApprove)
	mux.HandleFunc("POST /api/issues/{id}/reject", app.handleReject)
	mux.HandleFunc("GET /api/traces", app.handleListTraces)
	mux.HandleFunc("GET /api/traces/{traceId}", app.handleGetTrace)
	mux.HandleFunc("GET /api/audit", app.handleAudit)
	mux.HandleFunc("GET /api/config", app.handleConfig)
	mux.HandleFunc("GET /api/security", app.handleSecurity)
	mux.HandleFunc("GET /api/repo/status", app.handleRepoStatus)
	mux.HandleFunc("POST /api/repo/connect", app.handleRepoConnect)
	mux.HandleFunc("POST /api/repo/sync", app.handleRepoSync)
	mux.HandleFunc("POST /api/repo/disconnect", app.handleRepoDisconnect)
	mux.HandleFunc("POST /api/p4/agents/{agentKey}/run", app.handleP4Run)

	distDir := findDistDir()
	if distDir != "" {
		assets := filepath.Join(distDir, "assets")
		mux.Handle("/assets/", http.StripPrefix("/assets/", http.FileServer(http.Dir(assets))))
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, "/api/") {
				writeJSON(w, http.StatusNotFound, map[string]any{"detail": "API 不存在"})
				return
			}
			rel := strings.TrimPrefix(r.URL.Path, "/")
			if rel != "" {
				candidate := filepath.Join(distDir, filepath.Clean(rel))
				if st, err := os.Stat(candidate); err == nil && !st.IsDir() {
					http.ServeFile(w, r, candidate)
					return
				}
			}
			http.ServeFile(w, r, filepath.Join(distDir, "index.html"))
		})
	} else {
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			if strings.HasPrefix(r.URL.Path, "/api/") {
				writeJSON(w, http.StatusNotFound, map[string]any{"detail": "API 不存在"})
				return
			}
			writeJSON(w, http.StatusOK, map[string]any{"service": "IssuePilot Go API", "hint": "前端尚未构建：请在 frontend 运行 npm run build"})
		})
	}

	port := getenvDefault("PORT", "8000")
	handler := withCORS(app.requireAuth(mux))
	log.Printf("IssuePilot Go backend listening on http://0.0.0.0:%s (mode=%s, dist=%s)", port, settings.Mode, distDir)
	if err := http.ListenAndServe(":"+port, handler); err != nil {
		log.Fatal(err)
	}
}

func findDistDir() string {
	candidates := []string{os.Getenv("FRONTEND_DIST"), "../frontend/dist", "frontend/dist", "./dist"}
	for _, c := range candidates {
		if c == "" {
			continue
		}
		abs, _ := filepath.Abs(c)
		if st, err := os.Stat(filepath.Join(abs, "index.html")); err == nil && !st.IsDir() {
			return abs
		}
	}
	return ""
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type,Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func readJSON(r *http.Request, dst any) error {
	defer r.Body.Close()
	const maxBodyBytes = 1 << 20
	limited := &io.LimitedReader{R: r.Body, N: maxBodyBytes + 1}
	dec := json.NewDecoder(limited)
	if err := dec.Decode(dst); err != nil {
		return err
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		if err == nil {
			return errors.New("请求体只能包含一个 JSON 值")
		}
		return err
	}
	if limited.N == 0 {
		return errors.New("请求体超过 1 MiB")
	}
	return nil
}

func (a *App) handleHealth(w http.ResponseWriter, r *http.Request) {
	s := getSettings()
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "ok", "mode": s.Mode, "llm": s.PublicInfo(), "version": "0.4.0",
		"storage": a.store.storageInfo(), "authRequired": true, "server": "go", "time": nowISO(),
	})
}

func (a *App) handleReady(w http.ResponseWriter, r *http.Request) {
	s := getSettings()
	status := http.StatusOK
	state := "ready"
	if s.Mode == "api" && !s.Configured() {
		status = http.StatusServiceUnavailable
		state = "not_ready"
	}
	writeJSON(w, status, map[string]any{
		"status": state,
		"mode":   s.Mode,
		"llm":    s.PublicInfo(),
	})
}

func (a *App) handleStats(w http.ResponseWriter, r *http.Request) {
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	writeJSON(w, http.StatusOK, a.store.stats(getSettings()))
}

func (a *App) handleListIssues(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	q := query.Get("q")
	typ := query.Get("type")
	status := query.Get("status")
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	all := a.store.sortedIssues(q, typ, status)
	securityCount := 0
	for _, item := range all {
		if tr := toMap(item["triage"]); tr != nil && str(tr["type"]) == "security" {
			securityCount++
		}
	}
	page, pageSize := parsePagination(query.Get("page"), query.Get("pageSize"))
	total := len(all)
	items := all
	totalPages := 1
	if pageSize > 0 {
		totalPages = (total + pageSize - 1) / pageSize
		if totalPages == 0 {
			totalPages = 1
		}
		if page > totalPages {
			page = totalPages
		}
		start := (page - 1) * pageSize
		if start > total {
			start = total
		}
		end := start + pageSize
		if end > total {
			end = total
		}
		items = all[start:end]
	} else {
		page = 1
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items": items, "total": total, "page": page, "pageSize": pageSize, "totalPages": totalPages,
		"securityCount": securityCount, "generatedAt": nowISO(),
	})
}

// parsePagination 解析分页参数：pageSize 缺省/0 表示不分页（兼容旧调用）；上限 100。
func parsePagination(pageStr, sizeStr string) (page, pageSize int) {
	page = 1
	if n, err := strconv.Atoi(strings.TrimSpace(pageStr)); err == nil && n > 0 {
		page = n
	}
	pageSize = 0
	if n, err := strconv.Atoi(strings.TrimSpace(sizeStr)); err == nil && n > 0 {
		pageSize = n
		if pageSize > 100 {
			pageSize = 100
		}
	}
	return page, pageSize
}

func (a *App) handleCreateIssue(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Title  string `json:"title"`
		Body   string `json:"body"`
		Author string `json:"author"`
	}
	if err := readJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"})
		return
	}
	title := strings.TrimSpace(payload.Title)
	body := strings.TrimSpace(payload.Body)
	if len([]rune(title)) < 2 || len([]rune(body)) < 2 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请填写标题与正文（至少 2 个字）"})
		return
	}
	author := strings.TrimSpace(payload.Author)
	if author == "" {
		author = "demo-user"
	}
	if len([]rune(title)) > 200 || len([]rune(body)) > 20000 || len([]rune(author)) > 80 {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "标题最多 200 字、正文最多 20000 字、提交者最多 80 字"})
		return
	}
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	number := a.store.nextNumber()
	now := nowISO()
	issue := map[string]any{
		"id": fmt.Sprintf("ISS-%d", number), "number": number, "title": title, "body": body,
		"author": author, "repo": "issuepilot/demo-repo", "createdAt": now, "updatedAt": now,
		"status": "pending", "labels": []any{}, "owner": nil, "appliedActions": []any{},
		"triageId": nil, "traceId": nil, "pre_triage": false,
	}
	a.store.issues[str(issue["id"])] = issue
	a.store.persistIssue(issue)
	writeJSON(w, http.StatusOK, map[string]any{"issue": a.store.serializeIssue(issue)})
}

func (a *App) handleGetIssue(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	issue, ok := a.store.issues[id]
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"detail": "Issue 不存在"})
		return
	}
	var triage any = nil
	if tid := str(issue["triageId"]); tid != "" {
		triage = a.store.triages[tid]
	}
	var trace any = nil
	if tid := str(issue["traceId"]); tid != "" {
		trace = a.store.traceWithAudit(tid)
	}
	writeJSON(w, http.StatusOK, map[string]any{"issue": a.store.serializeIssue(issue), "triage": triage, "trace": trace})
}

func (a *App) handleTriage(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	a.store.mu.RLock()
	issue, ok := a.store.issues[id]
	if !ok {
		a.store.mu.RUnlock()
		writeJSON(w, http.StatusNotFound, map[string]any{"detail": "Issue 不存在"})
		return
	}
	// 模型调用只读取 Issue 的基本信息。复制后释放锁，让其他请求继续处理。
	input := map[string]any{
		"id": issue["id"], "number": issue["number"],
		"title": issue["title"], "body": issue["body"],
	}
	previousTriage := str(issue["triageId"])
	previousUpdate := str(issue["updatedAt"])
	a.store.mu.RUnlock()

	triage, trace, audit, err := runPipeline(input, getSettings())
	if err != nil {
		if errors.Is(err, ErrNotConfigured) {
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{"detail": strings.TrimPrefix(err.Error(), "llm_not_configured: ")})
			return
		}
		writeJSON(w, http.StatusBadGateway, map[string]any{"detail": "分诊失败：" + err.Error()})
		return
	}
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	issue, ok = a.store.issues[id]
	if !ok || str(issue["triageId"]) != previousTriage || str(issue["updatedAt"]) != previousUpdate {
		writeJSON(w, http.StatusConflict, map[string]any{"detail": "Issue 已被更新，请刷新后重新分诊。"})
		return
	}
	a.adaptTriageToRepo(triage)
	a.store.saveTriage(triage, trace, audit)
	switch str(triage["type"]) {
	case "security":
		issue["status"] = "security_escalated"
	case "unknown":
		issue["status"] = "human_queue"
	default:
		issue["status"] = "triaged"
	}
	issue["updatedAt"] = nowISO()
	a.store.persistIssue(issue)
	writeJSON(w, http.StatusOK, map[string]any{"issue": a.store.serializeIssue(issue), "triage": triage, "trace": trace})
}

// 在同一把写锁内核对维护者看到的分诊版本并执行操作。旧客户端可省略 triageId。
func (a *App) reviewTarget(w http.ResponseWriter, id, triageID string) (map[string]any, map[string]any) {
	issue, ok := a.store.issues[id]
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]any{"detail": "Issue 不存在"})
		return nil, nil
	}
	tid := str(issue["triageId"])
	triage := a.store.triages[tid]
	if triage == nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请先运行分诊。"})
		return nil, nil
	}
	if triageID != "" && triageID != tid {
		writeJSON(w, http.StatusConflict, map[string]any{"detail": "分诊结果已更新，请刷新后重新核对。"})
		return nil, nil
	}
	if triage["approval"] != nil || triage["status"] == "approved" {
		writeJSON(w, http.StatusConflict, map[string]any{"detail": "此分诊已确认，请刷新查看处理记录。"})
		return nil, nil
	}
	return issue, triage
}

func (a *App) handleApprove(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		TriageID string   `json:"triageId"`
		Actions  []string `json:"actions"`
		Note     string   `json:"note"`
	}
	if err := readJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"})
		return
	}
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	issue, triage := a.reviewTarget(w, r.PathValue("id"), payload.TriageID)
	if triage == nil {
		return
	}
	repo := a.repoSnapshot()
	if repo.Connected {
		labels, owner, commentPosted, err := a.githubWriteback(issue, triage, payload.Actions)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "GitHub 写回失败：" + err.Error()})
			return
		}
		if err := a.store.applyApproval(issue, triage, payload.Actions, payload.Note); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]any{"detail": err.Error()})
			return
		}
		if approval := toMap(triage["approval"]); approval != nil {
			if len(labels) > 0 {
				approval["appliedLabels"] = labels
			}
			if owner != "" {
				approval["appliedOwner"] = owner
			}
			approval["commentPosted"] = commentPosted
			approval["writeback"] = map[string]any{
				"target": "github", "repo": repo.Owner + "/" + repo.Repo,
				"issueNumber": issue["number"], "htmlUrl": repo.HTMLURL,
			}
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"issue": a.store.serializeIssue(issue), "triage": triage,
			"message": fmt.Sprintf("已写回 GitHub #%v（标签 / 负责人 / 评论均按确认结果提交）", issue["number"]),
		})
		return
	}
	if err := a.store.applyApproval(issue, triage, payload.Actions, payload.Note); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"issue": a.store.serializeIssue(issue), "triage": triage, "message": "已按人工确认应用白名单写回（模拟）"})
}

func (a *App) handleReject(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		TriageID string `json:"triageId"`
		Reason   string `json:"reason"`
	}
	if err := readJSON(r, &payload); err != nil && !errors.Is(err, io.EOF) {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"})
		return
	}
	a.store.mu.Lock()
	defer a.store.mu.Unlock()
	issue, triage := a.reviewTarget(w, r.PathValue("id"), payload.TriageID)
	if triage == nil {
		return
	}
	if triage["status"] != "human_queue" {
		triage["status"] = "human_queue"
		a.store.appendAudit(map[string]any{
			"id": shortID("aud"), "traceId": triage["traceId"], "triageId": triage["id"],
			"issueId": issue["id"], "issueNumber": issue["number"], "agent": "human_reject",
			"agentTitle": "人工打回（维护者）", "owner": "human", "action": "reject", "status": "completed",
			"matchedRules": []string{"needs_human_review=true"}, "type": triage["type"],
			"evidence": toMap(triage["evidence"])["status"], "labels": []any{}, "ownerCandidate": "—",
			"timestamp": nowISO(), "note": payload.Reason,
		})
		a.store.persistTriage(triage)
	}
	issue["status"] = "human_queue"
	issue["updatedAt"] = nowISO()
	a.store.persistIssue(issue)
	writeJSON(w, http.StatusOK, map[string]any{"issue": a.store.serializeIssue(issue), "triage": triage, "message": "已打回人工队列"})
}

func (a *App) handleListTraces(w http.ResponseWriter, r *http.Request) {
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	rows := []map[string]any{}
	for _, trace := range a.store.traces {
		issue := a.store.issues[str(trace["issueId"])]
		issueStatus := "—"
		if issue != nil {
			issueStatus = str(issue["status"])
		}
		agents := map[string]bool{}
		for _, ev := range toMaps(trace["events"]) {
			if str(ev["status"]) == "skipped" {
				continue
			}
			switch key := str(ev["agent"]); key {
			case "main_plan", "main_aggregate":
				agents["main"] = true
			case "type_triage", "evidence_check", "label_owner", "reply_draft":
				agents[key] = true
			}
		}
		rows = append(rows, map[string]any{
			"traceId": trace["traceId"], "issueId": trace["issueId"], "issueNumber": trace["issueNumber"],
			"issueTitle": trace["issueTitle"], "type": trace["type"], "status": trace["status"],
			"startedAt": trace["startedAt"], "durationMs": trace["durationMs"], "eventCount": trace["eventCount"],
			"agentCount": len(agents), "issueStatus": issueStatus,
		})
	}
	// 按开始时间倒序
	for i := 0; i < len(rows); i++ {
		for j := i + 1; j < len(rows); j++ {
			if str(rows[j]["startedAt"]) > str(rows[i]["startedAt"]) {
				rows[i], rows[j] = rows[j], rows[i]
			}
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": rows, "total": len(rows)})
}

func (a *App) handleGetTrace(w http.ResponseWriter, r *http.Request) {
	traceID := r.PathValue("traceId")
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	trace := a.store.traceWithAudit(traceID)
	if trace == nil {
		writeJSON(w, http.StatusNotFound, map[string]any{"detail": "Trace 不存在"})
		return
	}
	issue := a.store.issues[str(trace["issueId"])]
	triage := a.store.triages[str(trace["triageId"])]
	var issueOut any = nil
	if issue != nil {
		issueOut = a.store.serializeIssue(issue)
	}
	writeJSON(w, http.StatusOK, map[string]any{"trace": trace, "issue": issueOut, "triage": triage})
}

func (a *App) handleAudit(w http.ResponseWriter, r *http.Request) {
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	items := a.store.sortedAudit(r.URL.Query().Get("issue_id"), r.URL.Query().Get("trace_id"))
	writeJSON(w, http.StatusOK, map[string]any{"items": items, "total": len(items)})
}

func (a *App) handleConfig(w http.ResponseWriter, r *http.Request) {
	labels := seedLabels()
	signals := []string{}
	for _, s := range securityRuleSpecs {
		signals = append(signals, s.Name)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"framework": frameworkInfo(), "harness": harnessInfo(), "llm": getSettings().PublicInfo(),
		"labels": labels, "modules": seedModules(), "owners": seedOwners(),
		"typeRules": seedTypeRules(), "routeTable": seedRouteTable(), "replyTemplates": seedReplyTemplates(),
		"evidenceRules": map[string]any{
			"patterns": evidenceRulePatterns, "missingLabels": missingLabels, "followUpQuestions": followUpQuestions,
		},
		"p4DataAssets":    p4SkillDataAssets(),
		"securitySignals": signals,
		"governance": map[string]any{
			"autoClose": false, "writesRequireHumanApproval": true,
			"allowedWrites": allowedWriteActions, "forbidden": []string{"close_issue", "delete_issue", "auto_merge", "promise_fix"},
		},
	})
}

func (a *App) handleSecurity(w http.ResponseWriter, r *http.Request) {
	a.store.mu.RLock()
	defer a.store.mu.RUnlock()
	items := a.store.sortedIssues("", "security", "all")
	sop := []string{
		"安全识别：安全预检命中或 dak 判定为安全类，立即标记安全并优先插队，进入独立安全队列（不进入普通缺陷队列）。",
		"限制公开：不生成公开回复草稿，只生成内部升级建议；复现细节与漏洞信息不出现在公开区。",
		"人工升级：通知安全负责人与维护者，引导通过私有漏洞报告 / SECURITY.md 流程处置。",
		"谨慎核查：在人工监督下补充证据与安全标签，不自动对外评论、不自动关闭。",
		"审计复盘：记录命中信号、判定依据与人工决定；若发现漏报则补充回归用例并修正规则。",
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"issues": items, "regression": runSecurityRegression(), "sop": sop, "llm": getSettings().PublicInfo(),
	})
}

var _ = time.Now
