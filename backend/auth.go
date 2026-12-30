package main

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"strings"
	"sync"
	"time"
)

// AuthUser 是对外可见的登录用户信息（不含密码）。
type AuthUser struct {
	Username string `json:"username"`
	Name     string `json:"name"`
	Role     string `json:"role"`
}

type authAccount struct {
	Password string
	User     AuthUser
}

type authSession struct {
	User    AuthUser
	Expires time.Time
}

// AuthManager 是进程内会话存储；重启后需要重新登录。
type AuthManager struct {
	mu       sync.Mutex
	sessions map[string]authSession
}

var authAccounts = map[string]authAccount{
	"maintainer": {
		Password: "issuepilot123",
		User:     AuthUser{Username: "maintainer", Name: "林维护", Role: "维护者"},
	},
	"security": {
		Password: "security123",
		User:     AuthUser{Username: "security", Name: "安全值班", Role: "安全负责人"},
	},
}

func newAuthManager() *AuthManager {
	return &AuthManager{sessions: map[string]authSession{}}
}

func newSessionToken() string {
	buf := make([]byte, 24)
	if _, err := rand.Read(buf); err != nil {
		return shortID("tok")
	}
	return hex.EncodeToString(buf)
}

func (m *AuthManager) login(username, password string) (string, AuthUser, bool) {
	account, ok := authAccounts[strings.ToLower(strings.TrimSpace(username))]
	if !ok || account.Password != password {
		return "", AuthUser{}, false
	}
	token := newSessionToken()
	m.mu.Lock()
	m.sessions[token] = authSession{User: account.User, Expires: time.Now().Add(24 * time.Hour)}
	m.mu.Unlock()
	return token, account.User, true
}

func (m *AuthManager) userForToken(token string) (AuthUser, bool) {
	token = strings.TrimSpace(token)
	if token == "" {
		return AuthUser{}, false
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	session, ok := m.sessions[token]
	if !ok {
		return AuthUser{}, false
	}
	if time.Now().After(session.Expires) {
		delete(m.sessions, token)
		return AuthUser{}, false
	}
	return session.User, true
}

func (m *AuthManager) logout(token string) {
	m.mu.Lock()
	delete(m.sessions, strings.TrimSpace(token))
	m.mu.Unlock()
}

func (a *App) authManager() *AuthManager {
	a.authOnce.Do(func() {
		a.auth = newAuthManager()
	})
	return a.auth
}

func bearerToken(r *http.Request) string {
	header := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(header) > 7 && strings.EqualFold(header[:7], "Bearer ") {
		return strings.TrimSpace(header[7:])
	}
	return ""
}

func (a *App) handleAuthLogin(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := readJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"})
		return
	}
	username := strings.TrimSpace(payload.Username)
	if username == "" || strings.TrimSpace(payload.Password) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请输入用户名和密码"})
		return
	}
	token, user, ok := a.authManager().login(username, payload.Password)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"detail": "用户名或密码不正确"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"token":     token,
		"user":      user,
		"expiresIn": 86400,
	})
}

func (a *App) handleAuthMe(w http.ResponseWriter, r *http.Request) {
	user, ok := a.authManager().userForToken(bearerToken(r))
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"detail": "未登录或登录已过期"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"user": user})
}

func (a *App) handleAuthLogout(w http.ResponseWriter, r *http.Request) {
	a.authManager().logout(bearerToken(r))
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

// requireAuth 保护 /api/*（健康检查与登录接口除外）。
func (a *App) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path
		if r.Method == http.MethodOptions || !strings.HasPrefix(path, "/api/") ||
			path == "/api/health" || path == "/api/ready" || path == "/api/auth/login" {
			next.ServeHTTP(w, r)
			return
		}
		if _, ok := a.authManager().userForToken(bearerToken(r)); !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]any{"detail": "请先登录"})
			return
		}
		next.ServeHTTP(w, r)
	})
}
