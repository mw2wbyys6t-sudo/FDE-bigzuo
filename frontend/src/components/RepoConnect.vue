<template>
  <div class="repo-card card">
    <div v-if="repoState.loading && !repoState.status" class="repo-loading">
      <el-icon class="is-loading" :size="20"><Loading /></el-icon>
      <span>正在读取仓库连接状态…</span>
    </div>

    <template v-else-if="repoState.status?.connected && !showForm">
      <div class="repo-connected-head">
        <div class="repo-main">
          <div class="repo-icon"><el-icon :size="18"><Connection /></el-icon></div>
          <div style="min-width: 0">
            <div class="repo-title-row">
              <a class="repo-name" :href="repoState.status.htmlUrl || repoState.status.url" target="_blank" rel="noopener noreferrer">
                {{ repoState.status.fullName || repoState.status.name }}
                <el-icon :size="13"><TopRight /></el-icon>
              </a>
              <span class="badge badge-green">{{ repoState.status.providerName || 'GitHub' }} 仓库</span>
              <span class="badge" :class="repoState.status.hasToken ? 'badge-teal' : 'badge-amber'">
                {{ repoState.status.hasToken ? '已配置写回令牌' : '只读模式 · 未配置令牌' }}
              </span>
            </div>
            <div class="repo-desc">{{ repoState.status.description || '暂无仓库描述' }}</div>
            <div class="repo-meta">
              <span>已同步 Issue <b>{{ repoState.status.issueCount }}</b></span>
              <span>开放 Issue / PR <b>{{ repoState.status.openIssues }}</b></span>
              <span v-if="(repoState.status.pullCount ?? 0) > 0">已读取 PR <b>{{ repoState.status.pullCount }}</b></span>
              <span>Star <b>{{ repoState.status.stars }}</b></span>
              <span v-if="repoState.status.labelCount">仓库标签 <b>{{ repoState.status.labelCount }}</b></span>
              <span v-if="repoState.status.assigneeCount">可指派协作者 <b>{{ repoState.status.assigneeCount }}</b></span>
              <span v-if="repoState.status.lastSyncedAt">上次同步 <b>{{ formatSyncTime(repoState.status.lastSyncedAt) }}</b></span>
            </div>
            <div v-if="!repoState.status.hasToken" class="repo-tip">
              <el-icon :size="13"><Warning /></el-icon>
              当前仅能同步读取 Issue；要真实写回标签 / 评论 / 指派，请点击“更换仓库”绑定具备写权限的平台账号或填写访问令牌。
            </div>
          </div>
        </div>
        <div class="repo-actions">
          <el-button type="primary" :loading="repoState.syncing" :disabled="!writable" @click="handleSync">
            <el-icon><Refresh /></el-icon>{{ repoState.syncing ? '正在同步…' : `同步 ${repoState.status.providerName || ''} Issues` }}
          </el-button>
          <el-button :disabled="!writable" @click="startSwitch"><el-icon><Switch /></el-icon>更换仓库</el-button>
          <el-button link type="danger" :disabled="repoState.syncing || !writable" @click="handleDisconnect">断开连接</el-button>
        </div>
      </div>
      <div v-if="notice" class="repo-notice">{{ notice }}</div>
      <div v-if="repoState.error" class="repo-error"><el-icon><WarningFilled /></el-icon>{{ repoState.error }}</div>
    </template>

    <template v-else>
      <div class="repo-form-head">
        <div>
          <h2 class="section-title repo-form-title">接入代码托管平台仓库</h2>
          <p class="repo-form-sub">登录 GitHub、GitLab 或 Gitee 账号，直接选择你账户下的仓库并同步 Issues；也可以手动填写仓库地址。</p>
        </div>
        <el-button v-if="repoState.status?.connected" link @click="showForm = false">取消更换</el-button>
      </div>

      <div class="repo-tabs" role="tablist">
        <button type="button" class="repo-tab" :class="{ active: tab === 'mine' }" role="tab" @click="tab = 'mine'">
          <el-icon :size="14"><Connection /></el-icon>我的仓库
        </button>
        <button type="button" class="repo-tab" :class="{ active: tab === 'manual' }" role="tab" @click="tab = 'manual'">
          <el-icon :size="14"><Link /></el-icon>手动填写地址
        </button>
      </div>

      <template v-if="tab === 'mine'">
        <div v-if="!platform" class="platform-cta">
          <div class="platform-cta-mark"><el-icon :size="22"><Connection /></el-icon></div>
          <div class="platform-cta-copy">
            <b>登录代码托管平台，直接同步你的仓库</b>
            <p>授权后列出你账户下的仓库，一键连接并同步 Issues；写回仍受人工确认与治理红线约束。</p>
          </div>
          <div class="platform-cta-actions">
            <button v-for="p in platformProviders" :key="p.key" type="button" class="platform-pick" :disabled="!writable" @click="openPlatformDialog(p.key)">
              <span class="platform-pick-glyph" :style="{ background: p.color }">{{ p.glyph }}</span>{{ p.name }} 登录
            </button>
          </div>
        </div>

        <template v-else>
          <div class="platform-account">
            <div class="platform-account-main">
              <img v-if="platform.account.avatarUrl" :src="platform.account.avatarUrl" class="platform-avatar" :alt="platform.account.login" />
              <span v-else class="platform-avatar fallback" :style="{ background: platformMeta(platform.provider).color }">{{ platformMeta(platform.provider).glyph }}</span>
              <div>
                <b>{{ platform.account.name || platform.account.login }} <span class="platform-login-id">@{{ platform.account.login }}</span></b>
                <span>{{ platform.providerName }} 账号已授权 · 访问令牌仅保存在服务端内存</span>
              </div>
            </div>
            <div class="platform-account-actions">
              <el-button link size="small" :loading="reposLoading" @click="loadRepos(true)"><el-icon><Refresh /></el-icon>刷新仓库</el-button>
              <el-button link size="small" :disabled="!writable" @click="openPlatformDialog(platform.provider)"><el-icon><Switch /></el-icon>更换账号</el-button>
              <el-button link size="small" type="danger" :disabled="!writable" @click="unbindPlatform">解除绑定</el-button>
            </div>
          </div>

          <div class="platform-toolbar">
            <el-input v-model="repoQuery" placeholder="搜索仓库名称或描述…" clearable :prefix-icon="Search" style="max-width: 340px" />
            <span class="repo-count">共 {{ filteredRepos.length }} 个仓库</span>
          </div>

          <div v-if="reposError" class="repo-error"><el-icon><WarningFilled /></el-icon>{{ reposError }}</div>
          <div v-if="reposLoading" class="platform-loading">
            <el-icon class="is-loading" :size="18"><Loading /></el-icon>
            <span>正在读取 {{ platform.providerName }} 账户下的仓库…</span>
          </div>
          <div v-else-if="filteredRepos.length === 0" class="platform-empty">
            <el-icon :size="20"><Search /></el-icon>
            <b>没有找到匹配的仓库</b>
            <span>尝试更换关键词，或点击“更换账号”授权其他平台账号。</span>
          </div>
          <div v-else class="platform-repos">
            <div v-for="repo in visibleRepos" :key="repo.id" class="platform-repo">
              <span class="platform-repo-glyph" :style="{ background: platformMeta(repo.provider).color }">{{ platformMeta(repo.provider).glyph }}</span>
              <div class="platform-repo-info">
                <div class="platform-repo-line">
                  <b>{{ repo.fullName }}</b>
                  <span class="badge" :class="repo.private ? 'badge-amber' : 'badge-gray'">{{ repo.private ? '私有' : '公开' }}</span>
                  <span v-if="!repo.hasIssues" class="badge badge-gray">未开启 Issues</span>
                </div>
                <p>{{ repo.description || '暂无仓库描述' }}</p>
                <div class="platform-repo-meta">
                  <span>Star {{ repo.stars }}</span>
                  <span>Issue {{ repo.openIssues }}</span>
                  <span>默认分支 {{ repo.defaultBranch || '—' }}</span>
                  <span v-if="repo.updatedAt">最近更新 {{ formatSyncTime(repo.updatedAt) }}</span>
                </div>
              </div>
              <div class="platform-repo-actions">
                <el-button
                  type="primary"
                  size="small"
                  :loading="connectingId === repo.id"
                  :disabled="!!connectingId || !repo.hasIssues || !writable"
                  @click="connectFromList(repo)"
                >
                  {{ repo.hasIssues ? '连接并同步' : '未开启 Issues' }}
                </el-button>
                <a class="platform-repo-link" :href="repo.htmlUrl" target="_blank" rel="noopener noreferrer" title="在代码托管平台查看">
                  <el-icon :size="14"><TopRight /></el-icon>
                </a>
              </div>
            </div>
          </div>
          <div v-if="filteredRepos.length > visibleCount" class="platform-more">
            <el-button @click="visibleCount += 12">加载更多（剩余 {{ filteredRepos.length - visibleCount }} 个）</el-button>
          </div>
        </template>
      </template>

      <form v-else class="repo-form" @submit.prevent="handleConnect">
        <div class="repo-field">
          <span>项目地址</span>
          <el-input
            v-model="url"
            size="large"
            placeholder="https://github.com/owner/repo、https://gitlab.com/group/repo 或 https://gitee.com/owner/repo"
            :prefix-icon="Link"
            :disabled="repoState.connecting || !writable"
            clearable
          />
        </div>
        <div class="repo-field">
          <span>访问令牌 <em>可选，私有仓库或真实写回时需要</em></span>
          <el-input
            v-model="token"
            size="large"
            type="password"
            show-password
            placeholder="GitHub / GitLab / Gitee 个人访问令牌（仅保存在服务端内存）"
            :prefix-icon="Key"
            :disabled="repoState.connecting || !writable"
          />
        </div>
        <div class="repo-submit-row">
          <el-button type="primary" size="large" native-type="submit" :loading="repoState.connecting" :disabled="!writable" class="repo-submit">
            <el-icon v-if="!repoState.connecting"><Refresh /></el-icon>
            {{ repoState.connecting ? '正在读取仓库与 Issues…' : '连接并同步 Issues' }}
          </el-button>
          <span class="repo-hint">支持 GitHub / GitLab / Gitee；公开仓库可仅填地址读取，写回会真实调用平台 API，受治理红线约束。</span>
        </div>
      </form>

      <div v-if="repoState.error" class="repo-error"><el-icon><WarningFilled /></el-icon>{{ repoState.error }}</div>
      <div v-if="notice" class="repo-notice">{{ notice }}</div>
    </template>

    <PlatformAuthDialog v-model="platformDialog" mode="connect" :default-provider="dialogProvider" @success="onPlatformLinked" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessageBox } from 'element-plus'
