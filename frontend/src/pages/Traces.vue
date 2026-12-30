<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Audit & Traces</div>
        <h1 class="page-title font-display">运行轨迹与审计</h1>
        <p class="page-sub">按 Agent 记录输入、输出、决定与命中规则；支持事后倒查是哪个边界出了问题，也支持按 Issue 编号 / 标题 / Trace ID 反查。</p>
      </div>
      <div class="page-actions"><el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div>
    </div>

    <div class="grid-3" style="margin-bottom: 16px">
      <div class="card" style="padding: 16px; display: flex; gap: 12px; align-items: center">
        <div class="kpi-icon" style="background: var(--green-soft); color: var(--green)"><el-icon><Share /></el-icon></div>
        <div><div class="kpi-value" style="font-size: 24px">{{ items.length }}</div><div class="kpi-label">累计分诊轨迹</div></div>
      </div>
      <div class="card" style="padding: 16px; display: flex; gap: 12px; align-items: center">
        <div class="kpi-icon" style="background: var(--blue-soft); color: var(--blue)"><el-icon><DataLine /></el-icon></div>
        <div><div class="kpi-value" style="font-size: 24px">{{ totalEvents }}</div><div class="kpi-label">审计事件总数</div></div>
      </div>
      <div class="card" style="padding: 16px; display: flex; gap: 12px; align-items: center">
        <div class="kpi-icon" style="background: var(--violet-soft); color: var(--violet)"><el-icon><Timer /></el-icon></div>
        <div><div class="kpi-value" style="font-size: 24px">{{ avg }} ms</div><div class="kpi-label">平均单次分诊耗时</div></div>
      </div>
    </div>

    <div class="card" style="padding: 16px; margin-bottom: 16px">
      <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center">
        <el-input v-model="keyword" placeholder="按 Issue 编号、标题或 Trace ID 反查…" clearable style="flex: 1; min-width: 240px" aria-label="按 Issue 编号、标题或 Trace ID 反查">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-select v-model="type" style="width: 150px" aria-label="按类型筛选">
          <el-option label="全部类型" value="all" />
          <el-option v-for="(meta, key) in TYPE_META" :key="key" :label="meta.label" :value="key" />
        </el-select>
        <el-select v-model="status" style="width: 160px" aria-label="按 Issue 状态筛选">
          <el-option label="全部 Issue 状态" value="all" />
          <el-option v-for="(meta, key) in STATUS_META" :key="key" :label="meta.label" :value="key" />
        </el-select>
        <el-button v-if="hasFilter" link size="small" @click="reset">清除筛选</el-button>
      </div>
      <div style="margin-top: 10px; font-size: 12px; color: var(--muted)">
        共 {{ items.length }} 条轨迹<span v-if="hasFilter">，当前筛选命中 <b style="color: var(--ink)">{{ filtered.length }}</b> 条</span>
      </div>
    </div>

    <el-empty v-if="loading && items.length === 0" description="正在读取运行轨迹…" />
    <el-empty v-else-if="error" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <el-empty v-else-if="items.length === 0" description="还没有运行轨迹，在 Issue 详情页运行一次分诊即可生成" />
    <div v-else class="card" style="overflow: hidden">
      <el-table
        :data="filtered"
        style="width: 100%"
        :empty-text="hasFilter ? '没有匹配的轨迹，换一个关键词或清除筛选条件' : '暂无数据'"
        @row-click="(row: TraceSummary) => $router.push(`/traces/${row.traceId}`)"
      >
        <el-table-column label="Trace ID" min-width="140">
          <template #default="{ row }"><span class="mono" style="color: var(--green); font-size: 12px">{{ row.traceId }}</span></template>
        </el-table-column>
        <el-table-column label="Issue" min-width="240">
          <template #default="{ row }"><span class="mono" style="color: var(--muted); font-size: 11.5px">#{{ row.issueNumber }}</span> {{ row.issueTitle }}</template>
        </el-table-column>
        <el-table-column label="类型" width="120">
          <template #default="{ row }"><span class="badge" :class="(TYPE_META as any)[row.type]?.badge || 'badge-gray'">{{ (TYPE_META as any)[row.type]?.label || row.type }}</span></template>
        </el-table-column>
        <el-table-column label="Issue 状态" width="120">
          <template #default="{ row }"><el-tag size="small" :type="statusTagType(row.issueStatus)">{{ statusLabel(row.issueStatus) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="事件" width="70"><template #default="{ row }">{{ row.eventCount }}</template></el-table-column>
        <el-table-column label="参与 Agent" width="100"><template #default="{ row }">{{ row.agentCount }}</template></el-table-column>
        <el-table-column label="耗时" width="90"><template #default="{ row }"><span class="mono" style="font-size: 12px">{{ row.durationMs }} ms</span></template></el-table-column>
        <el-table-column label="时间" width="130"><template #default="{ row }">{{ formatDateTime(row.startedAt) }}</template></el-table-column>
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
