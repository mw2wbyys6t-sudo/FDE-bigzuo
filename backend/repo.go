package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type repoState struct {
	Connected     bool
	URL           string
	Owner         string
	Repo          string
	FullName      string
	Name          string
	Description   string
	Stars         int
	OpenIssues    int
	DefaultBranch string
	HTMLURL       string
	LastSyncedAt  string
	Token         string
	Labels        []string
	Assignees     []string
}

func (a *App) repoSnapshot() repoState {
	a.repoMu.Lock()
	defer a.repoMu.Unlock()
	return a.repo
}

func (a *App) repoStatusPayload() map[string]any {
	a.repoMu.Lock()
	repo := a.repo
	a.repoMu.Unlock()
	a.store.mu.RLock()
	issueCount := len(a.store.issues)
	a.store.mu.RUnlock()
	fullName := ""
	if repo.Owner != "" && repo.Repo != "" {
		fullName = repo.Owner + "/" + repo.Repo
	}
	return map[string]any{
		"connected": repo.Connected, "url": repo.URL, "owner": repo.Owner, "repo": repo.Repo,
		"fullName": fullName, "name": repo.Name, "description": repo.Description,
		"stars": repo.Stars, "openIssues": repo.OpenIssues, "defaultBranch": repo.DefaultBranch,
		"htmlUrl": repo.HTMLURL, "lastSyncedAt": repo.LastSyncedAt, "hasToken": repo.Token != "",
		"labelCount": len(repo.Labels), "assigneeCount": len(repo.Assignees), "issueCount": issueCount,
	}
}

var githubRepoURLPattern = regexp.MustCompile(`^(?:https?://)?(?:www\.)?github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)(?:/.*)?$`)
var githubRepoShortPattern = regexp.MustCompile(`^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)$`)

func parseGitHubRepoURL(input string) (owner, repo, url string, err error) {
	raw := strings.TrimSpace(input)
	if raw == "" {
		return "", "", "", errors.New("请输入 GitHub 仓库地址")
	}
	raw = regexp.MustCompile(`(?i)^git@github\.com:`).ReplaceAllString(raw, "https://github.com/")
	raw = strings.TrimRight(raw, "/")
	raw = regexp.MustCompile(`(?i)\.git$`).ReplaceAllString(raw, "")
	if m := githubRepoURLPattern.FindStringSubmatch(raw); m != nil {
		owner, repo = m[1], m[2]
	} else if m := githubRepoShortPattern.FindStringSubmatch(raw); m != nil {
		owner, repo = m[1], m[2]
	} else {
		return "", "", "", errors.New("仓库地址格式不正确，请填写 https://github.com/owner/repo 或 owner/repo")
	}
	return owner, repo, "https://github.com/" + owner + "/" + repo, nil
}