import { Connection, Key, Link, Loading, Refresh, Search, Switch, TopRight, Warning, WarningFilled } from '@element-plus/icons-vue'
import { api } from '../api'
import { canWrite } from '../auth'
import { connectRepo, disconnectRepo, loadRepoStatus, repoState, syncRepo } from '../repo'
import { platformList, platformMeta } from '../platforms'
import PlatformAuthDialog from './PlatformAuthDialog.vue'
import type { PlatformLink, PlatformRepo } from '../types'

const emit = defineEmits<{ (e: 'changed'): void }>()

const url = ref('')
const token = ref('')
const showForm = ref(false)
const notice = ref('')
const tab = ref<'mine' | 'manual'>('mine')
const platformProviders = platformList()
const writable = computed(() => canWrite())

const platform = ref<PlatformLink | null>(null)
const repos = ref<PlatformRepo[]>([])
const reposLoading = ref(false)
const reposError = ref('')
const repoQuery = ref('')
const visibleCount = ref(12)
const connectingId = ref('')
const platformDialog = ref(false)
const dialogProvider = ref('github')

const filteredRepos = computed(() => {
  const q = repoQuery.value.trim().toLowerCase()
  if (!q) return repos.value
  return repos.value.filter((r) => `${r.fullName} ${r.description}`.toLowerCase().includes(q))
})
const visibleRepos = computed(() => filteredRepos.value.slice(0, visibleCount.value))

