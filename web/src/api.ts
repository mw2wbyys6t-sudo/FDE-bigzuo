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

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    let detail = `请求失败（${res.status}）`
    try {
      const data = await res.json()
      if (data?.detail) detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
    } catch {
      // ignore parse error
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

export interface IssueListResponse {
  items: Issue[]
  total: number
  generatedAt: string
}

export interface IssueDetailResponse {
  issue: Issue
  triage: TriageFull | null
  trace: TraceFull | null
}

export const api = {
  stats: () => request<StatsResponse>('/stats'),
  issues: (params?: { q?: string; type?: string; status?: string }) => {
    const search = new URLSearchParams()
    if (params?.q) search.set('q', params.q)
    if (params?.type && params.type !== 'all') search.set('type', params.type)
    if (params?.status && params.status !== 'all') search.set('status', params.status)
    const qs = search.toString()
    return request<IssueListResponse>(`/issues${qs ? `?${qs}` : ''}`)
  },
  issue: (id: string) => request<IssueDetailResponse>(`/issues/${id}`),
  triage: (id: string) =>
    request<{ issue: Issue; triage: TriageFull; trace: TraceFull }>(`/issues/${id}/triage`, {
      method: 'POST',
    }),
  approve: (id: string, actions: string[], note = '') =>
    request<{ issue: Issue; triage: TriageFull; message: string }>(`/issues/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ actions, note }),
    }),
  reject: (id: string, reason = '') =>
    request<{ issue: Issue; triage: TriageFull | null; message: string }>(`/issues/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  createIssue: (payload: { title: string; body: string; author?: string }) =>
    request<{ issue: Issue }>('/issues', { method: 'POST', body: JSON.stringify(payload) }),
  traces: () => request<{ items: TraceSummary[]; total: number }>('/traces'),
  trace: (traceId: string) =>
    request<{ trace: TraceFull; issue: Issue | null; triage: TriageFull | null }>(`/traces/${traceId}`),
  config: () => request<ConfigResponse>('/config'),
  security: () => request<SecurityResponse>('/security'),
  health: () =>
    request<{ status: string; mode: string; llm: LlmInfo; version: string; time: string }>('/health'),
}
