<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Rules & Data</div>
        <h1 class="page-title font-display">规则与数据</h1>
        <p class="page-sub">编排框架、标签表、模块与负责人映射、路由表、类型与证据规则、回复 / 追问模板的只读展示；变更走统一评审流程。</p>
      </div>
      <div class="page-actions">
        <el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
        <el-button type="primary" @click="openChange"><el-icon><Promotion /></el-icon>申请变更</el-button>
      </div>
    </div>

    <RepoConnect @changed="load" />

    <el-alert v-if="notice" type="success" show-icon :closable="true" style="margin-bottom: 14px" @close="notice = ''">{{ notice }}</el-alert>
    <el-empty v-if="loading && !config" description="正在读取规则与数据…" />
    <el-empty v-else-if="error && !config" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="config">
      <div class="kpi-grid" style="margin-bottom: 16px">
        <div class="card kpi-card"><div class="kpi-label">标签规范表</div><div class="kpi-value">{{ config.labels.length }}</div><div class="kpi-hint">类型 / 优先级 / 状态 / 模块</div></div>
        <div class="card kpi-card"><div class="kpi-label">模块与负责人映射</div><div class="kpi-value">{{ config.modules.length }}</div><div class="kpi-hint">模块不明 → 标待确认</div></div>
        <div class="card kpi-card"><div class="kpi-label">安全信号词</div><div class="kpi-value">{{ config.securitySignals.length }}</div><div class="kpi-hint">确定性预检 OR dak 判定</div></div>
        <div class="card kpi-card"><div class="kpi-label">治理红线</div><div style="margin-top: 6px; font-weight: 700; color: var(--red)">只出建议</div><div class="kpi-hint">不自动关闭 · 人工确认 · 可追溯</div></div>
      </div>

      <div class="card" style="overflow: hidden">
        <el-tabs v-model="tab" style="padding: 0 16px">
          <el-tab-pane label="编排框架" name="framework">
            <div style="display: flex; flex-direction: column; gap: 16px; padding-bottom: 12px">
              <div v-if="config.harness" class="framework-banner">
                <div style="display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: flex-start">
                  <div>
                    <div class="tag-row"><span class="badge badge-green">统一编排</span><b class="font-display" style="font-size: 18px">IssuePilot 编排运行时</b></div>
                    <p style="font-size: 12px; color: var(--muted); line-height: 1.65; margin: 6px 0 0; max-width: 760px">Yuyi 负责规划与汇总裁决，4 个 dak 按阶段协作分析；所有结论都经过规则校验、安全护栏与人工确认。</p>
                  </div>
                  <div class="tag-row">
                    <span class="badge badge-violet">Yuyi + 4 个 dak · 7 项能力</span>
                  </div>
                </div>
                <div class="loop-steps">
                  <template v-for="(s, i) in config.harness.loop" :key="s">
                    <span class="loop-step">{{ loopLabel(s) }}</span><span v-if="i < config.harness.loop.length - 1" style="color: var(--muted); font-size: 11px">→</span>
                  </template>
                </div>
                <div class="component-grid">
                  <div v-for="c in config.harness.components" :key="c.name" class="component-item"><b>{{ componentLabel(c.name) }}</b><span>{{ c.desc }}</span></div>
                </div>
                <div class="grid-3" style="margin-top: 12px; font-size: 11.5px; line-height: 1.65">
                  <div class="card-soft" style="padding: 10px"><b>能力边界：</b>每个 Agent 只使用被授权的只读能力，不自动写回或关闭 Issue。</div>
                  <div class="card-soft" style="padding: 10px"><b>失败处理：</b>异常、规则不命中或类型不明时统一转人工处理。</div>
                  <div class="card-soft" style="padding: 10px"><b>运行方式：</b>内置规则与确定性能力即可运行，支持后续接入远端大模型。</div>
                </div>
                <div class="card-soft" style="margin-top: 10px; padding: 10px; font-size: 11.5px; line-height: 1.65"><b>编排策略：</b>Yuyi 负责规划与汇总，4 个 dak 按阶段协作，自动按类型路由并支持人工确认。</div>
                <div class="card-soft" style="margin-top: 12px; padding: 12px">
                  <div class="tag-row" style="margin-bottom: 8px"><b style="font-size: 12.5px">Yuyi × dak 协作流程</b><span class="badge badge-teal">并行协作</span></div>
                  <OrchestrationFlow :stages="ORCHESTRATION_OVERVIEW_STAGES" compact />
                </div>
              </div>

              <div v-if="config.framework">
                <div class="section-head"><div><h3 class="section-title" style="font-size: 15px">智能体分工（Yuyi + 4 个 dak）</h3><p class="section-sub">Yuyi 统一分派任务，4 个 dak 分别负责一项能力并输出结构化结论；异常自动转人工</p></div></div>
                <div class="grid-2">
                  <div v-for="a in config.framework.agents" :key="a.key" class="card-soft" style="padding: 14px">
                    <div style="display: flex; justify-content: space-between; gap: 8px; align-items: center">
                      <div class="tag-row">
                        <img :src="agentIcon(a.key)" class="agent-inline-icon" :alt="isMainAgent(a.key) ? 'Yuyi' : 'dak'" />
                        <b style="font-size: 13.5px">{{ displayAgentText(a.name) }}</b>
                      </div>
                      <span class="harness-chip mono">{{ displayAgentText(a.phases.join(' + ')) }}</span>
                    </div>
                    <div style="font-size: 12px; color: var(--muted); margin: 6px 0 8px">{{ a.role }}</div>
                    <div style="font-size: 11.5px; line-height: 1.7; display: flex; flex-direction: column; gap: 3px">
                      <div><b style="color: var(--muted)">输入：</b>{{ a.input }}</div>
                      <div><b style="color: var(--muted)">输出：</b>{{ a.output }}</div>
                      <div><b style="color: var(--muted)">失败：</b><span style="color: var(--amber)">{{ a.fallback }}</span></div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="config.framework">
                <h3 class="section-title" style="font-size: 15px; margin-bottom: 8px">能力清单（3 项编排能力 + 4 项 dak 能力）</h3>
                <el-table :data="config.framework.skills" size="small">
                  <el-table-column prop="name" label="能力" min-width="130" />
                  <el-table-column label="Owner" width="80"><template #default="{ row }"><span class="badge" :class="ownerBadge(row.owner)">{{ row.owner }}</span></template></el-table-column>
                  <el-table-column prop="type" label="类型" width="110" />
                  <el-table-column label="数据表" min-width="190"><template #default="{ row }"><span v-if="row.data_assets?.length" class="mono" style="font-size: 11px">{{ row.data_assets.join('、') }}</span><span v-else style="color: var(--muted)">—</span></template></el-table-column>
                  <el-table-column label="输入 → 输出" min-width="140"><template #default="{ row }">{{ row.input }} → {{ row.output }}</template></el-table-column>
                  <el-table-column prop="description" label="职责" min-width="220" />
                </el-table>
              </div>
            </div>
          </el-tab-pane>

          <el-tab-pane :label="`标签规范表 ${config.labels.length}`" name="labels">
            <el-table :data="config.labels" size="small">
              <el-table-column label="标签名" width="160"><template #default="{ row }"><span class="badge" :class="labelBadgeClass(row.name)">{{ row.name }}</span></template></el-table-column>
              <el-table-column label="分组" width="90"><template #default="{ row }">{{ row.group === 'type' ? '类型' : row.group === 'priority' ? '优先级' : row.group === 'status' ? '状态' : '模块' }}</template></el-table-column>
              <el-table-column prop="description" label="说明" min-width="260" />
              <el-table-column label="色彩" width="120"><template #default="{ row }"><span style="font-size: 11px; color: var(--muted)">{{ row.color }}</span></template></el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`模块与负责人 ${config.modules.length}`" name="modules">
            <div class="grid-2" style="margin-bottom: 16px">
              <div v-for="m in config.modules" :key="m.id" class="card-soft" style="padding: 14px">
                <div class="tag-row"><b>{{ m.name }}</b><span class="badge badge-green mono">module/{{ m.id }}</span></div>
                <div style="font-size: 12px; color: var(--muted); margin: 6px 0">负责人：<b style="color: var(--ink)">{{ m.owner_name }}</b> <span class="mono">{{ m.owner }}</span> · 备份 <span class="mono">{{ m.backup }}</span></div>
                <div class="tag-row"><span v-for="k in m.keywords" :key="k" class="harness-chip">{{ k }}</span></div>
              </div>
            </div>
            <el-table :data="config.owners" size="small">
              <el-table-column prop="module_name" label="模块" width="130" />
              <el-table-column prop="name" label="负责人" width="90" />
              <el-table-column prop="owner" label="账号" min-width="160" />
              <el-table-column prop="backup" label="备份" min-width="160" />
              <el-table-column prop="scope" label="负责范围" min-width="220" />
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`路由表 ${config.routeTable.length}`" name="routes">
            <el-table :data="config.routeTable" size="small">
              <el-table-column label="类型" width="100"><template #default="{ row }"><span class="badge" :class="row.type === 'security' ? 'badge-red' : row.type === 'unknown' ? 'badge-amber' : 'badge-green'">{{ row.type }}</span></template></el-table-column>
              <el-table-column prop="priority" label="优先级" width="90" />
              <el-table-column prop="chain" label="路由链路" min-width="320" />
              <el-table-column prop="fallback" label="失败 / 兜底" min-width="200" />
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`类型识别规则 ${config.typeRules.length}`" name="types">
            <div class="grid-2" style="margin-bottom: 16px">
              <div v-for="r in config.typeRules" :key="r.type" class="card-soft" style="padding: 14px">
                <div class="tag-row"><span class="badge" :class="r.type === 'security' ? 'badge-red' : r.type === 'unknown' ? 'badge-amber' : 'badge-green'">{{ r.type }}</span><b>{{ r.name }}</b></div>
                <p style="font-size: 12.5px; margin: 8px 0 4px">{{ r.rule }}</p>
                <p style="font-size: 11.5px; color: var(--muted); margin: 0">兜底：{{ r.fallback }}</p>
              </div>
            </div>
            <div style="font-size: 12px; font-weight: 600; color: var(--muted); margin-bottom: 6px">安全信号词 / 规则（确定性预检，任一命中即安全路径）</div>
            <div class="tag-row"><span v-for="s in config.securitySignals" :key="s" class="badge badge-red">{{ s }}</span></div>
          </el-tab-pane>

          <el-tab-pane :label="`回复与追问模板 ${config.replyTemplates.length}`" name="templates">
            <div class="grid-2">
              <div v-for="tpl in config.replyTemplates" :key="tpl.name" class="card-soft" style="padding: 14px">
                <div class="tag-row"><b>{{ tpl.name }}</b><span v-if="tpl.name === '安全内部升级'" class="badge badge-red">不公开</span></div>
                <div style="font-size: 11.5px; color: var(--muted); margin: 4px 0 8px">适用：{{ tpl.when }}</div>
                <pre class="pre-box" style="background: #fff; font-size: 12px">{{ tpl.template }}</pre>
              </div>
            </div>
            <div v-if="config.evidenceRules" style="margin-top: 20px">
              <div class="section-head">
                <div>
                  <h3 class="section-title" style="font-size: 15px">证据核查规则与追问模板</h3>
                  <p class="section-sub">证据核查数据表：字段缺失项、追问模板与匹配正则（只读）</p>
                </div>
                <span class="badge badge-amber">{{ evidenceRows.length }} 个证据字段</span>
              </div>
              <el-table :data="evidenceRows" size="small">
                <el-table-column prop="key" label="字段 key" width="100" />
                <el-table-column prop="label" label="缺失项 / 展示名" min-width="150" />
                <el-table-column prop="question" label="追问模板" min-width="260" />
              </el-table>
              <details style="margin-top: 12px">
                <summary style="cursor: pointer; font-size: 12px; color: var(--muted)">查看证据匹配正则（只读）</summary>
                <pre class="pre-box" style="background: #fff; font-size: 11px; margin-top: 8px">{{ evidencePatternJson }}</pre>
              </details>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>

      <div class="card" style="padding: 14px; margin-top: 16px; font-size: 12px; color: var(--muted); line-height: 1.7">
        <b style="color: var(--ink)">数据所有权：</b>安全信号词与白名单、Yuyi 汇总模板、分类与证据规则、标签 / 模块 / 负责人表及回复模板分别由对应维护者管理；页面只读，任何修改都需要走变更申请与评审。
      </div>

      <div v-if="requests.length" class="card" style="padding: 16px; margin-top: 16px">
        <div class="section-head">
          <div>
            <h2 class="section-title" style="font-size: 16px">变更申请记录（演示）</h2>
            <p class="section-sub">仅保存在本机浏览器，不会修改后端规则与数据；由对应 Owner 在评审后落地</p>
          </div>
          <el-button link size="small" @click="clearRequests">清空记录</el-button>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px">
          <div v-for="r in requests" :key="r.id" class="card-soft" style="padding: 11px 12px">
            <div class="tag-row" style="align-items: center">
              <span class="badge badge-gray mono">{{ r.id }}</span>
              <span class="badge" :class="ownerBadge(r.owner)">{{ r.owner }} · {{ r.ownerRole }}</span>
              <b style="font-size: 12.5px">{{ r.targetLabel }}</b>
              <el-tag size="small" type="warning" effect="light" style="margin-left: auto">待 Owner 评审</el-tag>
            </div>
            <div style="font-size: 12.5px; margin-top: 6px; line-height: 1.65">{{ r.reason }}</div>
            <div style="font-size: 11px; color: var(--muted); margin-top: 4px">申请人：{{ r.applicant || '匿名维护者' }} · 提交于 {{ formatDateTime(r.createdAt) }} · 页面只读，未直接修改任何规则表</div>
          </div>
        </div>
      </div>
    </template>

    <el-dialog v-model="changeOpen" title="申请规则 / 数据变更（演示）" width="580px">
      <p style="margin: 0 0 14px; font-size: 12px; color: var(--muted); line-height: 1.7">
        本页面为只读展示：提交后只生成一条变更申请记录并提示对应 Owner 评审，<b>不会直接修改后端规则、标签表或模板</b>。
      </p>
      <div style="display: flex; flex-direction: column; gap: 12px">
        <div>
          <div style="font-size: 12px; font-weight: 600; margin-bottom: 6px">变更对象</div>
          <el-select v-model="changeTarget" style="width: 100%" aria-label="变更对象">
            <el-option v-for="t in changeTargets" :key="t.value" :label="`${t.label}（Owner：${t.owner}）`" :value="t.value" />
          </el-select>
          <div v-if="currentTarget" style="font-size: 11.5px; color: var(--muted); margin-top: 6px; line-height: 1.6">
            路由 Owner：<span class="badge" :class="ownerBadge(currentTarget.owner)">{{ currentTarget.owner }} · {{ currentTarget.ownerRole }}</span>
            <span style="margin-left: 6px">{{ currentTarget.hint }}</span>
          </div>
        </div>
        <div>
          <div style="font-size: 12px; font-weight: 600; margin-bottom: 6px">变更说明</div>
          <el-input v-model="changeReason" type="textarea" :rows="4" maxlength="300" show-word-limit placeholder="说明变更原因、期望修改的内容、影响范围与验收方式…" aria-label="变更说明" />
        </div>
        <div>
          <div style="font-size: 12px; font-weight: 600; margin-bottom: 6px">申请人（可选）</div>
          <el-input v-model="changeApplicant" placeholder="例如：maintainer-yao" aria-label="申请人" />
        </div>
        <el-alert v-if="changeError" :title="changeError" type="error" :closable="false" show-icon />
      </div>
      <template #footer>
        <el-button @click="changeOpen = false">取消</el-button>
        <el-button type="primary" @click="submitChange">提交变更申请（演示）</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import { agentIcon, displayAgentText, isMainAgent } from '../agentIdentity'