watch(repoQuery, () => {
  visibleCount.value = 12
})

function formatSyncTime(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { hour12: false })
}

function openPlatformDialog(providerKey: string) {
  if (!writable.value) return
  dialogProvider.value = providerKey || 'github'
  platformDialog.value = true
}

async function loadPlatform() {
  try {
    const res = await api.platformSession()
    platform.value = res.platform
    if (platform.value) await loadRepos()
  } catch {
    platform.value = null
  }
}

async function loadRepos(force = false) {
  if (!platform.value || reposLoading.value) return
  reposLoading.value = true
  reposError.value = ''
  try {
    const res = await api.platformRepos(force)
    repos.value = res.items || []
    platform.value = { provider: res.provider, providerName: res.providerName, account: res.account }
    visibleCount.value = 12
  } catch (e) {
    reposError.value = e instanceof Error ? e.message : '读取账户仓库失败'
  } finally {
    reposLoading.value = false
  }
}

async function onPlatformLinked(linked: PlatformLink) {
  platform.value = linked
  repos.value = []
  repoQuery.value = ''
  tab.value = 'mine'
  notice.value = `已绑定 ${linked.providerName} 账号 @${linked.account.login}，正在读取仓库…`
  await loadRepos(true)
  notice.value = `已绑定 ${linked.providerName} 账号，可选择仓库连接并同步。`
}

