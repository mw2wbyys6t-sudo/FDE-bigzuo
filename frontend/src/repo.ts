import { reactive } from 'vue'
import { api } from './api'
import type { RepoStatus } from './types'

export const repoState = reactive<{
  status: RepoStatus | null
  loading: boolean
  connecting: boolean
  syncing: boolean
  error: string
}>({
  status: null,
  loading: false,
  connecting: false,
  syncing: false,
  error: '',
})

export async function loadRepoStatus(force = false) {
  if (repoState.status && !force) return repoState.status
  repoState.loading = true
  try {
    repoState.status = await api.repoStatus()
    return repoState.status
  } catch (e) {
    repoState.error = e instanceof Error ? e.message : '读取仓库状态失败'
    return repoState.status
  } finally {
    repoState.loading = false
  }
}

export async function connectRepo(url: string, token: string) {
  repoState.connecting = true
  repoState.error = ''
  try {
    const status = await api.connectRepo({ url, token: token.trim() || undefined })
    repoState.status = status
    return status
  } catch (e) {
    repoState.error = e instanceof Error ? e.message : '连接仓库失败'
    throw e
  } finally {
    repoState.connecting = false
  }
}

export async function syncRepo() {
  repoState.syncing = true
  repoState.error = ''
  try {
    const status = await api.syncRepo()
    repoState.status = status
    return status
  } catch (e) {
    repoState.error = e instanceof Error ? e.message : '同步仓库失败'
    throw e
  } finally {
    repoState.syncing = false
  }
}

export async function disconnectRepo() {
  repoState.error = ''
  try {
    const status = await api.disconnectRepo()
    repoState.status = status
    return status
  } catch (e) {
    repoState.error = e instanceof Error ? e.message : '断开仓库失败'
    throw e
  }
}