import OrchestrationFlow from '../components/OrchestrationFlow.vue'
import RepoConnect from '../components/RepoConnect.vue'
import { ORCHESTRATION_OVERVIEW_STAGES } from '../orchestration'
import type { ConfigResponse } from '../types'
import { formatDateTime, labelBadgeClass } from '../utils'

interface ChangeTarget { value: string; label: string; owner: string; ownerRole: string; hint: string }
interface ChangeRequest {
  id: string
  target: string
  targetLabel: string
  owner: string
  ownerRole: string
  reason: string
  applicant: string
  createdAt: string
  status: string
}

const CHANGE_STORAGE_KEY = 'issuepilot.changeRequests.v1'
const changeTargets: ChangeTarget[] = [
  { value: 'labels', label: '标签规范表', owner: 'P4', ownerRole: 'dak / 数据', hint: '标签名称、分组与使用规范变更。' },
  { value: 'modules', label: '模块与负责人映射', owner: 'P4', ownerRole: 'dak / 数据', hint: '模块关键词、负责人与备份调整。' },
  { value: 'typeRules', label: '类型识别规则', owner: 'P4', ownerRole: 'dak / 数据', hint: '分类规则与兜底策略调整。' },
  { value: 'replyTemplates', label: '回复与追问模板', owner: 'P4', ownerRole: 'dak / 数据', hint: '回复 / 追问模板文案调整（不得包含承诺词）。' },
  { value: 'routeTable', label: '路由表 / 安全信号词', owner: 'P1', ownerRole: '编排 / 安全', hint: '路由链路、优先级与安全预检规则变更，需安全复核。' },
  { value: 'harness', label: '编排框架 / 组件', owner: 'P1', ownerRole: '编排 / 安全', hint: '编排流程、核心组件与能力白名单变更。' },
  { value: 'mainAgent', label: 'Yuyi 模板 / 裁决规则', owner: 'P3', ownerRole: 'Yuyi', hint: 'Yuyi 汇总模板与冲突裁决规则变更。' },
]