async function unbindPlatform() {
  if (!platform.value) return
  try {
    await ElMessageBox.confirm('解除绑定后需要重新授权才能读取该平台账号下的仓库；当前已连接的仓库不受影响。', '解除平台账号绑定', {
      confirmButtonText: '解除绑定', cancelButtonText: '取消', type: 'warning',
    })
  } catch {
    return
  }
  try {
    await api.disconnectPlatform()
    platform.value = null
    repos.value = []
    reposError.value = ''
    notice.value = '已解除代码托管平台账号绑定'
  } catch (e) {
    repoState.error = e instanceof Error ? e.message : '解除绑定失败'
  }
}

function startSwitch() {
  url.value = repoState.status?.htmlUrl || repoState.status?.url || ''
  token.value = ''
  repoState.error = ''
  notice.value = ''
  tab.value = 'mine'
  showForm.value = true
}

async function connectFromList(repo: PlatformRepo) {
  if (connectingId.value) return
  connectingId.value = repo.id
  repoState.error = ''
  notice.value = ''
  try {
    const status = await connectRepo({
      provider: repo.provider,
      owner: repo.owner,
      repo: repo.repo,
      fullName: repo.fullName,
      repoId: repo.repoId,
    })
    showForm.value = false
    notice.value = `已连接 ${status.fullName}，同步 ${status.imported ?? status.issueCount} 条 Issue。`
    emit('changed')
  } catch {
    // repoState.error 已设置
  } finally {
    connectingId.value = ''
  }
}

async function handleConnect() {
  const target = url.value.trim()
  if (!target) {
    repoState.error = '请输入仓库地址（支持 GitHub / GitLab / Gitee）'
    return
  }
  try {
    notice.value = ''
    const status = await connectRepo({ url: target, token: token.value })
    showForm.value = false
    token.value = ''
    notice.value = `已连接 ${status.fullName}，同步 ${status.imported ?? status.issueCount} 条 Issue。`
    emit('changed')
  } catch {
    // repoState.error 已设置
  }
}

async function handleSync() {
  try {
    notice.value = ''
    const status = await syncRepo()
    notice.value = `同步完成：当前共 ${status.issueCount} 条 Issue（本次读取 ${status.imported ?? 0} 条）。`
    emit('changed')
  } catch {
    // repoState.error 已设置
  }
}

async function handleDisconnect() {
  try {
    await ElMessageBox.confirm('断开后当前同步的 Issue、分诊结果与轨迹会清空，确定要断开该仓库吗？', '断开仓库连接', {
      confirmButtonText: '确定断开', cancelButtonText: '取消', type: 'warning',
    })
  } catch {
    return
  }
  try {
    notice.value = ''
    await disconnectRepo()
    showForm.value = true
    tab.value = 'mine'
    emit('changed')
  } catch {
    // repoState.error 已设置
  }
}

