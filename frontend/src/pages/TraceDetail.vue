<template>
  <div>
    <div style="margin-bottom: 16px"><el-button link @click="$router.push('/traces')"><el-icon><ArrowLeft /></el-icon>返回运行轨迹</el-button></div>
    <el-empty v-if="loading" description="正在读取审计轨迹…" />
    <el-empty v-else-if="error" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="trace">
      <div class="page-head" style="margin-bottom: 16px">
        <div>
          <div class="eyebrow">Trace Detail</div>
          <h1 class="page-title font-display" style="font-size: 30px">运行轨迹详情</h1>
          <p class="page-sub">Trace {{ trace.traceId }} · 按 Agent 记录输入摘要、输出、命中规则与契约校验结果</p>
        </div>
        <div class="page-actions">
          <el-button v-if="issue" type="primary" @click="$router.push(`/issues/${issue.id}`)">打开 Issue #{{ issue.number }}</el-button>
        </div>
      </div>

      <div class="card" style="padding: 18px; margin-bottom: 16px">
        <div style="display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; align-items: center">
          <div>
            <div class="tag-row">
              <span class="badge badge-gray mono">#{{ trace.issueNumber }}</span>
              <span class="badge" :class="(TYPE_META as any)[trace.type]?.badge || 'badge-gray'">{{ (TYPE_META as any)[trace.type]?.label || trace.type }}</span>
              <span v-if="issue" class="badge badge-blue">Issue 当前状态 · {{ statusLabel(issue.status) }}</span>
              <span class="badge" :class="traceStatusBadge(trace.status)">{{ traceStatusLabel(trace.status) }}</span>
            </div>
            <h2 class="section-title" style="font-size: 20px; margin-top: 8px">{{ trace.issueTitle }}</h2>
            <div class="meta-line">
              <span class="mono">{{ trace.traceId }}</span><span>·</span><span>开始 {{ formatDateTime(trace.startedAt) }}</span><span>·</span><span>耗时 {{ trace.durationMs }} ms</span><span>·</span><span>{{ trace.eventCount }} 个事件</span>
            </div>
          </div>
          <div style="display: flex; gap: 10px; text-align: center">
            <div class="card-soft" style="padding: 10px 14px"><b class="font-display" style="font-size: 20px">{{ trace.durationMs }}</b><div style="font-size: 10.5px; color: var(--muted)">耗时 ms</div></div>
            <div class="card-soft" style="padding: 10px 14px"><b class="font-display" style="font-size: 20px">{{ trace.eventCount }}</b><div style="font-size: 10.5px; color: var(--muted)">事件数</div></div>
            <div class="card-soft" style="padding: 10px 14px"><b class="font-display" style="font-size: 20px">{{ trace.audit.length }}</b><div style="font-size: 10.5px; color: var(--muted)">审计记录</div></div>
          </div>
        </div>
      </div>

      <div v-if="trace.orchestration" class="card" style="padding: 16px 18px; margin-bottom: 16px">
        <div class="section-head" style="margin-bottom: 10px">
          <div>
            <h2 class="section-title" style="font-size: 16px">编排执行 · {{ trace.orchestration.route }} 路由</h2>
            <p class="section-sub">{{ trace.orchestration.framework }} · {{ trace.orchestration.summary }}</p>
          </div>
          <span class="badge badge-teal">{{ trace.orchestration.mode }}</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px">
          <div v-for="(st, idx) in trace.orchestration.stages" :key="st.id" class="card-soft" style="padding: 10px 12px">
            <div class="tag-row" style="align-items: center">
              <span class="badge badge-gray mono">{{ idx + 1 }}</span>
              <b style="font-size: 12.5px">{{ st.title }}</b>
              <span class="badge" :class="st.parallel ? 'badge-teal' : 'badge-gray'">{{ st.parallel ? '并行' : '顺序' }}</span>
              <span v-if="st.status === 'skipped'" class="badge badge-gray">已跳过</span>
              <span v-if="st.owner" class="badge badge-violet">{{ st.owner }}</span>
              <span style="margin-left: auto; font-size: 11px; color: var(--muted)">{{ st.durationMs ?? 0 }} ms</span>
            </div>
            <div class="tag-row" style="margin-top: 6px">
              <span v-for="ag in st.agents" :key="ag" class="harness-chip mono">{{ ag }}<template v-if="st.agentStatuses?.[ag] && st.agentStatuses[ag] !== 'completed'"> · {{ st.agentStatuses[ag] }}</template></span>
              <span v-if="st.depends_on?.length" style="font-size: 10.5px; color: var(--muted)">依赖：{{ st.depends_on.join('、') }}</span>
            </div>
          </div>
        </div>
        <div class="tag-row" style="margin-top: 10px; gap: 8px">
          <span class="badge badge-green">已执行 {{ trace.orchestration.executedAgents.length }}</span>
          <span v-if="trace.orchestration.skippedAgents.length" class="badge badge-gray">已跳过 {{ trace.orchestration.skippedAgents.length }}</span>
          <span v-if="trace.orchestration.parallelSavedMs > 0" class="badge badge-teal">并行节省 {{ trace.orchestration.parallelSavedMs }} ms</span>
          <span style="font-size: 11px; color: var(--muted)">串行 {{ trace.orchestration.serialMs }} ms → 关键路径 {{ trace.orchestration.criticalMs }} ms</span>
        </div>
      </div>

      <div class="detail-grid">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">执行时间线</h2><p class="section-sub">展示 Harness 步骤；可展开输出 JSON</p></div>
          </div>
          <div class="timeline">
            <div v-for="ev in trace.events" :key="ev.id" class="timeline-item">
              <span class="timeline-dot" :class="ev.status === 'failed' ? 'failed' : ev.status === 'skipped' ? 'skip' : ev.owner === 'P3' ? 'p3' : ev.owner === 'P4' ? 'p4' : 'p1'" />
              <div class="card-soft" style="padding: 14px; border-style: solid" :style="{ borderColor: ev.status === 'failed' ? 'var(--red)' : 'var(--line)' }">
                <div style="display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap">
                  <div class="tag-row">
                    <b style="font-size: 13.5px">{{ ev.title }}</b>
                    <span class="badge" :class="ownerBadge(ev.owner)">{{ ev.owner }}</span>
                    <span class="badge" :class="eventStatusBadge(ev.status)">{{ eventStatusLabel(ev.status) }}</span>
                    <span v-if="ev.status !== 'skipped'" class="badge" :class="ev.contractValid === false ? 'badge-red' : 'badge-green'">{{ ev.contractValid === false ? '契约未通过' : '契约通过' }}</span>
                  </div>
                  <span style="font-size: 11px; color: var(--muted)">{{ ev.durationMs }} ms</span>
                </div>
                <div style="font-size: 12px; color: var(--muted); margin-top: 6px">{{ ev.inputSummary }}</div>
                <div v-if="ev.matchedRules?.length" class="tag-row" style="margin-top: 8px">
                  <span style="font-size: 10.5px; color: var(--muted)">命中规则 / 信号：</span>
                  <span v-for="r in ev.matchedRules.slice(0, 6)" :key="r" class="harness-chip">{{ r }}</span>
                </div>
                <div v-if="ev.output?._harness?.steps?.length" class="harness-steps">
                  <span style="font-size: 10.5px; color: var(--muted)">Harness 步骤（{{ ev.output._harness.framework }} · {{ ev.output._harness.step_count }} 步 · {{ ev.output._harness.duration_ms }} ms）：</span>
                  <span v-for="(s, i) in ev.output._harness.steps" :key="i" class="harness-chip" :class="[s.kind === 'model' ? 'model' : (s.kind === 'guardrail' || s.kind === 'validate') ? 'guard' : '', s.status === 'failed' ? 'failed' : '']" :title="s.detail">{{ s.kind }}:{{ s.name }}</span>
                </div>
                <el-collapse style="margin-top: 8px">
                  <el-collapse-item title="查看输出 JSON" :name="ev.id">
                    <pre class="code-block json-box">{{ prettyJson(ev.output) }}</pre>
                  </el-collapse-item>
                </el-collapse>
              </div>
            </div>
          </div>
        </div>

        <aside class="sticky-side">
          <div class="card" style="padding: 18px; margin-bottom: 14px">
            <h2 class="section-title" style="font-size: 16px; margin-bottom: 12px">关键信息</h2>
            <div style="font-size: 12px; display: flex; flex-direction: column; gap: 9px">
              <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">Issue</span><b class="mono">#{{ trace.issueNumber }}</b></div>
              <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">类型</span><span class="badge" :class="(TYPE_META as any)[trace.type]?.badge || 'badge-gray'">{{ trace.type }}</span></div>
              <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">开始时间</span><b>{{ formatDateTime(trace.startedAt) }}</b></div>
              <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">Trace ID</span><span class="mono" style="font-size: 11px">{{ trace.traceId }}</span></div>
              <div style="display: flex; justify-content: space-between"><span style="color: var(--muted)">Triage ID</span><span class="mono" style="font-size: 11px">{{ trace.triageId }}</span></div>
              <div v-if="trace.mode" style="display: flex; justify-content: space-between"><span style="color: var(--muted)">运行模式</span><b>{{ trace.mode === 'mock' ? '本地 Skill 模式' : '远端模型（待接入）' }}{{ trace.mode !== 'mock' && trace.model ? ` · ${trace.model}` : '' }}</b></div>
            </div>
            <div class="card-soft" style="margin-top: 12px; padding: 10px; font-size: 11.5px; line-height: 1.65; color: var(--muted)">审计日志 append-only：记录每个 Agent 的输入摘要、输出、决定与命中规则，支持倒查是哪个边界出了问题。</div>
          </div>
          <div class="card" style="padding: 18px">
            <h2 class="section-title" style="font-size: 16px; margin-bottom: 12px">分诊与人工审核记录</h2>
            <div style="max-height: 460px; overflow: auto; display: flex; flex-direction: column; gap: 8px">
              <div v-for="a in trace.audit" :key="a.id" class="card-soft" style="padding: 10px; font-size: 11.5px">
                <div style="display: flex; justify-content: space-between; gap: 6px"><b>{{ a.agentTitle }}</b><span class="badge" :class="ownerBadge(a.owner)">{{ a.owner }}</span></div>
                <template v-if="a.owner === 'human'">
                  <div style="color: var(--muted); margin-top: 3px">{{ formatDateTime(a.timestamp) }}</div>
                  <div v-if="a.actions?.length" style="margin-top: 4px">模拟写回 · {{ a.actions.map(reviewActionLabel).join('、') }}</div>
                  <div v-if="a.note" style="margin-top: 4px; white-space: pre-wrap; overflow-wrap: anywhere">{{ a.note }}</div>
                </template>
                <div v-else style="color: var(--muted); margin-top: 3px">{{ a.action }} · {{ a.type }} · {{ a.evidence }}</div>
                <div v-if="a.labels?.length" style="font-size: 10.5px; color: var(--muted); margin-top: 2px">标签：{{ a.labels.join('、') }}</div>
                <div v-if="a.ownerCandidate && a.ownerCandidate !== '—'" style="font-size: 10.5px; color: var(--muted); margin-top: 2px">{{ a.owner === 'human' ? '已指派' : '负责人候选' }} · {{ a.ownerCandidate }}</div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import type { Issue, TraceFull } from '../types'
