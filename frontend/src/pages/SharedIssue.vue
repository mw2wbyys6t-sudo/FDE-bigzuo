<template>
  <div class="shared-page">
    <header class="shared-top">
      <div class="shared-brand">
        <img src="/brand/logo.png" alt="IssuePilot" />
        <div>
          <b class="font-display">IssuePilot</b>
          <span>只读分享</span>
        </div>
      </div>
      <div class="shared-actions">
        <span class="badge badge-teal">只读 · 不可写回</span>
        <el-button v-if="payload?.triage" size="small" @click="downloadMd">Markdown</el-button>
        <el-button v-if="payload?.triage" size="small" :loading="exporting" @click="downloadPdf">PDF</el-button>
        <el-button size="small" type="primary" @click="$router.push('/login')">登录工作台</el-button>
      </div>
    </header>

    <main class="shared-shell">
      <div v-if="loading" class="card shared-state">
        <el-icon class="is-loading" :size="20"><Loading /></el-icon>
        <span>正在读取分享内容…</span>
      </div>
      <div v-else-if="error" class="card shared-state error">
        <el-icon :size="20"><WarningFilled /></el-icon>
        <b>无法打开分享链接</b>
        <span>{{ error }}</span>
        <el-button size="small" @click="$router.push('/login')">前往登录</el-button>
      </div>

      <template v-else-if="payload">
        <div class="card shared-hero">
          <div class="tag-row" style="margin-bottom: 8px">
            <span class="badge badge-gray mono">#{{ payload.issue.number }}</span>
            <span v-if="payload.triage" class="badge" :class="typeBadge(payload.triage.type)">{{ typeLabel(payload.triage.type) }}</span>
            <span v-if="payload.triage?.priority && payload.triage.priority !== '—'" class="badge badge-gray">{{ payload.triage.priority.toUpperCase() }}</span>
            <el-tag size="small" :type="statusTagType(payload.issue.status)">{{ statusLabel(payload.issue.status) }}</el-tag>
            <span class="badge badge-amber">只读分享</span>
          </div>
          <h1 class="page-title font-display" style="font-size: 30px">{{ payload.issue.title }}</h1>
          <div class="meta-line">
            <span>{{ payload.issue.author }}</span><span>·</span><span>{{ payload.issue.repo }}</span><span>·</span>
            <span>创建于 {{ formatDateTime(payload.issue.createdAt) }}</span><span>·</span>
            <span>分享于 {{ formatDateTime(payload.sharedAt) }}</span><span>·</span>
            <span>有效期至 {{ formatDateTime(payload.expiresAt) }}</span>
          </div>
          <div v-if="payload.issue.collabAssignee" class="shared-assignee">
            <el-icon :size="13"><User /></el-icon>
            当前认领人：{{ payload.issue.collabAssignee.name }}（{{ payload.issue.collabAssignee.handle }}） · {{ payload.issue.collabAssignee.role }}
          </div>
        </div>

        <div v-if="liveRun" class="card" style="padding: 18px; margin-bottom: 16px">
          <AgentLiveStage :run="liveRun" live :sound="false" />
        </div>

        <template v-if="payload.triage">
          <div class="card shared-summary">
            <div class="section-head">
              <div>
                <h2 class="section-title" style="font-size: 17px">Yuyi 汇总裁决</h2>
                <p class="section-sub">以下结论仅作为建议，真实写回必须由维护者人工确认</p>
              </div>
              <span class="badge" :class="payload.triage.type === 'security' ? 'badge-red' : 'badge-violet'">
                {{ payload.triage.mainAgent?.nextStep || payload.triage.status }}
              </span>
            </div>
            <div class="shared-summary-text">{{ displayAgentText(payload.triage.summary) }}</div>
            <div v-if="payload.triage.mainAgent?.decisions?.length" class="shared-decisions">
              <div v-for="d in payload.triage.mainAgent.decisions" :key="d.key">
                <span>{{ d.label }}</span><b>{{ d.value }}</b>
                <em>{{ d.reason }}</em>
              </div>
            </div>
          </div>

          <div class="section-head" style="margin-top: 18px">
            <div>
              <h2 class="section-title" style="font-size: 17px">dak 协作结果</h2>
              <p class="section-sub">4 个 dak 各自独立分析，输出结构化结论</p>
            </div>
          </div>
          <div class="shared-agents">
            <div v-for="(ar, idx) in subResults" :key="ar.agent" class="card shared-agent">
              <div class="shared-agent-head">
                <span class="shared-agent-index mono">0{{ idx + 1 }}</span>
                <b>{{ displayAgentText(ar.title || ar.agent) }}</b>
                <span class="badge" :class="ar.status === 'completed' ? 'badge-green' : 'badge-gray'">{{ ar.status === 'completed' ? '已完成' : '已跳过' }}</span>
              </div>
              <p>{{ displayAgentText(ar.summary || '') }}</p>
              <div v-if="ar.agent === 'type_triage' && ar.data" class="tag-row">
                <span class="badge" :class="typeBadge(ar.data.type)">{{ typeLabel(ar.data.type) }}</span>
                <span class="pill">置信度 {{ ar.data.confidence }}</span>
              </div>
              <div v-if="ar.agent === 'label_owner' && ar.data" class="tag-row" style="margin-top: 6px">
                <span v-for="lb in ar.data.labels || []" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span>
              </div>
              <div v-if="ar.agent === 'reply_draft' && ar.data" style="margin-top: 8px">
                <div v-if="ar.data.internal_note" class="shared-note danger">{{ ar.data.internal_note }}</div>
                <pre v-if="ar.data.draft_md" class="pre-box" style="font-size: 12px">{{ ar.data.draft_md }}</pre>
              </div>
            </div>
          </div>
        </template>

        <div v-else class="card shared-state">
          <el-icon :size="20"><Document /></el-icon>
          <b>该 Issue 尚未运行分诊</b>
          <span>分享内容仅包含 Issue 原文。</span>
        </div>

        <div class="card" style="padding: 18px; margin-top: 16px">
          <div class="section-head" style="margin-bottom: 10px">
            <div>
              <h2 class="section-title" style="font-size: 17px">Issue 原文</h2>
              <p class="section-sub">来自 {{ payload.issue.repo }} · 原始提交者 {{ payload.issue.author }}</p>
            </div>
          </div>
          <pre class="pre-box">{{ payload.issue.body }}</pre>
        </div>

        <div class="shared-foot">
          本页面为 IssuePilot 生成的只读分享内容，不会暴露团队内部评论，也不能执行写回操作；所有真实写回必须由维护者人工确认。
        </div>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { buildLiveRun } from '../agentRuns'