onMounted(async () => {
  await loadRepoStatus()
  if (repoState.status?.connected) {
    url.value = repoState.status.htmlUrl || repoState.status.url
  }
  await loadPlatform()
})
</script>

<style scoped>
.repo-card { padding: 20px; margin-bottom: 16px; overflow: hidden; }
.repo-card::before {
  content: ""; position: absolute; inset: 0 0 auto; height: 3px;
  background: linear-gradient(90deg, var(--green), #2a9c77 44%, var(--gold));
  opacity: .72;
}
.repo-loading { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 12.5px; padding: 6px 0; }
.repo-connected-head { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: flex-start; }
.repo-main { display: flex; gap: 12px; min-width: 0; flex: 1; }
.repo-icon {
  width: 40px; height: 40px; border-radius: 13px; flex: none;
  display: grid; place-items: center;
  background: linear-gradient(135deg, #12805d, #0b4636);
  color: #eef9f3;
  border: 1px solid rgba(230, 194, 106, 0.36);
  box-shadow: 0 8px 18px -8px rgba(11, 53, 41, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.repo-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.repo-name { font-size: 15px; font-weight: 700; color: var(--ink); text-decoration: none; display: inline-flex; align-items: center; gap: 3px; }
.repo-name:hover { color: var(--green); }
.repo-desc { font-size: 12.5px; color: var(--muted); margin-top: 4px; line-height: 1.6; }
.repo-meta { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 8px; font-size: 11.5px; color: var(--muted); }
.repo-meta b { color: var(--ink); }
.repo-tip { display: flex; align-items: flex-start; gap: 6px; margin-top: 8px; font-size: 11.5px; color: var(--amber); line-height: 1.55; }
.repo-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.repo-notice { margin-top: 12px; padding: 10px 12px; border-radius: 11px; background: linear-gradient(180deg, #eef9f4, #e7f4ee); color: #0b4f3a; font-size: 12px; border: 1px solid #c4e2d3; }
.repo-error { display: flex; align-items: flex-start; gap: 6px; margin-top: 12px; padding: 10px 12px; border-radius: 11px; background: var(--red-soft); color: #8a1b12; font-size: 12px; border: 1px solid #f0c9c4; line-height: 1.55; }
.repo-form-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; flex-wrap: wrap; }
.repo-form-title { font-size: 17px; }
.repo-form-sub { margin: 5px 0 0; font-size: 12px; color: var(--muted); line-height: 1.65; max-width: 720px; }

.repo-tabs { display: inline-flex; gap: 4px; margin-top: 14px; padding: 4px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface-2); }
.repo-tab {
  display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 9px;
  border: 1px solid transparent; background: transparent; cursor: pointer; font-family: inherit;
  font-size: 12.5px; font-weight: 600; color: var(--muted); transition: all .16s ease;
}
.repo-tab:hover { color: var(--ink); }
.repo-tab.active { background: #fffefb; color: var(--green-deep); border-color: var(--line); box-shadow: 0 3px 8px -4px rgba(23, 36, 30, 0.25); }

.platform-cta {
  display: flex; align-items: center; flex-wrap: wrap; gap: 14px;
  margin-top: 14px; padding: 16px; border-radius: 16px; border: 1px dashed var(--line-strong);
  background: linear-gradient(120deg, #f3faf6, #fffdf8 68%);
}
.platform-cta-mark {
  width: 44px; height: 44px; border-radius: 14px; flex: none; display: grid; place-items: center;
  background: linear-gradient(135deg, #12805d, #0b4b38); color: #eafff5;
  box-shadow: 8px 8px 18px -10px rgba(11, 75, 56, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.18);
}
.platform-cta-copy { flex: 1 1 280px; min-width: 0; }
.platform-cta-copy b { font-size: 13.5px; color: var(--ink); }
.platform-cta-copy p { margin: 4px 0 0; font-size: 12px; color: var(--muted); line-height: 1.65; }
.platform-cta-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.platform-pick {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 11px;
  border-radius: 10px; border: 1px solid var(--line); background: #fffefb; cursor: pointer;
  font-family: inherit; font-size: 12px; font-weight: 600; color: var(--ink);
  box-shadow: 0 1px 2px rgba(23, 36, 30, 0.04); transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease;
}
.platform-pick:hover { transform: translateY(-1px); border-color: var(--green); box-shadow: 0 10px 18px -14px rgba(23, 36, 30, 0.4); }
.platform-pick-glyph {
  width: 20px; height: 20px; border-radius: 6px; display: grid; place-items: center;
  color: #fff; font-size: 8.5px; font-weight: 800;
}

.platform-account {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  margin-top: 14px; padding: 11px 13px; border-radius: 14px;
  border: 1px solid var(--line); background: linear-gradient(180deg, #fffefb, #fbf8f1);
}
.platform-account-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.platform-avatar { width: 36px; height: 36px; border-radius: 11px; object-fit: cover; flex: none; box-shadow: 0 4px 10px -4px rgba(23, 36, 30, 0.3); background: var(--surface-2); }
.platform-avatar.fallback { display: grid; place-items: center; color: #fff; font-size: 11px; font-weight: 800; }
.platform-account-main b { display: block; font-size: 12.5px; color: var(--ink); }
.platform-login-id { font-weight: 500; color: var(--muted); font-size: 11.5px; margin-left: 3px; }
.platform-account-main span { display: block; font-size: 11px; color: var(--muted); margin-top: 2px; }
.platform-account-actions { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; }

.platform-toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 12px; }
.repo-count { font-size: 11.5px; color: var(--muted); }
.platform-loading { display: flex; align-items: center; gap: 8px; padding: 22px 6px; color: var(--muted); font-size: 12.5px; }
.platform-empty {
  display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
  margin-top: 12px; padding: 26px 16px; border-radius: 14px; border: 1px dashed var(--line-strong);
  background: var(--surface-2); color: var(--muted); font-size: 12px;
}
.platform-empty b { color: var(--ink); font-size: 12.5px; margin-top: 2px; }
.platform-repos { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; max-height: 430px; overflow: auto; padding-right: 4px; }
.platform-repo {
  display: flex; align-items: flex-start; gap: 11px; padding: 12px 13px;
  border-radius: 14px; border: 1px solid var(--line-soft);
  background: linear-gradient(180deg, #fffefb, #fbf8f1);
  transition: border-color .16s ease, box-shadow .16s ease, transform .16s ease;
}
.platform-repo:hover { border-color: rgba(200, 162, 74, 0.45); transform: translateY(-1px); box-shadow: 0 14px 26px -20px rgba(23, 36, 30, 0.35); }
.platform-repo-glyph {
  width: 32px; height: 32px; border-radius: 10px; flex: none; display: grid; place-items: center;
  color: #fff; font-size: 10px; font-weight: 800; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.platform-repo-info { min-width: 0; flex: 1; }
.platform-repo-line { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.platform-repo-line b { font-size: 13px; color: var(--ink); }
.platform-repo-info p { margin: 4px 0 0; font-size: 11.5px; color: var(--muted); line-height: 1.6; }
.platform-repo-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 6px; font-size: 10.5px; color: var(--muted); }
.platform-repo-actions { display: flex; align-items: center; gap: 7px; flex: none; }
.platform-repo-link { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; color: var(--muted); border: 1px solid transparent; text-decoration: none; }
.platform-repo-link:hover { color: var(--green); border-color: var(--line); background: #fffefb; }
.platform-more { display: flex; justify-content: center; margin-top: 10px; }

.repo-form { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 14px; margin-top: 14px; align-items: end; }
.repo-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; }
.repo-field em { font-weight: 400; font-style: normal; color: var(--muted); font-size: 11px; margin-left: 4px; }
.repo-field :deep(.el-input__wrapper) { border-radius: 11px; padding: 4px 12px; }
.repo-submit-row { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.repo-submit { border-radius: 11px; }
.repo-hint { font-size: 11.5px; color: var(--muted); }
@media (max-width: 860px) {
  .repo-form { grid-template-columns: 1fr; }
  .repo-actions { width: 100%; }
  .platform-repo { flex-wrap: wrap; }
  .platform-repo-actions { width: 100%; justify-content: flex-end; }
}
</style>
