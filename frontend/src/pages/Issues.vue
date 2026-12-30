<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Issue Workbench</div>
        <h1 class="page-title font-display">Issue 工作台</h1>
        <p class="page-sub">安全类始终置顶；每条结论都只是建议，写回由维护者人工确认。点击任意 Issue 查看分诊依据与 4 个 dak 结果。</p>
      </div>
      <div class="page-actions">
        <el-button v-if="repoState.status?.connected" type="primary" :loading="repoState.syncing" @click="syncFromGitHub">
          <el-icon><Refresh /></el-icon>{{ repoState.syncing ? '同步中…' : `同步 ${repoState.status.providerName || ''} Issues` }}
        </el-button>
        <el-button v-else type="primary" @click="$router.push('/')"><el-icon><Connection /></el-icon>接入代码托管仓库</el-button>
        <el-button @click="showNew = true"><el-icon><Plus /></el-icon>新建本地 Issue</el-button>
      </div>
    </div>

    <el-alert v-if="actionError" type="error" show-icon :closable="true" style="margin-bottom: 14px" @close="actionError = ''">
      <template #title>分诊未完成</template>{{ actionError }}
    </el-alert>

    <div class="card" style="padding: 16px; margin-bottom: 16px">
      <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center">
        <el-input v-model="q" placeholder="搜索标题、正文、编号或提交者…" clearable style="flex: 1; min-width: 220px">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <div style="display: flex; gap: 6px; flex-wrap: wrap">
          <el-button v-for="f in typeFilters" :key="f.value" size="small" :type="type === f.value ? 'primary' : 'default'" round @click="type = f.value">{{ f.label }}</el-button>
        </div>
        <el-select v-model="status" style="width: 140px">
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 12px; font-size: 12px; color: var(--muted)">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
          <span>共 {{ total }} 条</span>
          <span v-if="securityCount" class="badge badge-red">{{ securityCount }} 条安全置顶</span>
          <span v-if="hasTypeOrStatusFilter" style="display: inline-flex; align-items: center; gap: 4px">
            <el-icon :size="12"><Lock /></el-icon>安全类始终置顶，不受类型 / 状态筛选影响
          </span>
        </div>
        <el-button v-if="hasFilter" link size="small" @click="reset">清除筛选</el-button>
      </div>
    </div>

    <div v-if="loading && items.length === 0" style="padding: 60px 0; text-align: center"><el-icon class="is-loading" :size="24"><Loading /></el-icon></div>
    <el-empty v-else-if="error" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <el-empty v-else-if="items.length === 0" :description="!repoState.status?.connected ? '尚未接入代码托管平台仓库，请先到分诊总览页登录 GitHub / GitLab / Gitee 账号并选择仓库同步 Issues' : '没有匹配的 Issue，换一个关键词或清除筛选条件'" />
    <div v-else style="display: flex; flex-direction: column; gap: 10px" :aria-busy="loading">
      <div
        v-for="issue in items"
        :key="issue.id"
        class="card issue-row card-hover"
        :class="{ security: issue.triage?.type === 'security' }"
        role="button"
        tabindex="0"
        :aria-label="`查看 Issue #${issue.number} ${issue.title}`"
        @click="goDetail(issue)"
        @keydown.enter.prevent="goDetail(issue)"
        @keydown.space.prevent="goDetail(issue)"
      >
        <div style="display: flex; gap: 14px; align-items: flex-start">
          <div class="kpi-icon" :style="{ width: '44px', height: '44px', fontSize: '11px', fontWeight: 700, background: issue.triage?.type === 'security' ? 'var(--red-soft)' : 'var(--surface-2)', color: issue.triage?.type === 'security' ? 'var(--red)' : 'var(--muted)', border: '1px solid var(--line)' }">
            #{{ issue.number }}
          </div>
          <div style="min-width: 0; flex: 1">
            <div class="tag-row">
              <span v-if="issue.triage?.type === 'security'" class="badge badge-red">P0 安全置顶</span>
              <span class="issue-title">{{ issue.title }}</span>
              <span v-if="issue.triage" class="badge" :class="typeBadge(issue.triage.type)">{{ typeLabel(issue.triage.type) }}</span>
              <span v-if="issue.triage?.priority && issue.triage.priority !== '—'" class="badge" :class="priorityBadge(issue.triage.priority)">{{ issue.triage.priority.toUpperCase() }}</span>
            </div>
            <p class="issue-excerpt">{{ issue.body.replace(/\n/g, ' ') }}</p>
            <div class="meta-line">
              <span class="mono">#{{ issue.number }}</span><span>·</span><span>{{ issue.author }}</span><span>·</span><span>{{ timeAgo(issue.createdAt) }}</span>
              <template v-if="issue.triage"><span>·</span><span>置信度 {{ issue.triage.confidence }}</span></template>
              <template v-if="issue.owner"><span>·</span><b style="color: var(--green)">负责人 {{ issue.owner }}</b></template>
            </div>
            <div class="tag-row" style="margin-top: 8px">
              <span v-for="lb in (issue.labels.length ? issue.labels : issue.triage?.labels || []).slice(0, 5)" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span>
              <span v-if="issue.triage?.evidence.status === 'insufficient' && issue.triage.type !== 'security'" style="font-size: 11px; color: var(--amber)">
                缺：{{ issue.triage.evidence.missing_labels?.join('、') || '证据' }}
              </span>
            </div>
            <div v-if="issue.triage?.type === 'security' && issue.triage.security.path" style="margin-top: 10px; padding: 6px 10px; border-radius: 8px; background: rgba(253,240,238,.8); font-size: 11px; color: #8a3a33">
              升级路径：{{ issue.triage.security.path }}
            </div>
          </div>
          <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px; flex: none">
            <el-tag size="small" :type="statusTagType(issue.status)" effect="light">{{ statusLabel(issue.status) }}</el-tag>
            <div style="display: flex; align-items: center; gap: 8px">
              <el-button v-if="issue.status === 'pending'" size="small" type="primary" :loading="busyId === issue.id" @click.stop="runTriage(issue)">
                <el-icon><MagicStick /></el-icon> 运行分诊
              </el-button>
              <span v-else style="font-size: 11px; color: var(--muted)">{{ issue.triage?.owners?.[0]?.name || '待确认负责人' }}</span>
              <el-icon><ArrowRight /></el-icon>
            </div>
          </div>
        </div>
      </div>

      <div v-if="total > pageSize" class="pager-bar">
        <span class="pager-info">第 {{ page }} / {{ totalPages }} 页 · 每页 {{ pageSize }} 条</span>
        <el-pagination
          background
          layout="prev, pager, next"
          :current-page="page"
          :page-size="pageSize"
          :total="total"
          :pager-count="5"
          @current-change="onPageChange"
        />
      </div>
    </div>

    <el-dialog v-model="showNew" title="新建本地 Issue" width="560px">
      <p style="margin: 0 0 12px; font-size: 12px; color: var(--muted)">用于本地补充记录或验证分诊流程，不会写入真实代码托管仓库</p>
      <div style="display: flex; flex-direction: column; gap: 12px">
        <el-input v-model="newTitle" placeholder="标题：例如 导出报告时页面卡死" />
        <el-input v-model="newBody" type="textarea" :rows="5" placeholder="描述现象、复现步骤、环境信息…" />
        <el-input v-model="newAuthor" placeholder="提交者" />
        <el-alert v-if="formError" :title="formError" type="error" :closable="false" show-icon />
      </div>
      <template #footer>
        <el-button @click="showNew = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="createIssue">创建并进入详情</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { loadRepoStatus, repoState, syncRepo } from '../repo'
