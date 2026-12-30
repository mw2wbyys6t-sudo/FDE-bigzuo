import { reactive } from 'vue'
import type { PlatformLink } from './types'

export interface AuthUser {
  username: string
  name: string
  role: string
  provider?: string
  providerName?: string
  avatarUrl?: string
  htmlUrl?: string
}

const STORAGE_KEY = 'issuepilot.auth.v1'
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || ''

export const authState = reactive<{ token: string; user: AuthUser | null }>({
  token: '',
  user: null,
})

function persist(token: string, user: AuthUser | null) {
  authState.token = token
  authState.user = user
  try {
    if (token) localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // localStorage 被禁用时仅保留内存态
  }
}

export function initAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (typeof parsed?.token === 'string' && parsed.token) {
      authState.token = parsed.token
      authState.user = parsed.user || null
    }
  } catch {
    persist('', null)
  }
}

export function authToken(): string {
  return authState.token
}

export function setAuth(token: string, user: AuthUser) {
  persist(token, user)
}

export function clearAuth() {
  persist('', null)
}

export function isLoggedIn(): boolean {
  return Boolean(authState.token)
}

export function isViewer(): boolean {
  return authState.user?.role === '只读访客'
}

export function canWrite(): boolean {
  return Boolean(authState.user) && authState.user?.role !== '只读访客'
}

export async function loginRequest(username: string, password: string): Promise<AuthUser> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      signal: controller.signal,
    })
    let data: any = null
    try {
      data = await res.json()
    } catch {
      // ignore
    }
    if (!res.ok) throw new Error(data?.detail || `登录失败（${res.status}）`)
    if (!data?.token || !data?.user) throw new Error('服务端返回的登录信息不完整')
    setAuth(data.token, data.user)
    return data.user as AuthUser
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('登录请求超时，请检查服务端是否已启动')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export async function loginWithPlatformRequest(provider: string, token: string): Promise<{ user: AuthUser; platform: PlatformLink | null }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    const res = await fetch(`${API_BASE}/api/auth/platform/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, token }),
      signal: controller.signal,
    })
    let data: any = null
    try {
      data = await res.json()
    } catch {
      // ignore
    }
    if (!res.ok) throw new Error(data?.detail || `平台账号登录失败（${res.status}）`)
    if (!data?.token || !data?.user) throw new Error('服务端返回的平台登录信息不完整')
    setAuth(data.token, data.user)
    return { user: data.user as AuthUser, platform: (data.platform || null) as PlatformLink | null }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw new Error('平台账号验证超时，请检查网络后重试')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchMe(): Promise<AuthUser | null> {
  if (!authState.token) return null
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${authState.token}` },
    })
    if (!res.ok) {
      clearAuth()
      return null
    }
    const data = await res.json()
    if (data?.user) {
      authState.user = data.user
      persist(authState.token, data.user)
      return data.user as AuthUser
    }
    return null
  } catch {
    return null
  }
}

export async function logoutRequest() {
  const token = authState.token
  try {
    if (token) {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
    }
  } catch {
    // 网络失败时仍清理本地会话
  } finally {
    clearAuth()
  }
}