import AgentLiveStage from '../components/AgentLiveStage.vue'
import { displayAgentText } from '../agentIdentity'
import { downloadMarkdownReport, downloadPdfReport } from '../report'
import type { SharedIssuePayload } from '../types'
import { formatDateTime, labelBadgeClass, statusLabel, TYPE_META } from '../utils'

const route = useRoute()
const payload = ref<SharedIssuePayload | null>(null)
const loading = ref(true)
const error = ref('')
const exporting = ref(false)

const liveRun = computed(() => (payload.value?.triage ? buildLiveRun(payload.value.triage, payload.value.issue) : null))
const subResults = computed(() =>
  (payload.value?.triage?.agentResults || []).filter((a) => ['type_triage', 'evidence_check', 'label_owner', 'reply_draft'].includes(a.agent)),
)

function typeLabel(t: string) { return (TYPE_META as any)[t]?.label ?? t }
function typeBadge(t: string) { return (TYPE_META as any)[t]?.badge ?? 'badge-gray' }
function statusTagType(s: string) { return s === 'security_escalated' ? 'danger' : s === 'approved' ? 'success' : s === 'human_queue' ? 'warning' : 'primary' }

async function load() {
  loading.value = true
  error.value = ''
  try {
    const token = String(route.params.token || '')
    if (!token) throw new Error('分享链接无效')
    payload.value = await api.sharedIssue(token)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '分享链接不存在或已过期'
  } finally {
    loading.value = false
  }
}

