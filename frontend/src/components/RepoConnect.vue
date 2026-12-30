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
              <span class="badge badge-green">真实 GitHub 仓库</span>
              <span class="badge" :class="repoState.status.hasToken ? 'badge-teal' : 'badge-amber'">
                {{ repoState.status.hasToken ? '已配置写回 Token' : '只读模式 · 未配置 Token' }}
              </span>
            </div>
            <div class="repo-desc">{{ repoState.status.description || '暂无仓库描述' }}</div>
            <div class="repo-meta">
              <span>已同步 Issue <b>{{ repoState.status.issueCount }}</b></span>
              <span>开放 Issue / PR <b>{{ repoState.status.openIssues }}</b></span>
              <span>Star <b>{{ repoState.status.stars }}</b></span>
              <span v-if="repoState.status.labelCount">仓库标签 <b>{{ repoState.status.labelCount }}</b></span>
              <span v-if="repoState.status.assigneeCount">可指派协作者 <b>{{ repoState.status.assigneeCount }}</b></span>
              <span v-if="repoState.status.lastSyncedAt">上次同步 <b>{{ formatSyncTime(repoState.status.lastSyncedAt) }}</b></span>
            </div>
            <div v-if="!repoState.status.hasToken" class="repo-tip">
              <el-icon :size="13"><Warning /></el-icon>
              当前仅能同步读取 Issue；要真实写回标签 / 评论 / 指派，请点击“更换仓库”填写具有 repo 权限的 GitHub Token。
            </div>
          </div>
        </div>
        <div class="repo-actions">
          <el-button type="primary" :loading="repoState.syncing" @click="handleSync">
            <el-icon><Refresh /></el-icon>{{ repoState.syncing ? '正在同步…' : '同步 GitHub Issues' }}
          </el-button>
          <el-button @click="startSwitch"><el-icon><Switch /></el-icon>更换仓库</el-button>
          <el-button link type="danger" :disabled="repoState.syncing" @click="handleDisconnect">断开连接</el-button>
        </div>
      </div>
      <div v-if="notice" class="repo-notice">{{ notice }}</div>
      <div v-if="repoState.error" class="repo-error"><el-icon><WarningFilled /></el-icon>{{ repoState.error }}</div>
    </template>

    <template v-else>
      <div class="repo-form-head">
        <div>
          <h2 class="section-title repo-form-title">接入真实 GitHub 仓库</h2>
          <p class="repo-form-sub">粘贴真实项目地址并同步 Issues，随后即可对真实 Issue 运行分诊、人工确认并在 GitHub 上执行标签 / 评论 / 负责人写回。</p>
        </div>
        <el-button v-if="repoState.status?.connected" link @click="showForm = false">取消更换</el-button>
      </div>
      <form class="repo-form" @submit.prevent="handleConnect">
        <div class="repo-field">
          <span>项目地址</span>
          <el-input
            v-model="url"
            size="large"
            placeholder="https://github.com/owner/repo 或 owner/repo"
            :prefix-icon="Link"
            :disabled="repoState.connecting"
            clearable
          />
        </div>
        <div class="repo-field">
          <span>GitHub Token <em>可选，私有仓库或真实写回时需要（需 repo 权限）</em></span>
          <el-input
            v-model="token"
            size="large"
            type="password"
            show-password
            placeholder="ghp_… 或 github_pat_…（仅保存在服务端内存，不入库）"
            :prefix-icon="Key"
            :disabled="repoState.connecting"
          />
        </div>
        <div class="repo-submit-row">
          <el-button type="primary" size="large" native-type="submit" :loading="repoState.connecting" class="repo-submit">
            <el-icon v-if="!repoState.connecting"><Refresh /></el-icon>
            {{ repoState.connecting ? '正在读取 GitHub 仓库与 Issues…' : '连接并同步 Issues' }}
          </el-button>
          <span class="repo-hint">公开仓库可仅填地址读取；写回会真实调用 GitHub API，受治理红线约束。</span>
        </div>
      </form>
      <div v-if="repoState.error" class="repo-error"><el-icon><WarningFilled /></el-icon>{{ repoState.error }}</div>
      <div v-if="notice" class="repo-notice">{{ notice }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { Connection, Key, Link, Loading, Refresh, Switch, TopRight, Warning, WarningFilled } from '@element-plus/icons-vue'
import { connectRepo, disconnectRepo, loadRepoStatus, repoState, syncRepo } from '../repo'

const emit = defineEmits<{ (e: 'changed'): void }>()

const url = ref('')
const token = ref('')
const showForm = ref(false)
const notice = ref('')

function formatSyncTime(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('zh-CN', { hour12: false })
}

function startSwitch() {
  url.value = repoState.status?.htmlUrl || repoState.status?.url || ''
  token.value = ''
  repoState.error = ''
  notice.value = ''
  showForm.value = true
}

async function handleConnect() {
  const target = url.value.trim()
  if (!target) {
    repoState.error = '请输入真实的 GitHub 仓库地址'
    return
  }
  try {
    notice.value = ''
    const status = await connectRepo(target, token.value)
    showForm.value = false
    token.value = ''
    notice.value = `已连接 ${status.fullName}，同步 ${status.imported ?? status.issueCount} 条真实 Issue。`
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
    await ElMessageBox.confirm('断开后当前同步的 Issue、分诊结果与轨迹会清空，确定要断开该仓库吗？', '断开 GitHub 仓库', {
      confirmButtonText: '确定断开', cancelButtonText: '取消', type: 'warning',
    })
  } catch {
    return
  }
  try {
    notice.value = ''
    await disconnectRepo()
    showForm.value = true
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
.repo-notice { margin-top: 10px; padding: 9px 12px; border-radius: 10px; background: var(--green-soft); color: #0b4f3a; font-size: 12px; border: 1px solid #c4e2d3; }
.repo-error { display: flex; align-items: flex-start; gap: 6px; margin-top: 10px; padding: 9px 12px; border-radius: 10px; background: var(--red-soft); color: #8a1b12; font-size: 12px; border: 1px solid #f0c9c4; line-height: 1.55; }
.repo-form-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; flex-wrap: wrap; }
.repo-form-title { font-size: 17px; }
.repo-form-sub { margin: 5px 0 0; font-size: 12px; color: var(--muted); line-height: 1.65; max-width: 720px; }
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
}
</style>
