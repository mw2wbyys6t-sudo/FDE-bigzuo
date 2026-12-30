// DeepSeek / OpenAI-compatible 远端大模型客户端（封装在服务端，浏览器永远拿不到 Key）。
// 支持从进程环境变量或本地 .env 读取配置；.env 已在 .gitignore 中，不会进入仓库。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadDotEnv() {
  if (process.env.ISSUEPILOT_SKIP_DOTENV === '1') return
  const candidates = [
    path.join(process.cwd(), '.env'),
    path.join(process.cwd(), '..', '.env'),
    path.join(__dirname, '.env'),
    path.join(__dirname, '..', '.env'),
  ]
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#') || !line.includes('=')) continue
        const idx = line.indexOf('=')
        const key = line.slice(0, idx).trim()
        let value = line.slice(idx + 1).trim()
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        if (key && process.env[key] === undefined) process.env[key] = value
      }
    } catch {
      // .env 读取失败不影响运行，继续使用进程环境变量
    }
  }
}

loadDotEnv()

const PROVIDER_NAMES = {
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  ark: '火山方舟',
  openai: 'OpenAI',
  custom: '自定义 OpenAI-compatible',
}

export function llmConfig() {
  const provider = (process.env.LLM_PROVIDER || 'deepseek').trim().toLowerCase()
  const upper = provider.toUpperCase().replace(/[^A-Z0-9]/g, '_')
  let baseUrl = (process.env[`LLM_${upper}_BASE_URL`] || process.env.LLM_BASE_URL || '').trim()
  let apiKey = (process.env[`LLM_${upper}_API_KEY`] || process.env.DEEPSEEK_API_KEY || process.env.LLM_API_KEY || '').trim()
  let model = (process.env[`LLM_${upper}_MODEL`] || process.env.LLM_MODEL || '').trim()
  if (!baseUrl && provider === 'deepseek') baseUrl = 'https://api.deepseek.com/v1'
  if (!model && provider === 'deepseek') model = 'deepseek-chat'
  // 通用覆盖项优先级最高，便于切换到任意 OpenAI-compatible 网关
  if (process.env.LLM_BASE_URL && process.env.LLM_BASE_URL.trim()) {
    baseUrl = process.env.LLM_BASE_URL.trim()
  }
  if (process.env.LLM_MODEL && process.env.LLM_MODEL.trim()) {
    model = process.env.LLM_MODEL.trim()
  }
  if (process.env.LLM_API_KEY && process.env.LLM_API_KEY.trim()) {
    apiKey = process.env.LLM_API_KEY.trim()
  }
  baseUrl = baseUrl.replace(/\/+$/, '')
  const timeoutSeconds = Number.parseInt(process.env.LLM_TIMEOUT_SECONDS || '30', 10)
  const timeoutMs = (Number.isFinite(timeoutSeconds) && timeoutSeconds >= 5 ? timeoutSeconds : 30) * 1000
  const temperature = Number.parseFloat(process.env.LLM_TEMPERATURE || '0.1')
  const modeEnv = String(process.env.ISSUEPILOT_MODE || 'api').trim().toLowerCase()
  const enabled = modeEnv !== 'mock' && Boolean(apiKey && baseUrl && model)
  return {
    provider,
    providerName: PROVIDER_NAMES[provider] || provider,
    baseUrl,
    apiKey,
    model,
    enabled,
    mode: enabled ? 'api' : 'mock',
    timeoutMs,
    temperature: Number.isFinite(temperature) ? temperature : 0.1,
  }
}

export function llmInfo() {
  const c = llmConfig()
  return {
    mode: c.mode,
    provider: c.provider,
    provider_name: c.providerName,
    configured: c.enabled,
    model: c.enabled ? c.model : '',
    base_url_configured: Boolean(c.baseUrl),
    api_key_configured: Boolean(c.apiKey),
  }
}

export function llmStatusLabel() {
  const c = llmConfig()
  if (!c.enabled) return '规则兜底（未启用大模型）'
  return `${c.providerName} · ${c.model}`
}

function extractJSONObject(content) {
  let text = String(content || '').trim()
  if (text.includes('```')) {
    const start = text.indexOf('```')
    let rest = text.slice(start + 3)
    rest = rest.replace(/^json/i, '')
    const end = rest.indexOf('```')
    if (end >= 0) rest = rest.slice(0, end)
    text = rest.trim()
  }
  try {
    return JSON.parse(text)
  } catch {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1))
      } catch {
        // fall through
      }
    }
    throw new Error('远端大模型返回内容不是合法 JSON 对象')
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 调用远端 Chat Completions（JSON 模式）。成功返回 { data, meta }，失败抛出可读错误。
 * apiKey 只在服务端使用，错误信息不回显 Key 或完整请求体。
 */
export async function chatJSON(agentKey, systemPrompt, payload, maxTokens = 1200) {
  const config = llmConfig()
  if (!config.enabled) {
    throw new Error('未配置远端大模型 API：请在服务端环境变量或本地 .env 配置 LLM_DEEPSEEK_API_KEY（DeepSeek）后重试')
  }
  const url = `${config.baseUrl}/chat/completions`
  const basePayload = {
    model: config.model,
    temperature: config.temperature,
    max_tokens: maxTokens,
    stream: false,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: JSON.stringify(payload) },
    ],
  }
  let requestPayload = { ...basePayload }
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), config.timeoutMs)
    const started = Date.now()
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(requestPayload),
        signal: controller.signal,
      })
      const raw = await res.text()
      if (res.status === 400 && attempt === 0 && /response_format/i.test(raw)) {
        const { response_format: _drop, ...rest } = requestPayload
        requestPayload = rest
        continue
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error('远端大模型鉴权失败，请检查服务端配置的 API Key')
      }
      if (res.status === 404) {
        throw new Error('远端大模型端点不存在，请检查 Base URL 与模型名')
      }
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`远端大模型暂不可用（HTTP ${res.status}）`)
        if (attempt === 0) {
          await sleep(700)
          continue
        }
        throw lastError
      }
      if (!res.ok) {
        throw new Error(`远端大模型请求失败（HTTP ${res.status}），请检查模型与请求参数`)
      }
      let parsed
      try {
        parsed = JSON.parse(raw)
      } catch {
        throw new Error('远端大模型返回内容不是合法 JSON 响应')
      }
      const choices = Array.isArray(parsed?.choices) ? parsed.choices : []
      if (choices.length === 0) throw new Error('远端大模型响应缺少 choices')
      const content = choices[0]?.message?.content
      if (!content || !String(content).trim()) throw new Error('远端大模型返回了空内容')
      const data = extractJSONObject(content)
      return {
        data,
        meta: {
          provider: 'openai-compatible',
          provider_name: config.providerName,
          model: parsed?.model || config.model,
          agent_key: agentKey,
          latency_ms: Date.now() - started,
          usage: parsed?.usage || null,
        },
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        lastError = new Error('远端大模型请求超时，请稍后重试')
        if (attempt === 0) {
          await sleep(300)
          continue
        }
        throw lastError
      }
      throw e
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastError || new Error('远端大模型调用失败')
}
