<template>
  <div>
    <div class="orch-flow" :class="{ compact }">
      <template v-for="(st, idx) in stages" :key="st.id">
        <div class="orch-stage" :class="{ parallel: st.parallel, skipped: st.status === 'skipped' }">
          <div class="orch-stage-head">
            <span class="badge badge-gray mono">{{ idx + 1 }}</span>
            <b>{{ st.title }}</b>
            <span class="badge" :class="st.parallel ? 'badge-teal' : 'badge-gray'">{{ st.parallel ? '并行' : '顺序' }}</span>
            <span v-if="st.owner" class="badge badge-violet">{{ st.owner }}</span>
            <span v-if="st.durationMs" class="orch-duration mono">{{ st.durationMs }} ms</span>
          </div>
          <div class="orch-agents">
            <span v-for="agent in st.agents" :key="agent" class="orch-agent" :class="agentStatus(st, agent)">
              {{ agentLabel(agent) }}
              <em v-if="st.agentStatuses?.[agent]">· {{ statusText(st.agentStatuses[agent]) }}</em>
              <em v-else-if="st.status === 'skipped'">· 跳过</em>
            </span>
          </div>
          <div v-if="st.depends_on?.length" class="orch-deps">依赖：{{ st.depends_on.map(agentLabel).join('、') }}</div>
        </div>
        <span v-if="idx < stages.length - 1" class="orch-arrow" aria-hidden="true">→</span>
      </template>
    </div>
    <div v-if="executedAgents || serialMs !== undefined" class="orch-summary-bar">
      <span v-if="executedAgents?.length" class="badge badge-green">已执行 {{ executedAgents.length }}</span>
      <span v-if="skippedAgents?.length" class="badge badge-gray">已跳过 {{ skippedAgents.length }}</span>
      <span v-if="(parallelSavedMs ?? 0) > 0" class="badge badge-teal">并行节省 {{ parallelSavedMs }} ms</span>
      <span v-if="serialMs !== undefined && criticalMs !== undefined" class="orch-timing">
        串行 {{ serialMs }} ms → 关键路径 {{ criticalMs }} ms
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { OrchestrationStage } from '../types'

withDefaults(
  defineProps<{
    stages: OrchestrationStage[]
    executedAgents?: string[]
    skippedAgents?: string[]
    serialMs?: number
    criticalMs?: number
    parallelSavedMs?: number
    compact?: boolean
  }>(),
  { compact: false },
)

const AGENT_LABELS: Record<string, string> = {
  precheck: '输入预检',
  main_plan: '主 Agent 规划',
  type_triage: '子 Agent 1 · 类型识别',
  evidence_check: '子 Agent 2 · 证据核查',
  label_owner: '子 Agent 3 · 标签负责人',
  reply_draft: '子 Agent 4 · 回复草稿',
  main_aggregate: '主 Agent 汇总',
  router: '编排调度器',
  contract_audit: '契约审计',
  classify: '类型识别阶段',
  analyze: '分析阶段',
  respond: '回复阶段',
  aggregate: '汇总阶段',
}

function agentLabel(key: string) {
  return AGENT_LABELS[key] ?? key
}

function agentStatus(stage: OrchestrationStage, agent: string) {
  return stage.agentStatuses?.[agent] ?? stage.status ?? 'completed'
}

function statusText(status: string) {
  if (status === 'skipped') return '跳过'
  if (status === 'failed') return '失败'
  if (status === 'completed') return '完成'
  return status
}
</script>