import type { Issue } from '../types'
import { labelBadgeClass, priorityBadge, statusLabel, timeAgo, TYPE_META } from '../utils'

const router = useRouter()
const items = ref<Issue[]>([])
const total = ref(0)
const totalPages = ref(1)
const securityCount = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loading = ref(true)
const error = ref('')
const actionError = ref('')
const q = ref('')
const type = ref('all')
const status = ref('all')
const busyId = ref<string | null>(null)
const showNew = ref(false)
const newTitle = ref('')
const newBody = ref('')
const newAuthor = ref('demo-user')
const creating = ref(false)
const formError = ref('')

const typeFilters = [
  { value: 'all', label: '全部' }, { value: 'security', label: '安全' }, { value: 'bug', label: '缺陷' },
  { value: 'feature', label: '需求' }, { value: 'question', label: '提问' }, { value: 'unknown', label: '待人工' },
]
const statusOptions = [
  { value: 'all', label: '全部状态' }, { value: 'pending', label: '待分诊' }, { value: 'triaged', label: '待人工确认' },
  { value: 'security_escalated', label: '安全升级 P0' }, { value: 'human_queue', label: '待人工' }, { value: 'approved', label: '已确认' },
]

const hasFilter = computed(() => q.value !== '' || type.value !== 'all' || status.value !== 'all')
const hasTypeOrStatusFilter = computed(() => type.value !== 'all' || status.value !== 'all')