function downloadMd() {
  if (!payload.value?.triage) return
  downloadMarkdownReport(payload.value.issue, payload.value.triage, payload.value.trace)
}

async function downloadPdf() {
  if (!payload.value?.triage || exporting.value) return
  exporting.value = true
  try {
    await downloadPdfReport(payload.value.issue, payload.value.triage, payload.value.trace)
  } finally {
    exporting.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.shared-page { min-height: 100vh; background: radial-gradient(circle at 84% -12%, rgba(15, 107, 79, 0.1), transparent 40%), radial-gradient(circle at 8% 14%, rgba(200, 162, 74, 0.08), transparent 34%), var(--bg); }
.shared-top { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 12px 26px; background: rgba(255, 254, 251, 0.92); backdrop-filter: blur(12px); border-bottom: 1px solid var(--line); }
.shared-brand { display: flex; align-items: center; gap: 10px; }
.shared-brand img { width: 36px; height: 36px; border-radius: 11px; display: block; border: 1px solid rgba(200, 162, 74, 0.4); }
.shared-brand b { display: block; font-size: 17px; color: var(--ink); line-height: 1.1; }
.shared-brand span { display: block; margin-top: 2px; font-size: 10px; letter-spacing: .12em; color: var(--gold-deep); }
.shared-actions { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.shared-shell { max-width: 1120px; margin: 0 auto; padding: 24px 24px 54px; }
.shared-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 46px 20px; text-align: center; color: var(--muted); font-size: 13px; }
.shared-state b { color: var(--ink); font-size: 15px; }
.shared-state.error .el-icon { color: var(--red); }
.shared-hero { padding: 20px 22px; margin-bottom: 16px; }
.shared-assignee { display: inline-flex; align-items: center; gap: 5px; margin-top: 10px; padding: 4px 10px; border-radius: 999px; background: var(--green-soft); border: 1px solid #c4e2d3; color: #0b4f3a; font-size: 11px; font-weight: 600; }
.shared-summary { padding: 18px; }
.shared-summary-text { border-radius: 12px; padding: 14px; background: linear-gradient(110deg, #f6f2fd, #fffdf8); border: 1px solid #e3dbf5; font-size: 13px; line-height: 1.75; color: #2d2440; }
.shared-decisions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.shared-decisions > div { padding: 9px 11px; border-radius: 11px; border: 1px solid var(--line-soft); background: var(--surface-2); }
.shared-decisions span { font-size: 10.5px; color: var(--muted); }
.shared-decisions b { margin-left: 6px; font-size: 11.5px; color: var(--ink); }
.shared-decisions em { display: block; margin-top: 3px; font-style: normal; font-size: 10.5px; color: var(--muted); line-height: 1.55; }
.shared-agents { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.shared-agent { padding: 15px; }
.shared-agent-head { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; margin-bottom: 7px; }
.shared-agent-index { width: 22px; height: 22px; border-radius: 7px; display: grid; place-items: center; background: linear-gradient(135deg, #e7f4ee, #f6edd8); color: #0b4a37; font-size: 9.5px; font-weight: 800; }
.shared-agent-head b { font-size: 13px; color: var(--ink); }
.shared-agent-head .badge { margin-left: auto; }
.shared-agent p { margin: 0 0 8px; font-size: 12px; line-height: 1.65; color: var(--muted); }
.shared-note { padding: 9px 10px; border-radius: 10px; font-size: 11.5px; line-height: 1.65; }
.shared-note.danger { background: var(--red-soft); border: 1px solid #f0c9c4; color: #8a1b12; }
.shared-foot { margin-top: 18px; text-align: center; font-size: 11px; line-height: 1.7; color: var(--muted); }
@media (max-width: 760px) {
  .shared-shell { padding: 16px 14px 40px; }
  .shared-decisions, .shared-agents { grid-template-columns: 1fr; }
  .shared-top { padding: 10px 14px; }
}
</style>
