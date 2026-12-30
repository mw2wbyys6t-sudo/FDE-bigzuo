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

    <div class="card filter-bar-card">
      <div class="filter-row">
        <el-input v-model="q" size="large" placeholder="搜索标题、正文、编号或提交者…" clearable style="flex: 1; min-width: 240px" aria-label="搜索 Issue">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <div class="filter-chips" role="group" aria-label="按类型筛选">
          <button v-for="f in typeFilters" :key="f.value" type="button" class="filter-chip" :class="{ active: type === f.value }" @click="type = f.value">{{ f.label }}</button>
        </div>
        <el-select v-model="status" size="large" style="width: 146px" aria-label="按状态筛选">
          <el-option v-for="s in statusOptions" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
      </div>
      <div class="filter-foot">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
          <span>共 <b>{{ total }}</b> 条</span>
          <span v-if="securityCount" class="badge badge-red">{{ securityCount }} 条安全置顶</span>
          <span v-if="hasTypeOrStatusFilter" style="display: inline-flex; align-items: center; gap: 4px">
            <el-icon :size="12"><Lock /></el-icon>安全类始终置顶，不受类型 / 状态筛选影响
          </span>
        </div>
        <el-button v-if="hasFilter" link size="small" @click="reset">清除筛选</el-button>
      </div>
    </div>

    <div v-if="loading && items.length === 0" class="skeleton-list" aria-busy="true">
      <div v-for="n in 3" :key="n" class="card skeleton-row">
        <div class="sk sk-tile" />
        <div class="sk-lines">
          <div class="sk sk-line w48" />
          <div class="sk sk-line w82" />
          <div class="sk sk-line w64" />
          <div class="sk sk-line w32" />
        </div>
      </div>
    </div>
    <EmptyState v-else-if="error" variant="issues" title="Issue 加载失败" :description="error">
      <el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>重试</el-button>
    </EmptyState>
    <EmptyState
      v-else-if="items.length === 0"
      variant="issues"
      :title="emptyCopy.title"
      :description="emptyCopy.description"
      :steps="emptyCopy.steps"
    >
      <template v-if="!repoState.status?.connected">
        <el-button type="primary" @click="$router.push('/')"><el-icon><Connection /></el-icon>去接入代码托管仓库</el-button>
        <el-button @click="showNew = true"><el-icon><Plus /></el-icon>新建本地 Issue</el-button>
      </template>
      <template v-else-if="hasFilter">
        <el-button type="primary" @click="reset">清除筛选条件</el-button>
        <el-button @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
      </template>
      <template v-else>
        <el-button @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
        <el-button type="primary" @click="showNew = true"><el-icon><Plus /></el-icon>新建本地 Issue</el-button>
      </template>
    </EmptyState>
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
import EmptyState from '../components/EmptyState.vue'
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
const emptyCopy = computed(() => {
  if (repoState.status?.connected) {
    if (hasFilter.value) {
      return {
        title: '没有找到匹配的 Issue',
        description: '换一个关键词或调整类型 / 状态筛选；安全类 Issue 始终置顶，不受筛选影响。',
        steps: undefined as string[] | undefined,
      }
    }
    return {
      title: '这个仓库暂时没有待处理的 Issue',
      description: '仓库已连接并同步完成，当前没有开放中的 Issue。有新动态时可刷新同步，或先新建一条本地 Issue 体验分诊。',
      steps: undefined as string[] | undefined,
    }
  }
  return {
    title: '还没有可处理的 Issue',
    description: '登录 GitHub / GitLab / Gitee 账号并选择一个仓库，IssuePilot 会把真实 Issues 同步进工作台，交给 Yuyi 与 dak 协作分诊。',
    steps: ['登录代码托管平台账号', '选择仓库并同步 Issues', '运行 Yuyi × dak 分诊'],
  }
})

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