const config = ref<ConfigResponse | null>(null)
const loading = ref(true)
const error = ref('')
const tab = ref('framework')
const notice = ref('')
const changeOpen = ref(false)
const changeTarget = ref('labels')
const changeReason = ref('')
const changeApplicant = ref('')
const changeError = ref('')
const requests = ref<ChangeRequest[]>([])

const currentTarget = computed(() => changeTargets.find((t) => t.value === changeTarget.value) || null)
const evidenceRows = computed(() => {
  const ev = config.value?.evidenceRules
  if (!ev) return []
  return Object.keys(ev.missingLabels || {}).map((key) => ({
    key,
    label: ev.missingLabels[key] || '',
    question: ev.followUpQuestions?.[key] || '',
  }))
})
const evidencePatternJson = computed(() => JSON.stringify(config.value?.evidenceRules?.patterns || {}, null, 2))

const LOOP_LABELS: Record<string, string> = {
  context_isolation: '上下文隔离',
  pre_skill: '前置规则',
  skill_or_brain_call: '能力调用',
  post_guardrail: '输出护栏',
  contract_validation: '契约校验',
  audit: '审计记录',
}
function loopLabel(step: string) {
  return LOOP_LABELS[step] || step
}

const COMPONENT_LABELS: Record<string, string> = {
  'Context Manager': '上下文管理',
  'Model Gateway': '模型接入',
  'Skill Registry': '能力注册',
  'Loop Controller': '流程控制',
  'Guardrails': '安全护栏',
  'Contract Validator': '契约校验',
  'State & Memory': '状态存储',
  'Observability': '运行观测',
  'Human-in-the-loop': '人工确认',
  'Evaluator': '评测回归',
}
function componentLabel(name: string) {
  return COMPONENT_LABELS[name] || name
}