function typeLabel(t: string) { return (TYPE_META as any)[t]?.label ?? t }
function typeBadge(t: string) { return (TYPE_META as any)[t]?.badge ?? 'badge-gray' }
function statusTagType(s: string) {
  if (s === 'security_escalated') return 'danger'
  if (s === 'approved') return 'success'
  if (s === 'human_queue') return 'warning'
  if (s === 'triaged') return 'primary'
  return 'info'
}

let timer: ReturnType<typeof setTimeout> | null = null
let loadVersion = 0
async function load() {
  const version = ++loadVersion
  loading.value = true
  error.value = ''
  try {
    const data = await api.issues({ q: q.value, type: type.value, status: status.value, page: page.value, pageSize: pageSize.value })
    if (version !== loadVersion) return
    items.value = data.items
    total.value = data.total
    securityCount.value = data.securityCount
    totalPages.value = data.totalPages
    page.value = data.page
  } catch (e) {
    if (version !== loadVersion) return
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    if (version === loadVersion) loading.value = false
  }
}

function reset() { q.value = ''; type.value = 'all'; status.value = 'all' }
function goDetail(issue: Issue) { router.push(`/issues/${issue.id}`) }
function onPageChange(next: number) {
  if (next === page.value) return
  page.value = next
  load()
}

async function runTriage(issue: Issue) {
  busyId.value = issue.id
  actionError.value = ''
  try {
    await api.triage(issue.id)
    router.push(`/issues/${issue.id}`)
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : '分诊失败'
  } finally {
    busyId.value = null
  }
}

async function createIssue() {
  formError.value = ''
  if (newTitle.value.trim().length < 2 || newBody.value.trim().length < 2) {
    formError.value = '请填写标题与正文（至少 2 个字）'
    return
  }
  creating.value = true
  try {
    const res = await api.createIssue({ title: newTitle.value.trim(), body: newBody.value.trim(), author: newAuthor.value.trim() || 'demo-user' })
    showNew.value = false
    newTitle.value = ''
    newBody.value = ''
    await load()
    router.push(`/issues/${res.issue.id}`)
  } catch (e) {
    formError.value = e instanceof Error ? e.message : '创建失败'
  } finally {
    creating.value = false
  }
}

async function syncFromGitHub() {
  actionError.value = ''
  try {
    await syncRepo()
    await load()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : '同步 Issues 失败'
  }
}

watch([q, type, status], () => {
  page.value = 1
  if (timer) clearTimeout(timer)
  timer = setTimeout(load, 180)
})
onMounted(async () => {
  await Promise.all([loadRepoStatus().catch(() => null), load()])
})
</script>
