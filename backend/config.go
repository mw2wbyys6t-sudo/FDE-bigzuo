package main

import (
	"bufio"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// Settings 运行配置：远端 OpenAI-compatible 大模型；不在本地加载模型。
type Settings struct {
	Mode          string
	BaseURL       string
	APIKey        string
	Model         string
	TimeoutSecond int
	Temperature   float64
	MaxTokens     int
}

func loadDotEnv() {
	root, _ := os.Getwd()
	candidates := []string{
		filepath.Join(root, ".env"),
		filepath.Join(filepath.Dir(root), ".env"),
		filepath.Join(filepath.Dir(filepath.Dir(root)), ".env"),
	}
	for _, path := range candidates {
		f, err := os.Open(path)
		if err != nil {
			continue
		}
		s := bufio.NewScanner(f)
		for s.Scan() {
			line := strings.TrimSpace(s.Text())
			if line == "" || strings.HasPrefix(line, "#") || !strings.Contains(line, "=") {
				continue
			}
			parts := strings.SplitN(line, "=", 2)
			k := strings.TrimSpace(parts[0])
			v := strings.TrimSpace(parts[1])
			v = strings.Trim(v, `"'`)
			if k != "" {
				if _, ok := os.LookupEnv(k); !ok {
					_ = os.Setenv(k, v)
				}
			}
		}
		_ = f.Close()
	}
}

func getSettings() Settings {
	loadDotEnv()
	mode := strings.ToLower(strings.TrimSpace(os.Getenv("ISSUEPILOT_MODE")))
	if mode != "mock" {
		mode = "api"
	}
	timeout, _ := strconv.Atoi(getenvDefault("LLM_TIMEOUT_SECONDS", "60"))
	if timeout < 5 {
		timeout = 60
	}
	temp, _ := strconv.ParseFloat(getenvDefault("LLM_TEMPERATURE", "0.1"), 64)
	maxTokens, _ := strconv.Atoi(getenvDefault("LLM_MAX_TOKENS", "1600"))
	if maxTokens < 128 {
		maxTokens = 1600
	}
	return Settings{
		Mode:          mode,
		BaseURL:       strings.TrimRight(strings.TrimSpace(os.Getenv("LLM_BASE_URL")), "/"),
		APIKey:        strings.TrimSpace(os.Getenv("LLM_API_KEY")),
		Model:         strings.TrimSpace(os.Getenv("LLM_MODEL")),
		TimeoutSecond: timeout,
		Temperature:   temp,
		MaxTokens:     maxTokens,
	}
}

func getenvDefault(key, def string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return def
}

func (s Settings) Configured() bool {
	return s.Mode == "api" && s.BaseURL != "" && s.APIKey != "" && s.Model != ""
}

func (s Settings) PublicInfo() map[string]any {
	configured := s.Configured()
	model := s.Model
	if s.Mode == "mock" {
		configured = true
		model = "deterministic-mock"
	}
	return map[string]any{
		"mode":               s.Mode,
		"configured":         configured,
		"model":              model,
		"base_url_configured": s.BaseURL != "",
		"api_key_configured":  s.APIKey != "",
	}
}
