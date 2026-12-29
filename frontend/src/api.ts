import type {
  ConfigResponse,
  Issue,
  LlmInfo,
  SecurityResponse,
  StatsResponse,
  TraceFull,
  TraceSummary,
  TriageFull,
} from './types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || ''

export interface DemoData {
  health: { status: string; mode: string; llm: LlmInfo; version: string; time: string }
  stats: StatsResponse
  issues: Issue[]
  details: Record<string, { issue: Issue; triage: TriageFull | null; trace: TraceFull | null }>
  traces: TraceSummary[]
  traceDetails: Record<string, { trace: TraceFull; issue: Issue | null; triage: TriageFull | null }>
  config: ConfigResponse
  security: SecurityResponse
}

let demoData: DemoData | null = null
let demoMode = false
let backendAvailable = false
let nextDemoProbe = 0
let pendingProbe: Promise<void> | null = null

async function request<T>(path: string, options?: RequestInit, timeoutMs = 6000, allowInDemo = false): Promise<T> {
  if (demoMode && !allowInDemo) throw new Error('DEMO_MODE')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${API_BASE}/api${path}`, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options,
    })
    if (!res.ok) {
      let detail = `请求失败（${res.status}）`
      try {
        const data = await res.json()
        if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
      } catch {
        // ignore
      }
      throw new Error(detail)
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

async function loadDemo(): Promise<DemoData | null> {
  if (demoData) return demoData
  try {
    const res = await fetch('./demo-data.json', { cache: 'no-store' })
    if (!res.ok) return null
    demoData = (await res.json()) as DemoData
    return demoData
  } catch {
    return null
  }
}

async function detectMode(): Promise<void> {
  if (backendAvailable || (demoMode && Date.now() < nextDemoProbe)) return
  if (!pendingProbe) {
    pendingProbe = (async () => {
      try {
        await request('/health', undefined, 1800, true)
        backendAvailable = true
        demoMode = false
      } catch {
        const data = await loadDemo()
        if (data) {
          demoMode = true
          nextDemoProbe = Date.now() + 30000
        }
      }
    })()
  }
  try {
    await pendingProbe
  } finally {
    pendingProbe = null
  }
}

function errDemo(action: string): never {
  throw new Error(`当前为公开站点演示模式（内置 Mock 快照），${action}请在本地启动 Go 后端并配置远端大模型后操作。`)
}

export const api = {
  async health() {
    await detectMode()
    if (demoMode && demoData) return demoData.health
    return request<{ status: string; mode: string; llm: LlmInfo; version: string; time: string }>('/health')
  },
  async stats() {
    await detectMode()
    if (demoMode && demoData) return demoData.stats
    return request<StatsResponse>('/stats')
  },
  async issues(params?: { q?: string; type?: string; status?: string }) {
    await detectMode()
    if (demoMode && demoData) {
      let items = [...demoData.issues]
      const q = params?.q?.toLowerCase().trim()
      if (q) {
        items = items.filter((i) => `${i.number} ${i.title} ${i.body} ${i.author}`.toLowerCase().includes(q))
      }
      if (params?.type && params.type !== 'all') items = items.filter((i) => i.triage?.type === params.type)
      if (params?.status && params.status !== 'all') items = items.filter((i) => i.status === params.status)
      return { items, total: items.length, generatedAt: new Date().toISOString() }
    }
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.type && params.type !== 'all') search.set('type', params.type)
    if (params?.status && params.status !== 'all') search.set('status', params.status)
    const qs = search.toString()
    return request<{ items: Issue[]; total: number; generatedAt: string }>(`/issues${qs ? `?${qs}` : ''}`)
  },
  async issue(id: string) {
    await detectMode()
    if (demoMode && demoData) {
      const d = demoData.details[id]
      if (!d) throw new Error('Issue 不存在')
      return d
    }
    return request<{ issue: Issue; triage: TriageFull | null; trace: TraceFull | null }>(`/issues/${id}`)
  },
  async triage(id: string) {
    await detectMode()
    if (demoMode) return errDemo('运行分诊')
    return request<{ issue: Issue; triage: TriageFull; trace: TraceFull }>(`/issues/${id}/triage`, { method: 'POST' }, 120000)
  },
  async approve(id: string, actions: string[], note = '') {
    await detectMode()
    if (demoMode) return errDemo('人工确认写回')
    return request<{ issue: Issue; triage: TriageFull; message: string }>(`/issues/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ actions, note }),
    })
  },
  async reject(id: string, reason = '') {
    await detectMode()
    if (demoMode) return errDemo('打回人工')
    return request<{ issue: Issue; triage: TriageFull | null; message: string }>(`/issues/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
  async createIssue(payload: { title: string; body: string; author?: string }) {
    await detectMode()
    if (demoMode) return errDemo('新建 Issue')
    return request<{ issue: Issue }>('/issues', { method: 'POST', body: JSON.stringify(payload) })
  },
  async traces() {
    await detectMode()
    if (demoMode && demoData) return { items: demoData.traces, total: demoData.traces.length }
    return request<{ items: TraceSummary[]; total: number }>('/traces')
  },
  async trace(traceId: string) {
    await detectMode()
    if (demoMode && demoData) {
      const d = demoData.traceDetails[traceId]
      if (!d) throw new Error('Trace 不存在')
      return d
    }
    return request<{ trace: TraceFull; issue: Issue | null; triage: TriageFull | null }>(`/traces/${traceId}`)
  },
  async config() {
    await detectMode()
    if (demoMode && demoData) return demoData.config
    return request<ConfigResponse>('/config')
  },
  async security() {
    await detectMode()
    if (demoMode && demoData) return demoData.security
    return request<SecurityResponse>('/security')
  },
  isDemoMode() {
    return demoMode
  },
}
