package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

var ErrNotConfigured = errors.New("llm_not_configured")

// LLMClient 远端 OpenAI-compatible Chat Completions 客户端（不在本地运行模型）。
type LLMClient struct {
	settings Settings
}

func NewLLMClient(s Settings) *LLMClient { return &LLMClient{settings: s} }

func (c *LLMClient) ChatJSON(systemPrompt, userPrompt string, maxTokens int) (map[string]any, map[string]any, error) {
	if c.settings.Mode != "api" {
		return nil, nil, errors.New("当前为 Mock 测试模式，未启用远端大模型调用")
	}
	if !c.settings.Configured() {
		return nil, nil, fmt.Errorf("%w: 未配置远端大模型 API：请在本地 .env 中填写任一厂商 Key（LLM_DEEPSEEK_API_KEY / LLM_QWEN_API_KEY / LLM_ARK_API_KEY / LLM_OPENAI_API_KEY / LLM_CUSTOM_API_KEY），或设置通用 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL；系统不会在本地加载模型，也不会静默改用规则替身", ErrNotConfigured)
	}
	url := c.settings.BaseURL
	if !strings.HasSuffix(url, "/chat/completions") {
		url += "/chat/completions"
	}
	payload := map[string]any{
		"model":       c.settings.Model,
		"temperature": c.settings.Temperature,
		"max_tokens":  maxTokens,
		"stream":      false,
		"response_format": map[string]any{"type": "json_object"},
		"messages": []map[string]any{
			{"role": "system", "content": systemPrompt},
			{"role": "user", "content": userPrompt},
		},
	}
	client := &http.Client{Timeout: time.Duration(c.settings.TimeoutSecond) * time.Second}
	jsonMode := true
	var lastErr error
	for attempt := 0; attempt < 2; attempt++ {
		started := time.Now()
		bodyBytes, _ := json.Marshal(payload)
		req, _ := http.NewRequest(http.MethodPost, url, bytes.NewReader(bodyBytes))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+c.settings.APIKey)
		resp, err := client.Do(req)
		if err != nil {
			lastErr = errors.New("远端大模型网络请求失败或超时，已按兜底处理")
			if attempt == 0 {
				time.Sleep(600 * time.Millisecond)
				continue
			}
			return nil, nil, lastErr
		}
		const maxModelResponseBytes = 1 << 20
		respBody, readErr := io.ReadAll(io.LimitReader(resp.Body, maxModelResponseBytes+1))
		_ = resp.Body.Close()
		if readErr != nil {
			return nil, nil, errors.New("读取远端大模型响应失败")
		}
		if len(respBody) > maxModelResponseBytes {
			return nil, nil, errors.New("远端大模型响应超过大小上限")
		}
		if resp.StatusCode == http.StatusBadRequest && jsonMode && strings.Contains(strings.ToLower(string(respBody)), "response_format") {
			jsonMode = false
			delete(payload, "response_format")
			continue
		}
		if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
			return nil, nil, errors.New("远端大模型鉴权失败，请检查 .env 中的 LLM_API_KEY")
		}
		if resp.StatusCode == http.StatusNotFound {
			return nil, nil, errors.New("远端大模型端点不存在，请检查 LLM_BASE_URL 与 LLM_MODEL")
		}
		if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500 {
			lastErr = fmt.Errorf("远端大模型暂不可用（HTTP %d），已按兜底处理", resp.StatusCode)
			if attempt == 0 {
				time.Sleep(800 * time.Millisecond)
				continue
			}
			return nil, nil, lastErr
		}
		if resp.StatusCode >= 400 {
			detail := string(respBody)
			if len(detail) > 200 {
				detail = detail[:200]
			}
			return nil, nil, fmt.Errorf("远端大模型返回错误（HTTP %d）：%s", resp.StatusCode, detail)
		}
		var parsed map[string]any
		if err := json.Unmarshal(respBody, &parsed); err != nil {
			return nil, nil, errors.New("远端大模型返回内容不是合法 JSON 响应")
		}
		choices, _ := parsed["choices"].([]any)
		if len(choices) == 0 {
			return nil, nil, errors.New("远端大模型响应缺少 choices")
		}
		choice, _ := choices[0].(map[string]any)
		msg, _ := choice["message"].(map[string]any)
		content, ok := msg["content"].(string)
		if !ok || strings.TrimSpace(content) == "" {
			return nil, nil, errors.New("远端大模型返回了空内容")
		}
		data, err := extractJSONObject(content)
		if err != nil {
			return nil, nil, err
		}
		meta := map[string]any{
			"provider":   "openai-compatible",
			"model":      firstNonEmpty(str(parsed["model"]), c.settings.Model),
			"latency_ms": time.Since(started).Milliseconds(),
			"usage":      parsed["usage"],
		}
		return data, meta, nil
	}
	if lastErr == nil {
		lastErr = errors.New("远端大模型调用失败")
	}
	return nil, nil, lastErr
}

func extractJSONObject(content string) (map[string]any, error) {
	text := strings.TrimSpace(content)
	if idx := strings.Index(text, "```"); idx >= 0 {
		rest := text[idx+3:]
		rest = strings.TrimPrefix(rest, "json")
		if end := strings.Index(rest, "```"); end >= 0 {
			text = strings.TrimSpace(rest[:end])
		}
	}
	var data map[string]any
	if err := json.Unmarshal([]byte(text), &data); err == nil {
		return data, nil
	}
	start := strings.Index(text, "{")
	end := strings.LastIndex(text, "}")
	if start < 0 || end <= start {
		return nil, errors.New("大模型输出不是合法 JSON，无法通过契约校验")
	}
	if err := json.Unmarshal([]byte(text[start:end+1]), &data); err != nil {
		return nil, errors.New("大模型输出不是合法 JSON，无法通过契约校验")
	}
	return data, nil
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if strings.TrimSpace(v) != "" {
			return v
		}
	}
	return ""
}
