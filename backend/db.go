package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"

	_ "modernc.org/sqlite"
)

// P2 · SQLite 持久化层
//
// 设计：Store 仍保留内存索引（读写快、逻辑与旧版一致），每次变更写穿到 SQLite；
// 启动时若数据库已有数据则直接从 SQLite 恢复，不再重新播种。
// 使用纯 Go 驱动 modernc.org/sqlite（CGO_ENABLED=0 可编译），零外部依赖。
//
// 表结构：
//   issues(id, number, status, data JSON, updated_at)
//   triages(id, issue_id, data JSON, updated_at)
//   traces(trace_id, issue_id, data JSON, updated_at)
//   audit(id, issue_id, trace_id, ts, data JSON)  -- append-only
//   meta(key, value)

const defaultDBFile = "issuepilot.db"

const sqliteSchema = `
CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY,
  number INTEGER NOT NULL,
  status TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS triages (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS traces (
  trace_id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL,
  trace_id TEXT NOT NULL,
  ts TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_triages_issue ON triages(issue_id);
CREATE INDEX IF NOT EXISTS idx_traces_issue ON traces(issue_id);
CREATE INDEX IF NOT EXISTS idx_audit_issue ON audit(issue_id, ts);
CREATE INDEX IF NOT EXISTS idx_audit_trace ON audit(trace_id, ts);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`

func (s *Store) openSQLite(path string) error {
	abs, err := filepath.Abs(path)
	if err != nil {
		abs = path
	}
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		return fmt.Errorf("创建数据目录失败: %w", err)
	}
	dsn := "file:" + filepath.ToSlash(abs) + "?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return fmt.Errorf("打开 SQLite 失败: %w", err)
	}
	// 单连接写入，配合 Store.mu 串行化写操作，避免 SQLITE_BUSY。
	db.SetMaxOpenConns(1)
	if err := db.Ping(); err != nil {
		_ = db.Close()
		return fmt.Errorf("连接 SQLite 失败: %w", err)
	}
	if _, err := db.Exec(sqliteSchema); err != nil {
		_ = db.Close()
		return fmt.Errorf("初始化 SQLite 表结构失败: %w", err)
	}
	if _, err := db.Exec(`INSERT INTO meta(key, value) VALUES('schema_version', '1') ON CONFLICT(key) DO UPDATE SET value=excluded.value`); err != nil {
		_ = db.Close()
		return fmt.Errorf("写入 schema_version 失败: %w", err)
	}
	s.db = db
	s.dbPath = abs
	s.storage = "sqlite"
	return nil
}

func (s *Store) closeDB() {
	if s.db != nil {
		_ = s.db.Close()
		s.db = nil
	}
}

