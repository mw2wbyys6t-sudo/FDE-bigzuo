import type {
  AuditItem,
  CollabComment,
  CollabOverview,
  CollabSnapshot,
  ConfigResponse,
  Issue,
  LlmInfo,
  PlatformLink,
  PlatformRepo,
  RepoPull,
  RepoStatus,
  SharedIssuePayload,
  ShareLink,
  TeamMember,
  SecurityResponse,
  StatsResponse,
  TraceFull,
  TraceSummary,
  TriageFull,
} from './types'
import { authToken, clearAuth } from './auth'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || ''

export interface DemoData {
  health: {
    status: string
    mode: string
    llm: LlmInfo
    version: string
    time: string
    storage?: { engine: string; persistent: boolean; file?: string }
  }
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

async function request<T>(path: string, options?: RequestInit, timeoutMs = 6000): Promise<T> {
  if (demoMode) throw new Error('DEMO_MODE')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const token = authToken()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${API_BASE}/api${path}`, {
      headers,
      signal: controller.signal,
      ...options,
    })
    let data: any = null
    try {
      data = await res.json()
    } catch {
      // ignore
    }
    if (res.status === 401 && path !== '/auth/login' && !path.startsWith('/platform/')) {
      clearAuth()
      window.dispatchEvent(new Event('issuepilot:unauthorized'))
      throw new Error('登录已过期，请重新登录')
    }
    if (!res.ok) {
      let detail = `请求失败（${res.status}）`
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
      throw new Error(detail)
    }
    return data as T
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
  if (demoData !== null || demoMode) return
  try {
    await request('/health', undefined, 1800)
  } catch {
    const data = await loadDemo()
    if (data) demoMode = true
  }
}

function errDemo(action: string): never {
  throw new Error(`当前处于离线演示模式，${action}请连接动态服务后操作。`)
}

export const api = {
  async health() {
    await detectMode()
    if (demoMode && demoData) return demoData.health
    return request<{
      status: string
      mode: string
      llm: LlmInfo
      version: string
      time: string
      storage?: { engine: string; persistent: boolean; file?: string }
    }>('/health')
  },
  async stats() {
    await detectMode()
    if (demoMode && demoData) return demoData.stats
    return request<StatsResponse>('/stats')
  },
  async issues(params?: { q?: string; type?: string; status?: string; assignee?: string; page?: number; pageSize?: number }) {
    await detectMode()
    if (demoMode && demoData) {
      // 与 Go 后端保持同一口径：安全类始终置顶，且不被类型/状态筛选掉；搜索仍作用于全部 Issue。
      const q = params?.q?.toLowerCase().trim()
      const typ = params?.type && params.type !== 'all' ? params.type : ''
      const status = params?.status && params.status !== 'all' ? params.status : ''
      let items = [...demoData.issues].sort((a, b) => {
        const sa = a.triage?.type === 'security' ? 1 : 0
        const sb = b.triage?.type === 'security' ? 1 : 0
        if (sa !== sb) return sb - sa
        return b.number - a.number
      })
      if (q) items = items.filter((i) => `${i.number} ${i.title} ${i.body} ${i.author}`.toLowerCase().includes(q))
      if (typ) {
        items = items.filter((i) => {
          const isSec = i.triage?.type === 'security'
          if (typ === 'security') return isSec
          return isSec || i.triage?.type === typ
        })
      }
      if (status) {
        items = items.filter((i) => i.triage?.type === 'security' || i.status === status)
      }
      const total = items.length
      const securityCount = items.filter((i) => i.triage?.type === 'security').length
      const pageSize = Math.max(0, params?.pageSize ?? 0)
      const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1
      const page = pageSize > 0 ? Math.min(Math.max(1, params?.page ?? 1), totalPages) : 1
      if (pageSize > 0) {
        const start = (page - 1) * pageSize
        items = items.slice(start, start + pageSize)
      }
      return { items, total, page, pageSize, totalPages, securityCount, generatedAt: new Date().toISOString() }
    }
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.type && params.type !== 'all') search.set('type', params.type)
    if (params?.status && params.status !== 'all') search.set('status', params.status)
    if (params?.assignee && params.assignee !== 'all') search.set('assignee', params.assignee)
    if (params?.page) search.set('page', String(params.page))
    if (params?.pageSize) search.set('pageSize', String(params.pageSize))
    const qs = search.toString()
    return request<{
      items: Issue[]
      total: number
      page: number
      pageSize: number
      totalPages: number
      securityCount: number
      generatedAt: string
    }>(`/issues${qs ? `?${qs}` : ''}`)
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
    return request<{ issue: Issue; triage: TriageFull; trace: TraceFull }>(`/issues/${id}/triage`, { method: 'POST' }, 180000)
  },
  async approve(id: string, triageId: string, actions: string[], note = '') {
    await detectMode()
    if (demoMode) return errDemo('人工确认写回')
    return request<{ issue: Issue; triage: TriageFull; message: string }>(`/issues/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ triageId, actions, note }),
    })
  },
  async reject(id: string, triageId: string, reason = '') {
    await detectMode()
    if (demoMode) return errDemo('打回人工')
    return request<{ issue: Issue; triage: TriageFull | null; message: string }>(`/issues/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ triageId, reason }),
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
  async repoStatus() {
    await detectMode()
    if (demoMode) {
      return { connected: false, provider: 'github', providerName: 'GitHub', url: '', owner: '', repo: '', fullName: '', name: '', description: '', stars: 0, openIssues: 0, defaultBranch: '', htmlUrl: '', lastSyncedAt: '', hasToken: false, labelCount: 0, assigneeCount: 0, issueCount: 0 } as RepoStatus
    }
    return request<RepoStatus>('/repo/status')
  },
  async connectRepo(payload: { url?: string; token?: string; provider?: string; owner?: string; repo?: string; fullName?: string; repoId?: string }) {
    await detectMode()
    if (demoMode) return errDemo('接入代码托管仓库')
    return request<RepoStatus>('/repo/connect', { method: 'POST', body: JSON.stringify(payload) }, 180000)
  },
  async syncRepo() {
    await detectMode()
    if (demoMode) return errDemo('同步仓库 Issues')
    return request<RepoStatus>('/repo/sync', { method: 'POST' }, 180000)
  },
  async disconnectRepo() {
    await detectMode()
    if (demoMode) return errDemo('断开仓库连接')
    return request<RepoStatus>('/repo/disconnect', { method: 'POST' })
  },
  async repoPulls() {
    await detectMode()
    if (demoMode) return { items: [] as RepoPull[], total: 0 }
    return request<{ items: RepoPull[]; total: number }>('/repo/pulls')
  },
  async issueAction(id: string, payload: { action: 'comment' | 'close' | 'reopen'; body?: string }) {
    await detectMode()
    if (demoMode) return errDemo('执行仓库 Issue 操作')
    return request<{ issue: Issue; message: string }>(`/repo/issues/${id}/action`, { method: 'POST', body: JSON.stringify(payload) }, 60000)
  },
  async pullAction(id: string, payload: { action: 'comment' | 'close' | 'reopen' | 'merge'; body?: string; mergeMethod?: string }) {
    await detectMode()
    if (demoMode) return errDemo('执行仓库 PR 操作')
    return request<{ pull: RepoPull; message: string }>(`/repo/pulls/${id}/action`, { method: 'POST', body: JSON.stringify(payload) }, 60000)
  },
  async team() {
    await detectMode()
    if (demoMode) return { members: [] as TeamMember[], me: null as TeamMember | null, permissions: { canWrite: false, isViewer: true, role: '离线演示' } }
    return request<{ members: TeamMember[]; me: TeamMember | null; permissions: { canWrite: boolean; isViewer: boolean; role: string } }>('/team')
  },
  async collabOverview() {
    await detectMode()
    if (demoMode) throw new Error('当前处于离线演示模式，无法读取团队协作总览，请连接动态服务后操作。')
    return request<CollabOverview>('/collab/overview')
  },
  async audit(scope?: string) {
    await detectMode()
    if (demoMode) return { items: [] as AuditItem[], total: 0 }
    return request<{ items: AuditItem[]; total: number }>(`/audit${scope ? `?scope=${encodeURIComponent(scope)}` : ''}`)
  },
  async issueCollab(id: string) {
    await detectMode()
    if (demoMode) return errDemo('读取团队协作信息')
    return request<CollabSnapshot>(`/issues/${id}/collab`)
  },
  async addIssueComment(id: string, text: string) {
    await detectMode()
    if (demoMode) return errDemo('发表团队评论')
    return request<{ comment: CollabComment; comments: CollabComment[]; mentions: { username: string; handle: string; name: string; role?: string }[] }>(`/issues/${id}/comments`, { method: 'POST', body: JSON.stringify({ text }) }, 30000)
  },
  async assignIssue(id: string, payload: { username?: string; self?: boolean; clear?: boolean }) {
    await detectMode()
    if (demoMode) return errDemo('认领或转交 Issue')
    return request<{ issue: Issue; comments: CollabComment[]; message: string }>(`/issues/${id}/assign`, { method: 'POST', body: JSON.stringify(payload) }, 30000)
  },
  async createShareLink(id: string, rotate = false) {
    await detectMode()
    if (demoMode) return errDemo('创建只读分享链接')
    return request<{ share: ShareLink }>(`/issues/${id}/share`, { method: 'POST', body: JSON.stringify({ rotate }) })
  },
  async revokeShareLink(id: string) {
    await detectMode()
    if (demoMode) return errDemo('取消分享链接')
    return request<{ ok: boolean; share: null }>(`/issues/${id}/share`, { method: 'DELETE' })
  },
  async sharedIssue(token: string) {
    await detectMode()
    if (demoMode) return errDemo('读取分享内容')
    return request<SharedIssuePayload>(`/shared/${encodeURIComponent(token)}`, undefined, 30000)
  },
  async platformSession() {
    await detectMode()
    if (demoMode) return { platform: null as PlatformLink | null }
    return request<{ platform: PlatformLink | null }>('/platform/session')
  },
  async connectPlatform(provider: string, token: string) {
    await detectMode()
    if (demoMode) return errDemo('绑定代码托管平台账号')
    return request<{ platform: PlatformLink }>('/platform/connect', { method: 'POST', body: JSON.stringify({ provider, token }) }, 30000)
  },
  async disconnectPlatform() {
    await detectMode()
    if (demoMode) return errDemo('解除代码托管平台绑定')
    return request<{ ok: boolean; platform: PlatformLink | null }>('/platform/disconnect', { method: 'POST' })
  },
  async platformRepos(refresh = false) {
    await detectMode()
    if (demoMode) return errDemo('读取账户仓库')
    return request<{
      provider: string
      providerName: string
      account: PlatformLink['account']
      items: PlatformRepo[]
      total: number
      fetchedAt: string
      cached: boolean
    }>(`/platform/repos${refresh ? '?refresh=1' : ''}`, undefined, 60000)
  },
  isDemoMode() {
    return demoMode
  },
}
