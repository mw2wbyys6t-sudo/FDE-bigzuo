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
              <img v-if="showAgentIcon(agent)" :src="agentIcon(agent)" :alt="isMainAgent(agent) ? 'Yuyi' : 'dak'" class="orch-agent-icon" />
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
import { agentIcon, agentLabel, isMainAgent } from '../agentIdentity'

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

const REAL_AGENTS = new Set(['main_plan', 'main_aggregate', 'type_triage', 'evidence_check', 'label_owner', 'reply_draft'])
function showAgentIcon(key: string) {
  return REAL_AGENTS.has(key)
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