// initPersistent 初始化存储：dbPath 为空或 "memory" 时退回内存存储（仅测试/演示）。
func (s *Store) initPersistent(settings Settings, dbPath string) error {
	dbPath = strings.TrimSpace(dbPath)
	if dbPath == "" || strings.EqualFold(dbPath, "memory") || dbPath == ":memory:" {
		s.storage = "memory"
		s.init(settings)
		return nil
	}
	if err := s.openSQLite(dbPath); err != nil {
		s.storage = "memory"
		return err
	}
	var count int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM issues`).Scan(&count); err != nil {
		s.closeDB()
		s.storage = "memory"
		return fmt.Errorf("读取 SQLite 失败: %w", err)
	}
	if count == 0 {
		// 首次启动：播种种子 Issue；Mock 测试模式下同步生成演示分诊样本。
		s.init(settings)
		return s.persistAll()
	}
	// 已有数据：直接恢复（保留人工确认、打回、新建 Issue 与审计记录）。
	return s.loadAll()
}

func decodeJSONMap(raw string) (map[string]any, error) {
	var m map[string]any
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		return nil, err
	}
	return m, nil
}

func (s *Store) loadAll() error {
	issues, err := s.loadTable(`SELECT data FROM issues ORDER BY number`)
	if err != nil {
		return err
	}
	triages, err := s.loadTable(`SELECT data FROM triages`)
	if err != nil {
		return err
	}
	traces, err := s.loadTable(`SELECT data FROM traces`)
	if err != nil {
		return err
	}
	audit, err := s.loadTable(`SELECT data FROM audit ORDER BY rowid`)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.issues = map[string]map[string]any{}
	for _, m := range issues {
		if id := str(m["id"]); id != "" {
			s.issues[id] = m
		}
	}
	s.triages = map[string]map[string]any{}
	for _, m := range triages {
		if id := str(m["id"]); id != "" {
			s.triages[id] = m
		}
	}
	s.traces = map[string]map[string]any{}
	for _, m := range traces {
		if id := str(m["traceId"]); id != "" {
			s.traces[id] = m
		}
	}
	s.audit = audit
	return nil
}

func (s *Store) loadTable(query string) ([]map[string]any, error) {
	rows, err := s.db.Query(query)
	if err != nil {
		return nil, fmt.Errorf("读取 SQLite 失败: %w", err)
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var raw string
		if err := rows.Scan(&raw); err != nil {
			return nil, err
		}
		m, err := decodeJSONMap(raw)
		if err != nil {
			log.Printf("跳过损坏的数据行: %v", err)
			continue
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// persistAll 全量写入（事务），用于首次播种与兜底。
func (s *Store) persistAll() error {
	if s.db == nil {
		return nil
	}
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()
	for _, issue := range s.issues {
		if err := txPersistIssue(tx, issue); err != nil {
			return err
		}
	}
	for _, triage := range s.triages {
		if err := txPersistTriage(tx, triage); err != nil {
			return err
		}
	}
	for _, trace := range s.traces {
		if err := txPersistTrace(tx, trace); err != nil {
			return err
		}
	}
	for _, item := range s.audit {
		if err := txPersistAudit(tx, item); err != nil {
			return err
		}
	}
	return tx.Commit()
}

type sqlExecer interface {
	Exec(query string, args ...any) (sql.Result, error)
}

func txPersistIssue(ex sqlExecer, issue map[string]any) error {
	if ex == nil || issue == nil {
		return nil
	}
	raw, err := json.Marshal(issue)
	if err != nil {
		return err
	}
	_, err = ex.Exec(`INSERT INTO issues(id, number, status, data, updated_at) VALUES(?,?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET number=excluded.number, status=excluded.status, data=excluded.data, updated_at=excluded.updated_at`,
		str(issue["id"]), int(toFloat(issue["number"], 0)), str(issue["status"]), string(raw), firstNonEmpty(str(issue["updatedAt"]), nowISO()))
	return err
}

func txPersistTriage(ex sqlExecer, triage map[string]any) error {
	if ex == nil || triage == nil {
		return nil
	}
	raw, err := json.Marshal(triage)
	if err != nil {
		return err
	}
	_, err = ex.Exec(`INSERT INTO triages(id, issue_id, data, updated_at) VALUES(?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET issue_id=excluded.issue_id, data=excluded.data, updated_at=excluded.updated_at`,
		str(triage["id"]), str(triage["issueId"]), string(raw), firstNonEmpty(str(triage["createdAt"]), nowISO()))
	return err
}

func txPersistTrace(ex sqlExecer, trace map[string]any) error {
	if ex == nil || trace == nil {
		return nil
	}
	raw, err := json.Marshal(trace)
	if err != nil {
		return err
	}
	_, err = ex.Exec(`INSERT INTO traces(trace_id, issue_id, data, updated_at) VALUES(?,?,?,?)
		ON CONFLICT(trace_id) DO UPDATE SET issue_id=excluded.issue_id, data=excluded.data, updated_at=excluded.updated_at`,
		str(trace["traceId"]), str(trace["issueId"]), string(raw), firstNonEmpty(str(trace["startedAt"]), nowISO()))
	return err
}

func txPersistAudit(ex sqlExecer, item map[string]any) error {
	if ex == nil || item == nil {
		return nil
	}
	raw, err := json.Marshal(item)
	if err != nil {
		return err
	}
	_, err = ex.Exec(`INSERT INTO audit(id, issue_id, trace_id, ts, data) VALUES(?,?,?,?,?)
		ON CONFLICT(id) DO UPDATE SET issue_id=excluded.issue_id, trace_id=excluded.trace_id, ts=excluded.ts, data=excluded.data`,
		str(item["id"]), str(item["issueId"]), str(item["traceId"]), firstNonEmpty(str(item["timestamp"]), nowISO()), string(raw))
	return err
}

func (s *Store) dbExec(label string, fn func(ex sqlExecer) error) {
	if s.db == nil {
		return
	}
	if err := fn(s.db); err != nil {
		log.Printf("SQLite 写入失败（%s）: %v", label, err)
	}
}

// 写穿接口：全部在持有 Store.mu 时调用；写失败只记日志，不阻断内存态主流程。
func (s *Store) persistIssue(issue map[string]any) {
	s.dbExec("issue", func(ex sqlExecer) error { return txPersistIssue(ex, issue) })
}

func (s *Store) persistTriage(triage map[string]any) {
	s.dbExec("triage", func(ex sqlExecer) error { return txPersistTriage(ex, triage) })
}

func (s *Store) persistTrace(trace map[string]any) {
	s.dbExec("trace", func(ex sqlExecer) error { return txPersistTrace(ex, trace) })
}

func (s *Store) persistAuditItem(item map[string]any) {
	s.dbExec("audit", func(ex sqlExecer) error { return txPersistAudit(ex, item) })
}

// appendAudit 追加一条审计记录并写穿 SQLite（append-only，不提供删除/更新入口）。
func (s *Store) appendAudit(item map[string]any) {
	s.audit = append(s.audit, item)
	s.persistAuditItem(item)
}

func (s *Store) storageInfo() map[string]any {
	engine := s.storage
	if engine == "" {
		engine = "memory"
	}
	info := map[string]any{"engine": engine, "persistent": s.db != nil}
	if s.dbPath != "" {
		info["file"] = filepath.Base(s.dbPath)
	}
	return info
}