func githubAPI(method, apiPath, token string, body any) (any, error) {
	var reader io.Reader
	if body != nil {
		data, _ := json.Marshal(body)
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequest(method, "https://api.github.com"+apiPath, reader)
	if err != nil {
		return nil, errors.New("构造 GitHub 请求失败")
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	req.Header.Set("User-Agent", "IssuePilot-Go-Server")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, errors.New("GitHub API 请求失败，请检查网络后重试")
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	var data any
	_ = json.Unmarshal(raw, &data)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		msg := ""
		if m, ok := data.(map[string]any); ok {
			msg = str(m["message"])
		}
		switch resp.StatusCode {
		case 401:
			return nil, errors.New("GitHub Token 无效或已过期，请重新填写")
		case 403:
			if strings.Contains(strings.ToLower(msg), "rate limit") {
				return nil, errors.New("GitHub API 触发访问频率限制，请稍后重试或填写 Token")
			}
		case 404:
			return nil, errors.New("仓库或资源不存在（请检查地址，私有仓库需要填写 Token）")
		}
		if msg == "" {
			msg = fmt.Sprintf("GitHub API 请求失败（HTTP %d）", resp.StatusCode)
		}
		return nil, errors.New(msg)
	}
	return data, nil
}

func mapGitHubIssue(item map[string]any, owner, repo string) map[string]any {
	labelNames := []string{}
	if labels, ok := item["labels"].([]any); ok {
		for _, l := range labels {
			switch v := l.(type) {
			case string:
				labelNames = append(labelNames, v)
			case map[string]any:
				if str(v["name"]) != "" {
					labelNames = append(labelNames, str(v["name"]))
				}
			}
		}
	}
	assignees := []string{}
	if list, ok := item["assignees"].([]any); ok {
		for _, a := range list {
			if m, ok := a.(map[string]any); ok && str(m["login"]) != "" {
				assignees = append(assignees, str(m["login"]))
			}
		}
	}
	number := int(toFloat(item["number"], 0))
	author := ""
	if user, ok := item["user"].(map[string]any); ok {
		author = str(user["login"])
	}
	htmlURL := str(item["html_url"])
	if htmlURL == "" {
		htmlURL = fmt.Sprintf("https://github.com/%s/%s/issues/%d", owner, repo, number)
	}
	var ownerVal any = nil
	if len(assignees) > 0 {
		ownerVal = assignees[0]
	}
	issueLabels := []any{}
	for _, l := range labelNames {
		issueLabels = append(issueLabels, l)
	}
	return map[string]any{
		"id": fmt.Sprintf("ISS-%d", number), "number": number, "title": str(item["title"]), "body": str(item["body"]),
		"author": author, "repo": owner + "/" + repo,
		"createdAt": firstNonEmpty(str(item["created_at"]), nowISO()), "updatedAt": firstNonEmpty(str(item["updated_at"]), nowISO()),
		"status": "pending", "labels": issueLabels, "owner": ownerVal, "appliedActions": []any{},
		"triageId": nil, "traceId": nil,
		"github": map[string]any{
			"number": number, "state": firstNonEmpty(str(item["state"]), "open"), "htmlUrl": htmlURL,
			"labels": labelNames, "assignees": assignees, "comments": int(toFloat(item["comments"], 0)),
		},
	}
}

func (a *App) syncGitHubRepo(owner, repo, token string, reset bool) (int, error) {
	repoInfoRaw, err := githubAPI(http.MethodGet, fmt.Sprintf("/repos/%s/%s", owner, repo), token, nil)
	if err != nil {
		return 0, err
	}
	repoInfo, _ := repoInfoRaw.(map[string]any)
	labels := []string{}
	if raw, err := githubAPI(http.MethodGet, fmt.Sprintf("/repos/%s/%s/labels?per_page=100", owner, repo), token, nil); err == nil {
		if list, ok := raw.([]any); ok {
			for _, l := range list {
				if m, ok := l.(map[string]any); ok && str(m["name"]) != "" {
					labels = append(labels, str(m["name"]))
				}
			}
		}
	}
	assignees := []string{}
	if raw, err := githubAPI(http.MethodGet, fmt.Sprintf("/repos/%s/%s/assignees?per_page=50", owner, repo), token, nil); err == nil {
		if list, ok := raw.([]any); ok {
			for _, u := range list {
				if m, ok := u.(map[string]any); ok && str(m["login"]) != "" {
					assignees = append(assignees, str(m["login"]))
				}
			}
		}
	}
	fetched := []map[string]any{}
	for page := 1; page <= 5; page++ {
		raw, err := githubAPI(http.MethodGet, fmt.Sprintf("/repos/%s/%s/issues?state=open&per_page=100&page=%d&sort=updated&direction=desc", owner, repo, page), token, nil)
		if err != nil {
			return 0, err
		}
		list, _ := raw.([]any)
		if len(list) == 0 {
			break
		}
		for _, it := range list {
			if m, ok := it.(map[string]any); ok {
				if _, isPR := m["pull_request"]; isPR {
					continue
				}
				fetched = append(fetched, m)
			}
		}
		if len(list) < 100 {
			break
		}
	}

	a.store.mu.Lock()
	nextIssues := map[string]map[string]any{}
	for _, item := range fetched {
		mapped := mapGitHubIssue(item, owner, repo)
		id := str(mapped["id"])
		if !reset {
			if existing, ok := a.store.issues[id]; ok {
				mapped["status"] = existing["status"]
				if labelsExisting := toStrings(existing["labels"]); len(labelsExisting) > 0 {
					vals := []any{}
					for _, l := range labelsExisting {
						vals = append(vals, l)
					}
					mapped["labels"] = vals
				}
				if existing["owner"] != nil {
					mapped["owner"] = existing["owner"]
				}
				mapped["appliedActions"] = existing["appliedActions"]
				mapped["triageId"] = existing["triageId"]
				mapped["traceId"] = existing["traceId"]
			}
		}
		nextIssues[id] = mapped
	}
	a.store.issues = nextIssues
	if reset {
		a.store.triages = map[string]map[string]any{}
		a.store.traces = map[string]map[string]any{}
		a.store.audit = []map[string]any{}
	}
	fullName := firstNonEmpty(str(repoInfo["full_name"]), owner+"/"+repo)
	htmlURL := firstNonEmpty(str(repoInfo["html_url"]), "https://github.com/"+owner+"/"+repo)
	if a.store.db != nil {
		_, _ = a.store.db.Exec(`DELETE FROM issues; DELETE FROM triages; DELETE FROM traces; DELETE FROM audit;`)
		for _, issue := range a.store.issues {
			a.store.persistIssue(issue)
		}
	}
	a.store.mu.Unlock()

	a.repoMu.Lock()
	a.repo.Connected = true
	a.repo.URL = "https://github.com/" + owner + "/" + repo
	a.repo.Owner = owner
	a.repo.Repo = repo
	a.repo.FullName = fullName
	a.repo.Name = fullName
	a.repo.Description = str(repoInfo["description"])
	a.repo.Stars = int(toFloat(repoInfo["stargazers_count"], 0))
	a.repo.OpenIssues = int(toFloat(repoInfo["open_issues_count"], 0))
	a.repo.DefaultBranch = str(repoInfo["default_branch"])
	a.repo.HTMLURL = htmlURL
	a.repo.LastSyncedAt = nowISO()
	a.repo.Token = token
	a.repo.Labels = labels
	a.repo.Assignees = assignees
	a.repoMu.Unlock()
	return len(nextIssues), nil
}

func (a *App) handleRepoStatus(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, a.repoStatusPayload())
}

