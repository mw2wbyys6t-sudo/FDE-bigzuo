<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Audit & Traces</div>
        <h1 class="page-title font-display">运行轨迹与审计</h1>
        <p class="page-sub">按 Yuyi、dak 与编排阶段记录输入、输出、判定与命中规则；支持按 Issue 编号、标题或 Trace ID 反查任意一次分诊，完整还原每一步依据。</p>
      </div>
      <div class="page-actions"><el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div>
    </div>

    <div class="grid-3" style="margin-bottom: 16px">
      <div class="card kpi-card trace-kpi">
        <div class="trace-kpi-head">
          <div>
            <div class="kpi-label">累计分诊轨迹</div>
            <div class="kpi-value">{{ items.length }}</div>
          </div>
          <div class="kpi-icon" style="background: var(--green-soft); color: var(--green); border: 1px solid #c4e2d3"><el-icon :size="17"><Share /></el-icon></div>
        </div>
        <div class="kpi-hint">每次分诊都会生成完整编排轨迹</div>
      </div>
      <div class="card kpi-card trace-kpi">
        <div class="trace-kpi-head">
          <div>
            <div class="kpi-label">审计事件总数</div>
            <div class="kpi-value">{{ totalEvents }}</div>
          </div>
          <div class="kpi-icon" style="background: var(--blue-soft); color: var(--blue); border: 1px solid #c9dafb"><el-icon :size="17"><DataLine /></el-icon></div>
        </div>
        <div class="kpi-hint">覆盖输入、输出、决定与治理审计</div>
      </div>
      <div class="card kpi-card trace-kpi">
        <div class="trace-kpi-head">
          <div>
            <div class="kpi-label">平均单次分诊耗时</div>
            <div class="kpi-value">{{ avg }} <span class="trace-unit">ms</span></div>
          </div>
          <div class="kpi-icon" style="background: var(--violet-soft); color: var(--violet); border: 1px solid #dacdf6"><el-icon :size="17"><Timer /></el-icon></div>
        </div>
        <div class="kpi-hint">从输入预检到汇总裁决的关键路径耗时</div>
      </div>
    </div>

    <div class="card filter-bar-card">
      <div class="filter-row">
        <el-input v-model="keyword" size="large" placeholder="按 Issue 编号、标题或 Trace ID 反查…" clearable style="flex: 1; min-width: 260px" aria-label="按 Issue 编号、标题或 Trace ID 反查">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="type" size="large" style="width: 148px" aria-label="按类型筛选">
          <el-option label="全部类型" value="all" />
          <el-option v-for="(meta, key) in TYPE_META" :key="key" :label="meta.label" :value="key" />
        </el-select>
        <el-select v-model="status" size="large" style="width: 164px" aria-label="按 Issue 状态筛选">
          <el-option label="全部 Issue 状态" value="all" />
          <el-option v-for="(meta, key) in STATUS_META" :key="key" :label="meta.label" :value="key" />
        </el-select>
        <el-button v-if="hasFilter" link size="small" @click="reset">清除筛选</el-button>
      </div>
      <div class="filter-foot">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
          <span>共 <b>{{ items.length }}</b> 条轨迹</span>
          <span v-if="hasFilter" class="badge badge-teal">当前筛选命中 {{ filtered.length }} 条</span>
        </div>
        <span style="display: inline-flex; align-items: center; gap: 4px"><el-icon :size="12"><Lock /></el-icon>轨迹与审计只读留痕，不会被人工确认改写</span>
      </div>
    </div>

    <div v-if="loading && items.length === 0" class="skeleton-list" aria-busy="true">
      <div v-for="n in 4" :key="n" class="card skeleton-row">
        <div class="sk sk-tile" />
        <div class="sk-lines">
          <div class="sk sk-line w32" />
          <div class="sk sk-line w64" />
          <div class="sk sk-line w48" />
        </div>
      </div>
    </div>
    <EmptyState v-else-if="error" variant="traces" title="运行轨迹加载失败" :description="error">
      <el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>重试</el-button>
    </EmptyState>
    <EmptyState
      v-else-if="items.length === 0"
      variant="traces"
      title="还没有运行轨迹"
      description="在 Issue 详情页运行一次分诊，Yuyi 与 dak 的每一步输入、输出、判定与治理红线都会记录在这里，方便事后倒查。"
      :steps="['进入 Issue 工作台', '打开一条 Issue 并运行分诊', '回到这里按 Trace ID 反查']"
    >
      <el-button type="primary" @click="$router.push('/issues')"><el-icon><Tickets /></el-icon>前往 Issue 工作台</el-button>
      <el-button @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
    </EmptyState>
    <EmptyState
      v-else-if="filtered.length === 0"
      variant="traces"
      title="没有匹配的轨迹"
      description="换一个关键词或调整类型 / Issue 状态筛选；也可以直接粘贴 Trace ID 精确反查。"
    >
      <el-button type="primary" @click="reset">清除筛选条件</el-button>
    </EmptyState>
    <div v-else class="card trace-table-card">
      <div class="trace-table-head">
        <div>
          <h2 class="section-title" style="font-size: 17px">分诊轨迹列表</h2>
          <p class="section-sub">点击任意行查看完整时间线、每一步输出与审计记录</p>
        </div>
        <span class="badge badge-gray">{{ filtered.length }} 条</span>
      </div>
      <el-table
        class="trace-table"
        :data="filtered"
        style="width: 100%"
        @row-click="(row: TraceSummary) => $router.push(`/traces/${row.traceId}`)"
      >
        <el-table-column label="Trace ID" min-width="150">
          <template #default="{ row }"><span class="trace-id-chip mono">{{ row.traceId }}</span></template>
        </el-table-column>
        <el-table-column label="Issue" min-width="260">
          <template #default="{ row }">
            <div class="trace-issue-cell">
              <span class="trace-issue-num mono">#{{ row.issueNumber }}</span>
              <span class="trace-issue-title">{{ row.issueTitle }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="118">
          <template #default="{ row }"><span class="badge" :class="(TYPE_META as any)[row.type]?.badge || 'badge-gray'">{{ (TYPE_META as any)[row.type]?.label || row.type }}</span></template>
        </el-table-column>
        <el-table-column label="Issue 状态" width="122">
          <template #default="{ row }"><el-tag size="small" :type="statusTagType(row.issueStatus)">{{ statusLabel(row.issueStatus) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="事件" width="68" align="center">
          <template #default="{ row }"><span class="trace-num">{{ row.eventCount }}</span></template>
        </el-table-column>
        <el-table-column label="参与智能体" width="96" align="center">
          <template #default="{ row }"><span class="trace-num">{{ row.agentCount }}</span></template>
        </el-table-column>
        <el-table-column label="耗时" width="92">
          <template #default="{ row }"><span class="trace-duration mono">{{ row.durationMs }} ms</span></template>
        </el-table-column>
        <el-table-column label="开始时间" width="132">
          <template #default="{ row }"><span class="trace-time">{{ formatDateTime(row.startedAt) }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="86" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" :aria-label="`查看轨迹 ${row.traceId}`" @click.stop="$router.push(`/traces/${row.traceId}`)">查看 →</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import EmptyState from '../components/EmptyState.vue'
import type { TraceSummary } from '../types'
import { formatDateTime, statusLabel, STATUS_META, TYPE_META } from '../utils'

const route = useRoute()
const items = ref<TraceSummary[]>([])
const loading = ref(true)
const error = ref('')
const keyword = ref(String(route.query.q || route.query.issue || '').trim())
const type = ref('all')
const status = ref('all')

const totalEvents = computed(() => items.value.reduce((s, i) => s + i.eventCount, 0))
const avg = computed(() => items.value.length ? Math.round(items.value.reduce((s, i) => s + i.durationMs, 0) / items.value.length) : 0)
const hasFilter = computed(() => keyword.value.trim() !== '' || type.value !== 'all' || status.value !== 'all')

// 按 Issue 反查：Issue 编号（可带 #）、标题、Trace ID 均可匹配；类型与 Issue 状态可叠加筛选。
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase().replace(/^#/, '')
  return items.value.filter((row) => {
    if (kw) {
      const hay = `${row.traceId} ${row.issueNumber} #${row.issueNumber} ${row.issueTitle}`.toLowerCase()
      if (!hay.includes(kw)) return false
    }
    if (type.value !== 'all' && row.type !== type.value) return false
    if (status.value !== 'all' && row.issueStatus !== status.value) return false
    return true
  })
})