function ownerBadge(owner: string) {
  return { P1: 'badge-green', P2: 'badge-blue', P3: 'badge-violet', P4: 'badge-teal', P5: 'badge-orange' }[owner] || 'badge-gray'
}

function loadRequests() {
  try {
    const raw = localStorage.getItem(CHANGE_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    requests.value = Array.isArray(parsed) ? parsed.slice(0, 20) : []
  } catch {
    requests.value = []
  }
}

function persistRequests() {
  try {
    localStorage.setItem(CHANGE_STORAGE_KEY, JSON.stringify(requests.value.slice(0, 20)))
  } catch {
    // 浏览器禁用本地存储时仅保留会话内记录
  }
}

function openChange() {
  changeError.value = ''
  changeOpen.value = true
}

function submitChange() {
  const target = currentTarget.value
  if (!target) return
  const reason = changeReason.value.trim()
  if (reason.length < 5) {
    changeError.value = '请填写变更说明（至少 5 个字），说明原因、期望修改内容与影响范围。'
    return
  }
  const now = new Date()
  const id = `CHG-${String(now.getTime()).slice(-6)}`
  const record: ChangeRequest = {
    id,
    target: target.value,
    targetLabel: target.label,
    owner: target.owner,
    ownerRole: target.ownerRole,
    reason,
    applicant: changeApplicant.value.trim(),
    createdAt: now.toISOString(),
    status: 'pending_owner_review',
  }
  requests.value = [record, ...requests.value].slice(0, 20)
  persistRequests()
  changeOpen.value = false
  changeReason.value = ''
  changeError.value = ''
  notice.value = `已记录变更申请 ${id}（演示）：对象「${target.label}」，已路由给 ${target.owner}（${target.ownerRole}）评审；页面只读，未修改任何后端规则。`
  setTimeout(() => (notice.value = ''), 6000)
}

function clearRequests() {
  requests.value = []
  try {
    localStorage.removeItem(CHANGE_STORAGE_KEY)
  } catch {
    // ignore
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    config.value = await api.config()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  loadRequests()
  load()
})
</script>
