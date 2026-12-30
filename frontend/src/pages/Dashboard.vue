<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Overview · GitHub Repo · Orchestrator</div>
        <h1 class="page-title font-display">分诊总览</h1>
        <p class="page-sub">接入真实 GitHub 仓库，同步真实 Issue；主 Agent 与 4 个子 Agent 按编排流程给出建议，所有结论都等待人工确认。</p>
      </div>
      <div class="page-actions">
        <el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
        <el-button type="primary" @click="$router.push('/issues')">进入 Issue 工作台 <el-icon><Right /></el-icon></el-button>
      </div>
    </div>

    <RepoConnect @changed="onRepoChanged" />

    <el-alert v-if="stats?.llm?.mode === 'api' && !stats.llm.configured" type="info" :closable="false" show-icon style="margin-bottom: 16px">
      <template #title>远端模型参数未配置（当前仍为本地 Skill）</template>
      <div style="font-size: 12px; line-height: 1.7">
        当前 tty 阶段运行路径为本地确定性 Skill，<b>无需 API Key 即可分诊</b>。远端模型参数留待最终 LLM 接入后使用：本地 <code>.env</code> 可设置 <code>LLM_BASE_URL</code>、<code>LLM_API_KEY</code>、<code>LLM_MODEL</code>。
      </div>
    </el-alert>
    <el-alert v-if="stats?.llm?.mode === 'mock'" type="info" :closable="false" show-icon style="margin-bottom: 16px"
      title="当前为本地 Skill 模式（确定性 Skill / 规则，无需 API Key）；最终 LLM 由负责人接入后切换为远端模型。" />
    <el-alert v-if="(stats?.counts.security || 0) > 0" type="error" :closable="false" show-icon style="margin-bottom: 16px">
      <template #title>有 {{ stats!.counts.security }} 个安全 Issue 已优先升级至 P0</template>
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap">
        <span style="font-size: 12px">安全类不生成公开回复草稿，不自动关闭；请安全负责人通过私有通道处置。</span>
        <el-button link type="danger" @click="$router.push('/security')">查看安全中心 →</el-button>
      </div>
    </el-alert>

    <el-empty v-if="error && !stats" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <div v-else-if="!stats" style="padding: 60px 0; text-align: center"><el-icon class="is-loading" :size="24"><Loading /></el-icon></div>
    <template v-else>
      <div class="kpi-grid" style="margin-bottom: 16px">
        <div v-for="m in metrics" :key="m.label" class="card kpi-card">
          <div style="display: flex; justify-content: space-between; gap: 12px">
            <div>
              <div class="kpi-label">{{ m.label }}</div>
              <div class="kpi-value">{{ m.value }}</div>
            </div>
            <div class="kpi-icon" :style="{ background: m.bg, color: m.color, border: `1px solid ${m.border}` }">
              <el-icon :size="17"><component :is="m.icon" /></el-icon>
            </div>
          </div>
          <div class="kpi-hint">{{ m.hint }}</div>
        </div>
      </div>

      <div class="card" style="padding: 18px; margin-bottom: 16px">
        <div class="section-head">
          <div>
            <h2 class="section-title">主 Agent × 子 Agent 编排流程</h2>
            <p class="section-sub">主 Agent 委托规划 → 编排调度器按路由 DAG 调度子 Agent → 主 Agent 汇总裁决；每个子 Agent 只调用 1 个确定性 Skill</p>
          </div>
          <span class="badge badge-teal">Orchestrator v1 · DAG 并行</span>
        </div>
        <OrchestrationFlow :stages="ORCHESTRATION_OVERVIEW_STAGES" />
        <div class="tag-row" style="margin-top: 12px; gap: 8px; align-items: stretch">
          <div v-for="r in ORCHESTRATION_ROUTE_NOTES" :key="r.route" class="card-soft" style="padding: 8px 10px; font-size: 11px; flex: 1 1 210px">
            <b class="mono">{{ r.route }}</b><span class="badge badge-gray" style="margin-left: 6px">{{ r.label }}</span>
            <div style="color: var(--muted); margin-top: 3px; line-height: 1.55">{{ r.desc }}</div>
          </div>
        </div>
        <div style="margin-top: 10px; font-size: 11.5px; color: var(--muted); line-height: 1.65">
          编排元数据（阶段、并行分组、已执行 / 跳过 Agent、串行 / 关键路径耗时）在分诊详情与运行轨迹详情中逐条展示；治理红线不变：不自动关闭 Issue、不替维护者承诺、写回必须人工确认、安全类不生成公开回复草稿。
        </div>
      </div>

      <div class="grid-3" style="margin-bottom: 16px">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title">Issue 类型分布</h2><p class="section-sub">已分诊 {{ totalTyped }} 条</p></div>
          </div>
          <div ref="pieRef" class="chart-box"></div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin-top: 8px">
            <div v-for="d in stats.typeDistribution" :key="d.type" style="display: flex; justify-content: space-between; font-size: 12px">
              <span style="display: flex; gap: 6px; align-items: center"><i :style="{ width: '8px', height: '8px', borderRadius: '50%', background: d.color, display: 'inline-block' }" />{{ shortNames[d.type] || d.name }}</span>
              <b>{{ d.value }}</b>
            </div>
          </div>
        </div>
        <div class="card" style="padding: 18px; grid-column: span 2">
          <div class="section-head">
            <div><h2 class="section-title">近 7 天进件趋势</h2><p class="section-sub">累计进件与安全类数量；安全问题优先插队处理</p></div>
            <div style="font-size: 11.5px; color: var(--muted); display: flex; gap: 12px">
              <span><i style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #0f6b4f" /> 全部进件</span>
              <span><i style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: #b42318" /> 安全类</span>
            </div>
          </div>
          <div ref="lineRef" class="chart-box"></div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 16px">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title">需要优先关注</h2><p class="section-sub">安全队列与待人工 Issue</p></div>
            <el-button link type="primary" @click="$router.push('/issues')">查看全部</el-button>
          </div>
          <div v-if="priorityItems.length === 0" class="card-soft" style="padding: 26px; text-align: center; color: var(--muted); font-size: 12.5px">
            当前没有需要优先处理的安全 Issue 或待人工 Issue。
          </div>
          <div v-else style="display: flex; flex-direction: column; gap: 8px">
            <div
              v-for="issue in priorityItems"
              :key="issue.id"
              class="card-soft clickable"
              role="button"
              tabindex="0"
              :aria-label="`查看 Issue #${issue.number} ${issue.title}`"
              style="padding: 11px 12px; display: flex; gap: 10px; align-items: center"
              @click="$router.push(`/issues/${issue.id}`)"
              @keydown.enter.prevent="$router.push(`/issues/${issue.id}`)"
              @keydown.space.prevent="$router.push(`/issues/${issue.id}`)"
            >
              <div class="kpi-icon" :style="{ width: '32px', height: '32px', background: issue.triage?.type === 'security' ? 'var(--red-soft)' : 'var(--violet-soft)', color: issue.triage?.type === 'security' ? 'var(--red)' : 'var(--violet)', fontSize: '11px', fontWeight: 700 }">
                #{{ String(issue.number).slice(-2) }}
              </div>
              <div style="min-width: 0; flex: 1">
                <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap">
                  <b style="font-size: 13px">{{ issue.title }}</b>
                  <span v-if="issue.triage?.type === 'security'" class="badge badge-red">p0</span>
                </div>
                <div style="font-size: 11.5px; color: var(--muted); margin-top: 3px">#{{ issue.number }} · {{ issue.author }} · {{ timeAgo(issue.createdAt) }}</div>
              </div>
              <el-tag size="small" :type="issue.status === 'security_escalated' ? 'danger' : 'primary'" effect="light">{{ statusLabel(issue.status) }}</el-tag>
            </div>
          </div>
        </div>

        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div>
              <h2 class="section-title">Agent 健康状态</h2>
              <p class="section-sub">{{ stats.llm?.mode === 'mock' ? '本地 Skill 模式' : stats.llm?.configured ? '远端模型已配置（待接入）' : '本地 Skill 模式（API 尚未配置）' }}</p>
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 4px">
            <div v-for="a in stats.agentHealth" :key="a.key" style="display: flex; gap: 8px; align-items: center; padding: 8px 4px">
              <span style="width: 8px; height: 8px; border-radius: 50%; background: #10b981; flex: none" />
              <div style="min-width: 0; flex: 1">
                <div style="font-size: 12.5px; font-weight: 500">{{ a.name }}</div>
                <div style="font-size: 11px; color: var(--muted)">{{ a.runs > 0 ? `${a.runs} 次运行 · 平均 ${a.avgMs} ms` : '尚未运行' }}</div>
              </div>
              <span class="badge" :class="ownerBadge(a.owner)">{{ a.owner }}</span>
            </div>
          </div>
          <div v-if="stats.agentHealth.some(a => a.avgMs > 0)" style="margin-top: 10px; border: 1px solid var(--line-soft); border-radius: 12px; background: var(--surface-2); padding: 8px">
            <div style="display: flex; justify-content: space-between; font-size: 10.5px; color: var(--muted); padding: 0 4px 2px">
              <span>各 Agent 平均耗时（ms）</span><span>当前为本地 Skill 耗时；最终 LLM 接入后计入模型耗时</span>
            </div>
            <div ref="barRef" class="chart-box small"></div>
          </div>
          <div class="card-soft" style="margin-top: 12px; padding: 11px 12px; font-size: 11.5px; color: var(--muted); line-height: 1.65">
            <b style="color: var(--ink)">治理红线：</b>只出分诊建议；写回需人工确认；不自动关闭 Issue；不替维护者承诺。
          </div>
        </div>
      </div>

      <div class="card" style="padding: 18px">
        <div class="section-head">
          <div><h2 class="section-title">最近活动</h2><p class="section-sub">按 Agent 记录，可倒查分诊依据</p></div>
          <el-button link type="primary" @click="$router.push('/traces')">全部运行轨迹 →</el-button>
        </div>
        <div v-if="stats.recentActivity.length === 0" class="card-soft" style="padding: 24px; text-align: center; color: var(--muted); font-size: 12.5px">
          还没有运行轨迹。运行一次分诊后，这里会按 Agent 记录分诊依据与活动。
        </div>
        <div v-else style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px">
          <div
            v-for="item in stats.recentActivity.slice(0, 8)"
            :key="item.id"
            class="clickable"
            role="button"
            tabindex="0"
            :aria-label="`查看 #${item.issueNumber} 的运行轨迹`"
            style="display: flex; gap: 10px; align-items: center; padding: 9px 8px; border-radius: 10px"
            @click="$router.push(`/traces/${item.traceId}`)"
            @keydown.enter.prevent="$router.push(`/traces/${item.traceId}`)"
            @keydown.space.prevent="$router.push(`/traces/${item.traceId}`)"
          >
            <div class="kpi-icon" style="width: 28px; height: 28px; background: var(--surface-2); color: var(--muted); font-size: 10px">#{{ String(item.issueNumber).slice(-2) }}</div>
            <div style="min-width: 0; flex: 1">
              <div style="font-size: 12.5px; truncate">#{{ item.issueNumber }} · {{ item.agentTitle }}</div>
              <div style="font-size: 11px; color: var(--muted); display: flex; gap: 6px; align-items: center; margin-top: 2px">
                <span class="badge" :class="ownerBadge(item.owner)">{{ item.owner }}</span>{{ formatDateTime(item.timestamp) }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts'
import { api } from '../api'
import OrchestrationFlow from '../components/OrchestrationFlow.vue'
import RepoConnect from '../components/RepoConnect.vue'
import { ORCHESTRATION_OVERVIEW_STAGES, ORCHESTRATION_ROUTE_NOTES } from '../orchestration'
import type { StatsResponse } from '../types'
import { formatDateTime, statusLabel, timeAgo } from '../utils'

const stats = ref<StatsResponse | null>(null)
const loading = ref(true)
const error = ref('')
const pieRef = ref<HTMLDivElement>()
const lineRef = ref<HTMLDivElement>()
const barRef = ref<HTMLDivElement>()
let pieChart: echarts.ECharts | null = null
let lineChart: echarts.ECharts | null = null
let barChart: echarts.ECharts | null = null

const shortNames: Record<string, string> = { bug: '缺陷 bug', feature: '需求 feature', question: '提问 question', security: '安全 security', unknown: '待人工 unknown' }

const totalTyped = computed(() => stats.value?.typeDistribution.reduce((s, d) => s + d.value, 0) ?? 0)
const priorityItems = computed(() => {
  if (!stats.value) return []
  return [...stats.value.securityQueue, ...stats.value.humanQueue].slice(0, 5)
})
const metrics = computed(() => {
  if (!stats.value) return []
  const c = stats.value.counts
  return [
    { label: '待人工确认', value: c.awaitingReview, hint: `其中安全升级 ${c.security} 条`, icon: 'User', bg: 'var(--blue-soft)', color: 'var(--blue)', border: '#c9dafb' },
    { label: '安全插队 P0', value: c.security, hint: '已标记安全升级路径', icon: 'WarningFilled', bg: 'var(--red-soft)', color: 'var(--red)', border: '#f0c9c4' },
    { label: '待分诊 / 待人工', value: c.pending + c.humanQueue, hint: `待分诊 ${c.pending} · 待人工 ${c.humanQueue}`, icon: 'Tickets', bg: 'var(--amber-soft)', color: 'var(--amber)', border: '#ecd9a3' },
    { label: '平均分诊耗时', value: `${stats.value.avgTriageMs} ms`, hint: `已确认 ${c.approved} 条 · 累计 ${c.total} 条`, icon: 'Timer', bg: 'var(--green-soft)', color: 'var(--green)', border: '#c4e2d3' },
  ]
})

function ownerBadge(owner: string) {
  return { P1: 'badge-green', P2: 'badge-blue', P3: 'badge-violet', P4: 'badge-teal', P5: 'badge-orange' }[owner] || 'badge-gray'
}

function renderCharts() {
  if (!stats.value) return
  const s = stats.value
  if (pieRef.value) {
    pieChart = pieChart || echarts.init(pieRef.value)
    const data = s.typeDistribution.filter((d) => d.value > 0).map((d) => ({ name: shortNames[d.type] || d.name, value: d.value, itemStyle: { color: d.color } }))
    pieChart.setOption({
      tooltip: { trigger: 'item' },
      series: [{ type: 'pie', radius: ['54%', '78%'], center: ['50%', '50%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 4, borderColor: '#fffdf8', borderWidth: 2 }, label: { show: false }, data }],
      graphic: [{ type: 'text', left: 'center', top: '42%', style: { text: String(totalTyped.value), fontSize: 26, fontWeight: 700, fill: '#17241e', fontFamily: 'Georgia' } }, { type: 'text', left: 'center', top: '58%', style: { text: '已分诊', fontSize: 11, fill: '#68746c' } }],
    })
  }
  if (lineRef.value) {
    lineChart = lineChart || echarts.init(lineRef.value)
    lineChart.setOption({
      grid: { left: 36, right: 16, top: 24, bottom: 26 },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: s.trend.map((t) => t.date), axisLine: { lineStyle: { color: '#d9d3c4' } }, axisLabel: { color: '#7b877f', fontSize: 11 } },
      yAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { color: '#ece7db', type: 'dashed' } }, axisLabel: { color: '#7b877f', fontSize: 11 } },
      series: [
        { name: '全部进件', type: 'line', smooth: true, data: s.trend.map((t) => t.issues), lineStyle: { color: '#0f6b4f', width: 2 }, itemStyle: { color: '#0f6b4f' }, areaStyle: { color: 'rgba(15,107,79,.14)' }, symbolSize: 5 },
        { name: '安全类', type: 'line', smooth: true, data: s.trend.map((t) => t.security), lineStyle: { color: '#b42318', width: 2 }, itemStyle: { color: '#b42318' }, areaStyle: { color: 'rgba(180,35,24,.12)' }, symbolSize: 5 },
      ],
    })
  }
  if (barRef.value) {
    barChart = barChart || echarts.init(barRef.value)
    const data = [...s.agentHealth].reverse()
    barChart.setOption({
      grid: { left: 82, right: 22, top: 6, bottom: 20 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: '#ece7db', type: 'dashed' } }, axisLabel: { color: '#7b877f', fontSize: 10 } },
      yAxis: { type: 'category', data: data.map((a) => a.name.replace(/^.*·\s*/, '')), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: '#5f6c64', fontSize: 10 } },
      series: [{ type: 'bar', data: data.map((a) => a.avgMs), barWidth: 12, itemStyle: { color: '#0f6b4f', borderRadius: [0, 4, 4, 0] } }],
    })
  }
}

function resizeCharts() {
  pieChart?.resize()
  lineChart?.resize()
  barChart?.resize()
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    stats.value = await api.stats()
    await nextTick()
    renderCharts()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}

async function onRepoChanged() {
  await load()
}

onMounted(() => {
  load()
  window.addEventListener('resize', resizeCharts)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeCharts)
  pieChart?.dispose()
  lineChart?.dispose()
  barChart?.dispose()
})
</script>