func (a *App) handleRepoConnect(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		URL   string `json:"url"`
		Token string `json:"token"`
	}
	if err := readJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"})
		return
	}
	owner, repo, _, err := parseGitHubRepoURL(payload.URL)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": err.Error()})
		return
	}
	token := strings.TrimSpace(payload.Token)
	if token == "" {
		token = a.repoSnapshot().Token
	}
	if token == "" {
		token = strings.TrimSpace(getenvDefault("GITHUB_TOKEN", ""))
	}
	imported, err := a.syncGitHubRepo(owner, repo, token, true)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"detail": err.Error()})
		return
	}
	status := a.repoStatusPayload()
	status["imported"] = imported
	writeJSON(w, http.StatusOK, status)
}

func (a *App) handleRepoSync(w http.ResponseWriter, r *http.Request) {
	repo := a.repoSnapshot()
	if !repo.Connected {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "尚未连接 GitHub 仓库"})
		return
	}
	imported, err := a.syncGitHubRepo(repo.Owner, repo.Repo, repo.Token, false)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"detail": err.Error()})
		return
	}
	status := a.repoStatusPayload()
	status["imported"] = imported
	writeJSON(w, http.StatusOK, status)
}

func (a *App) handleRepoDisconnect(w http.ResponseWriter, r *http.Request) {
	a.store.mu.Lock()
	a.store.issues = map[string]map[string]any{}
	a.store.triages = map[string]map[string]any{}
	a.store.traces = map[string]map[string]any{}
	a.store.audit = []map[string]any{}
	if a.store.db != nil {
		_, _ = a.store.db.Exec(`DELETE FROM issues; DELETE FROM triages; DELETE FROM traces; DELETE FROM audit;`)
	}
	a.store.mu.Unlock()
	a.repoMu.Lock()
	a.repo = repoState{}
	a.repoMu.Unlock()
	writeJSON(w, http.StatusOK, a.repoStatusPayload())
}

func stripAt(name string) string {
	return strings.ToLower(strings.TrimPrefix(strings.TrimSpace(name), "@"))
}

func (a *App) adaptTriageToRepo(triage map[string]any) {
	repo := a.repoSnapshot()
	if !repo.Connected || len(repo.Assignees) == 0 || triage == nil {
		return
	}
	issueType := str(triage["type"])
	if issueType == "unknown" {
		return
	}
	chosen := repo.Assignees[0]
	if issueType == "security" {
		for _, a := range repo.Assignees {
			if strings.Contains(strings.ToLower(a), "security") || strings.Contains(strings.ToLower(a), "sec") {
				chosen = a
				break
			}
		}
	} else if owners := toMaps(triage["owners"]); len(owners) > 0 {
		primary := stripAt(str(owners[0]["name"]))
		for _, a := range repo.Assignees {
			if strings.ToLower(a) == primary {
				chosen = a
				break
			}
		}
	}
	module := "web"
	moduleName := "仓库维护"
	if lr := toMap(triage["labelResult"]); lr != nil {
		if m := toMap(lr["module"]); m != nil {
			module = firstNonEmpty(str(m["id"]), module)
			moduleName = firstNonEmpty(str(m["name"]), moduleName)
		}
	}
	candidates := []map[string]any{{
		"name": "@" + chosen, "display_name": chosen, "module": module, "module_name": moduleName,
		"role": firstNonEmpty(map[bool]string{true: "安全负责人 / 仓库协作者", false: "仓库协作者"}[issueType == "security"], "仓库协作者"),
	}}
	for _, a := range repo.Assignees {
		if len(candidates) >= 3 {
			break
		}
		if strings.EqualFold(a, chosen) {
			continue
		}
		candidates = append(candidates, map[string]any{"name": "@" + a, "display_name": a, "module": module, "module_name": moduleName, "role": "仓库协作者"})
	}
	triage["owners"] = candidates
	if lr := toMap(triage["labelResult"]); lr != nil {
		lr["owner_candidates"] = candidates
	}
	for _, result := range toMaps(triage["agentResults"]) {
		if str(result["agent"]) == "label_owner" {
			if data := toMap(result["data"]); data != nil {
				data["owner_candidates"] = candidates
			}
		}
	}
}

