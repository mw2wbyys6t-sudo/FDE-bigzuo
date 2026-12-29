<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Audit & Traces</div>
        <h1 class="page-title font-display">运行轨迹与审计</h1>
        <p class="page-sub">按 Agent 记录输入、输出、决定与命中规则；支持事后倒查是哪个边界出了问题。</p>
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

    <el-empty v-if="loading && items.length === 0" description="正在读取运行轨迹…" />
    <el-empty v-else-if="error" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <el-empty v-else-if="items.length === 0" description="还没有运行轨迹，在 Issue 详情页运行一次分诊即可生成" />
    <div v-else class="card" style="overflow: hidden">
      <el-table :data="items" style="width: 100%" @row-click="(row: TraceSummary) => $router.push(`/traces/${row.traceId}`)">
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
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import type { TraceSummary } from '../types'
import { formatDateTime, statusLabel, TYPE_META } from '../utils'

const items = ref<TraceSummary[]>([])
const loading = ref(true)
const error = ref('')
const totalEvents = computed(() => items.value.reduce((s, i) => s + i.eventCount, 0))
const avg = computed(() => items.value.length ? Math.round(items.value.reduce((s, i) => s + i.durationMs, 0) / items.value.length) : 0)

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
