<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Rules & Data</div>
        <h1 class="page-title font-display">规则与数据</h1>
        <p class="page-sub">Harness 框架、标签表、模块与负责人映射、路由表、类型与证据规则、回复 / 追问模板的只读展示；变更走 Owner 评审。</p>
      </div>
      <div class="page-actions">
        <el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
        <el-button type="primary" @click="showChange"><el-icon><Promotion /></el-icon>申请变更</el-button>
      </div>
    </div>

    <el-alert v-if="notice" type="success" show-icon :closable="true" style="margin-bottom: 14px" @close="notice = ''">{{ notice }}</el-alert>
    <el-empty v-if="loading && !config" description="正在读取规则与数据…" />
    <el-empty v-else-if="error && !config" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="config">
      <div class="kpi-grid" style="margin-bottom: 16px">
        <div class="card kpi-card"><div class="kpi-label">标签规范表</div><div class="kpi-value">{{ config.labels.length }}</div><div class="kpi-hint">类型 / 优先级 / 状态 / 模块</div></div>
        <div class="card kpi-card"><div class="kpi-label">模块与负责人映射</div><div class="kpi-value">{{ config.modules.length }}</div><div class="kpi-hint">模块不明 → 标待确认</div></div>
        <div class="card kpi-card"><div class="kpi-label">安全信号词</div><div class="kpi-value">{{ config.securitySignals.length }}</div><div class="kpi-hint">确定性预检 OR 子 Agent 判定</div></div>
        <div class="card kpi-card"><div class="kpi-label">治理红线</div><div style="margin-top: 6px; font-weight: 700; color: var(--red)">只出建议</div><div class="kpi-hint">不自动关闭 · 人工确认 · 当前本地 Skill</div></div>
      </div>

      <div class="card" style="overflow: hidden">
        <el-tabs v-model="tab" style="padding: 0 16px">
          <el-tab-pane label="Harness 框架" name="framework">
            <div style="display: flex; flex-direction: column; gap: 16px; padding-bottom: 12px">
              <div v-if="config.harness" class="framework-banner">
                <div style="display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: flex-start">
                  <div>
                    <div class="tag-row"><span class="badge badge-green">Harness 运行时</span><b class="font-display" style="font-size: 18px">{{ config.harness.name }}</b></div>
                    <p style="font-size: 12px; color: var(--muted); line-height: 1.65; margin: 6px 0 0; max-width: 760px">{{ config.harness.description }}</p>
                  </div>
                  <div class="tag-row">
                    <span v-if="config.llm" class="badge" :class="config.llm.mode === 'mock' ? 'badge-amber' : config.llm.configured ? 'badge-green' : 'badge-amber'">{{ config.llm.mode === 'mock' ? '本地 Skill 模式' : config.llm.configured ? `远端模型已配置（待接入）` : '本地 Skill 模式' }}</span>
                    <span class="badge badge-violet">5 个 Agent · 7 个 Skill</span>
                  </div>
                </div>
                <div class="loop-steps">
                  <template v-for="(s, i) in config.harness.loop" :key="s">
                    <span class="loop-step">{{ s }}</span><span v-if="i < config.harness.loop.length - 1" style="color: var(--muted); font-size: 11px">→</span>
                  </template>
                </div>
                <div class="component-grid">
                  <div v-for="c in config.harness.components" :key="c.name" class="component-item"><b>{{ c.name }}</b><span>{{ c.desc }}</span></div>
                </div>
                <div class="grid-3" style="margin-top: 12px; font-size: 11.5px; line-height: 1.65">
                  <div class="card-soft" style="padding: 10px"><b>Skill 策略：</b>{{ config.harness.skillsPolicy }}</div>
                  <div class="card-soft" style="padding: 10px"><b>失败升级：</b>{{ config.harness.failure }}</div>
                  <div class="card-soft" style="padding: 10px"><b>模型层：</b>{{ config.harness.modelLayer }}</div>
                </div>
              </div>

              <div v-if="config.framework">
                <div class="section-head"><div><h3 class="section-title" style="font-size: 15px">Agent 注册表（主 Agent 1 个 + 子 Agent 4 个）</h3><p class="section-sub">统一入口：结构化输入 → 确定性 Skill / 可选 LLM brain → 契约校验 → 失败转人工</p></div></div>
                <div class="grid-2">
                  <div v-for="a in config.framework.agents" :key="a.key" class="card-soft" style="padding: 14px">
                    <div style="display: flex; justify-content: space-between; gap: 8px">
                      <div class="tag-row"><b style="font-size: 13.5px">{{ a.name }}</b><span class="badge" :class="ownerBadge(a.owner)">{{ a.owner }}</span></div>
                      <span class="harness-chip mono">{{ a.phases.join(' + ') }}</span>
                    </div>
                    <div style="font-size: 12px; color: var(--muted); margin: 6px 0 8px">{{ a.role }}</div>
                    <div style="font-size: 11.5px; line-height: 1.7; display: flex; flex-direction: column; gap: 3px">
                      <div><b style="color: var(--muted)">输入：</b>{{ a.input }}</div>
                      <div><b style="color: var(--muted)">输出：</b>{{ a.output }}</div>
                      <div><b style="color: var(--muted)">模型：</b>{{ a.model }}</div>
                      <div><b style="color: var(--muted)">失败：</b><span style="color: var(--amber)">{{ a.fallback }}</span></div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="config.framework">
                <h3 class="section-title" style="font-size: 15px; margin-bottom: 8px">Skill 清单（3 个底座 + 4 个工具包）</h3>
                <el-table :data="config.framework.skills" size="small">
                  <el-table-column prop="name" label="Skill" min-width="130" />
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
                  <p class="section-sub">P4 · check_evidence 数据表：字段缺失项、追问模板与匹配正则（只读）</p>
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
        <b style="color: var(--ink)">数据所有权：</b>P1 维护安全信号词与白名单；P3 维护主 Agent 汇总模板与裁决规则；P4 维护分类规则、证据规则、标签 / 模块 / 负责人表与回复模板；P2 负责前端展示与后端接口完善。页面只读，任何修改都需要走变更申请与 Owner 评审。
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import type { ConfigResponse } from '../types'
import { labelBadgeClass } from '../utils'

const config = ref<ConfigResponse | null>(null)
const loading = ref(true)
const error = ref('')
const tab = ref('framework')
const notice = ref('')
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

function ownerBadge(owner: string) {
  return { P1: 'badge-green', P2: 'badge-blue', P3: 'badge-violet', P4: 'badge-teal', P5: 'badge-orange' }[owner] || 'badge-gray'
}
function showChange() {
  notice.value = '已记录变更申请（演示）：请在 PR / Issue 中说明变更原因，由对应 Owner 评审后生效。'
  setTimeout(() => (notice.value = ''), 5000)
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
onMounted(load)
</script>