function reset() {
  keyword.value = ''
  type.value = 'all'
  status.value = 'all'
}

function statusTagType(s: string) { return s === 'security_escalated' ? 'danger' : s === 'approved' ? 'success' : s === 'human_queue' ? 'warning' : 'primary' }

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await api.traces()
    items.value = data.items
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<style scoped>
.trace-kpi { padding: 20px 20px 18px; }
.trace-kpi-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.trace-unit { font-size: 15px; font-weight: 600; color: var(--muted); letter-spacing: 0; }
.trace-table-card { overflow: hidden; }
.trace-table-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 18px 18px 12px; }
.trace-table :deep(.el-table) {
  --el-table-border-color: var(--line-soft);
  --el-table-header-bg-color: transparent;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: #fffefb;
  background: transparent;
  font-size: 12.5px;
}
.trace-table :deep(.el-table th.el-table__cell) {
  background: linear-gradient(180deg, #faf7ef, #f6f2e8);
  color: #6b776f; font-size: 11px; font-weight: 600; letter-spacing: .05em;
  border-bottom-color: var(--line);
}
.trace-table :deep(.el-table td.el-table__cell) { border-bottom-color: var(--line-soft); padding: 12px 0; }
.trace-table :deep(.el-table__row) { cursor: pointer; transition: background-color .14s ease; }
.trace-table :deep(.el-table__row:hover > td.el-table__cell) { background: #fbf8f1 !important; }
.trace-table :deep(.el-table__inner-wrapper::before) { display: none; }
.trace-id-chip {
  display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 8px;
  background: var(--green-soft); color: var(--green-deep); font-size: 11px; font-weight: 600;
  border: 1px solid #c4e2d3;
}
.trace-issue-cell { display: flex; align-items: center; gap: 7px; min-width: 0; }
.trace-issue-num {
  flex: none; padding: 1px 6px; border-radius: 6px; font-size: 10.5px;
  color: var(--muted); background: var(--surface-2); border: 1px solid var(--line-soft);
}
.trace-issue-title { font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-num { font-family: "Songti SC", "Noto Serif SC", Georgia, serif; font-size: 15px; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; }
.trace-duration { font-size: 11.5px; color: var(--ink); font-weight: 600; }
.trace-time { font-size: 11.5px; color: var(--muted); }
@media (max-width: 900px) {
  .trace-table-head { flex-direction: column; align-items: flex-start; }
}
</style>
