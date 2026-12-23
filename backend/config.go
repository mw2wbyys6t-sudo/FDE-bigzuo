package main

import (
	"bufio"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// Settings 运行配置：远端 OpenAI-compatible 大模型；不在本地加载模型。
// 支持通用 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL，也支持按厂商预置的
// LLM_<PROVIDER>_* 变量；LLM_PROVIDER 可选 deepseek / qwen / ark / openai / custom。
type Settings struct {
	Mode          string
	Provider      string
	BaseURL       string
	APIKey        string
	Model         string
	TimeoutSecond int
	Temperature   float64
	MaxTokens     int
}

type providerPreset struct {
	Key        string
	Name       string
	BaseURL    string
	DefaultMod string
	KeyVar     string
}

var providerPresets = []providerPreset{
	{Key: "deepseek", Name: "DeepSeek", BaseURL: "https://api.deepseek.com/v1", DefaultMod: "deepseek-chat"},
	{Key: "qwen", Name: "通义千问 compatible-mode", BaseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1", DefaultMod: "qwen-plus"},
	{Key: "ark", Name: "火山方舟", BaseURL: "https://ark.cn-beijing.volces.com/api/v3", DefaultMod: ""},
	{Key: "openai", Name: "OpenAI", BaseURL: "https://api.openai.com/v1", DefaultMod: "gpt-4o-mini"},
	{Key: "custom", Name: "自定义 OpenAI-compatible", BaseURL: "", DefaultMod: ""},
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

func resolveProviderEnv(key string) (base, apiKey, model string) {
	up := strings.ToUpper(key)
	base = strings.TrimSpace(os.Getenv("LLM_" + up + "_BASE_URL"))
	apiKey = strings.TrimSpace(os.Getenv("LLM_" + up + "_API_KEY"))
	model = strings.TrimSpace(os.Getenv("LLM_" + up + "_MODEL"))
	return
}

func providerByKey(key string) *providerPreset {
	for i := range providerPresets {
		if providerPresets[i].Key == key {
			return &providerPresets[i]
		}
	}
	return nil
}

func resolveModelConfig() (provider, base, apiKey, model string) {
	requested := strings.ToLower(strings.TrimSpace(os.Getenv("LLM_PROVIDER")))
	order := []string{}
	if requested != "" {
		order = append(order, requested)
	}
	for _, p := range providerPresets {
		if p.Key != requested {
			order = append(order, p.Key)
		}
	}

	type candidate struct {
		key              string
		base, api, model string
	}
	candidates := map[string]candidate{}
	for _, key := range order {
		preset := providerByKey(key)
		b, k, m := resolveProviderEnv(key)
		if preset != nil {
			if b == "" {
				b = preset.BaseURL
			}
			if m == "" {
				m = preset.DefaultMod
			}
		}
		candidates[key] = candidate{key: key, base: b, api: k, model: m}
	}

	// 1) 显式 LLM_PROVIDER 且已配置 Key 时优先
	if requested != "" {
		if c, ok := candidates[requested]; ok && c.api != "" && c.base != "" && c.model != "" {
			provider, base, apiKey, model = c.key, c.base, c.api, c.model
		}
	}
	// 2) 自动选择第一个已配置完整 Key 的厂商（按 LLM_PROVIDER -> deepseek -> qwen -> ark -> openai -> custom）
	if apiKey == "" {
		for _, key := range order {
			c := candidates[key]
			if c.api != "" && c.base != "" && c.model != "" {
				provider, base, apiKey, model = c.key, c.base, c.api, c.model
				break
			}
		}
	}
	// 3) 尚未填 Key：仍返回首选厂商的 Base/Model，便于前端显示与后续补齐 Key
	if provider == "" {
		provider = requested
		if provider == "" {
			provider = "deepseek"
		}
		if c, ok := candidates[provider]; ok {
			base, apiKey, model = c.base, c.api, c.model
		}
	}
	// 4) 通用 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL 作为最终覆盖（兼容旧配置与自定义网关）
	if v := strings.TrimSpace(os.Getenv("LLM_BASE_URL")); v != "" {
		base = strings.TrimRight(v, "/")
		provider = "custom"
	}
	if v := strings.TrimSpace(os.Getenv("LLM_API_KEY")); v != "" {
		apiKey = v
	}
	if v := strings.TrimSpace(os.Getenv("LLM_MODEL")); v != "" {
		model = v
	}
	return provider, strings.TrimRight(base, "/"), apiKey, model
}

func getSettings() Settings {
	loadDotEnv()
	mode := strings.ToLower(strings.TrimSpace(os.Getenv("ISSUEPILOT_MODE")))
	// 当前 tty 阶段默认走本地确定性 Skill / 规则；api 预留给最终 LLM 接入。
	// 只有显式设置 ISSUEPILOT_MODE=api 时才保持 api 标记。
	if mode != "api" {
		mode = "mock"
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
	provider, base, key, model := resolveModelConfig()
	return Settings{
		Mode:          mode,
		Provider:      provider,
		BaseURL:       base,
		APIKey:        key,
		Model:         model,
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

func (s Settings) ProviderName() string {
	if p := providerByKey(s.Provider); p != nil {
		return p.Name
	}
	return s.Provider
}

func (s Settings) PublicInfo() map[string]any {
	configured := s.Configured()
	model := s.Model
	provider := s.Provider
	if s.Mode == "mock" {
		configured = true
		model = "deterministic-mock"
		provider = "mock"
	}
	return map[string]any{
		"mode":                s.Mode,
		"provider":            provider,
		"provider_name":       s.ProviderName(),
		"configured":          configured,
		"model":               model,
		"base_url_configured": s.BaseURL != "",
		"api_key_configured":  s.APIKey != "",
	}
}