import { formatDateTime, prettyJson, statusLabel, TYPE_META } from '../utils'

const route = useRoute()
const trace = ref<TraceFull | null>(null)
const issue = ref<Issue | null>(null)
const loading = ref(true)
const error = ref('')

function reviewActionLabel(action: string) {
  const labels: Record<string, string> = { add_labels: '应用标签', assign_owner: '指派负责人', add_comment: '发布回复' }
  return labels[action] ?? action
}

function ownerBadge(owner: string) {
  return { P1: 'badge-green', P2: 'badge-blue', P3: 'badge-violet', P4: 'badge-teal', P5: 'badge-orange', human: 'badge-gray' }[owner] || 'badge-gray'
}
// 事件状态与契约校验结果按真实字段展示，不再一律显示「已完成 / 契约通过」。
function eventStatusLabel(status: string) {
  if (status === 'skipped') return '已跳过'
  if (status === 'failed') return '失败'
  if (status === 'completed') return '已完成'
  return status || '—'
}
function eventStatusBadge(status: string) {
  if (status === 'skipped') return 'badge-gray'
  if (status === 'failed') return 'badge-red'
  return 'badge-green'
}
function traceStatusLabel(status?: string) {
  if (status === 'failed') return '轨迹失败'
  if (status === 'partial') return '轨迹部分完成'
  return '轨迹完成'
}
function traceStatusBadge(status?: string) {
  if (status === 'failed') return 'badge-red'
  if (status === 'partial') return 'badge-amber'
  return 'badge-green'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await api.trace(String(route.params.traceId))
    trace.value = data.trace
    issue.value = data.issue
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>