func (a *App) mapLabelsForRepo(labels []string) []string {
	repo := a.repoSnapshot()
	if len(repo.Labels) == 0 {
		return labels
	}
	exact := map[string]string{}
	for _, l := range repo.Labels {
		exact[strings.ToLower(l)] = l
	}
	out := []string{}
	seen := map[string]bool{}
	add := func(l string) {
		if l != "" && !seen[l] {
			seen[l] = true
			out = append(out, l)
		}
	}
	for _, label := range labels {
		if hit, ok := exact[strings.ToLower(label)]; ok {
			add(hit)
			continue
		}
		add(label)
	}
	return out
}

func (a *App) githubWriteback(issue, triage map[string]any, actions []string) (labels []string, owner string, commentPosted bool, err error) {
	repo := a.repoSnapshot()
	if !repo.Connected {
		return nil, "", false, errors.New("当前未接入 GitHub 仓库，无法真实写回")
	}
	if repo.Token == "" {
		return nil, "", false, errors.New("未配置 GitHub Token：写回需要在“接入仓库”中填写具有 repo 写权限的 Token")
	}
	trActions := toMap(triage["actions"])
	allowed := map[string]bool{}
	for _, a := range toStrings(trActions["allowed_writes"]) {
		allowed[a] = true
	}
	if len(actions) == 0 {
		return nil, "", false, errors.New("至少选择一项白名单写回动作")
	}
	for _, action := range actions {
		if !allowed[action] {
			if strings.Contains(action, "close") {
				return nil, "", false, errors.New("红线拦截：系统不支持自动关闭 Issue，且不提供 close 能力。")
			}
			return nil, "", false, fmt.Errorf("越权写回：动作 %s 不在白名单内。", action)
		}
	}
	number := int(toFloat(issue["number"], 0))
	base := fmt.Sprintf("/repos/%s/%s/issues/%d", repo.Owner, repo.Repo, number)
	for _, action := range actions {
		switch action {
		case "add_labels":
			labels = a.mapLabelsForRepo(toStrings(triage["labels"]))
			if len(labels) > 0 {
				if _, err := githubAPI(http.MethodPost, base+"/labels", repo.Token, map[string]any{"labels": labels}); err != nil {
					return nil, "", false, err
				}
			}
		case "assign_owner":
			owners := toMaps(triage["owners"])
			if len(owners) == 0 {
				return nil, "", false, errors.New("缺少有效的负责人候选，请重新分诊或取消指派")
			}
			owner = strings.TrimPrefix(str(owners[0]["name"]), "@")
			if owner == "" {
				return nil, "", false, errors.New("缺少有效的负责人候选，请重新分诊或取消指派")
			}
			if _, err := githubAPI(http.MethodPost, base+"/assignees", repo.Token, map[string]any{"assignees": []string{owner}}); err != nil {
				return nil, "", false, err
			}
		case "add_comment":
			if str(triage["type"]) == "security" {
				return nil, "", false, errors.New("安全类禁止公开评论")
			}
			draft := toMap(triage["replyDraft"])
			body := ""
			if draft != nil {
				body = strings.TrimSpace(str(draft["draft_md"]))
			}
			if body == "" {
				return nil, "", false, errors.New("没有可发布的回复草稿")
			}
			if _, err := githubAPI(http.MethodPost, base+"/comments", repo.Token, map[string]any{"body": body}); err != nil {
				return nil, "", false, err
			}
			commentPosted = true
		}
	}
	return labels, owner, commentPosted, nil
}
