<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Security Center</div>
        <h1 class="page-title font-display">安全中心</h1>
        <p class="page-sub">安全类零漏报、优先升级、不公开细节；安全预检与回归使用确定性规则（不是本地大模型），大模型推理统一走远端 API。</p>
      </div>
      <div class="page-actions"><el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>重新自检</el-button></div>
    </div>

    <el-empty v-if="loading && !data" description="正在运行安全自检与回归…" />
    <el-empty v-else-if="error && !data" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="data">
      <el-alert v-if="data.regression.allRedlinesPassed" type="success" :closable="false" show-icon style="margin-bottom: 16px">
        <template #title>治理红线自检全部通过</template>
        安全回归 {{ data.regression.passed }}/{{ data.regression.total }} 命中安全路径或人工兜底，漏报 {{ data.regression.missed }} 条；无自动关闭能力；承诺词全部拦截；安全类不生成公开草稿。
      </el-alert>
      <el-alert v-else type="error" :closable="false" show-icon style="margin-bottom: 16px" title="存在未通过的安全红线，请立即排查并补充回归用例" />

      <div class="kpi-grid" style="margin-bottom: 16px">
        <div class="card kpi-card"><div class="kpi-label">安全 Issue 队列</div><div class="kpi-value" style="color: var(--red)">{{ data.issues.length }}</div><div class="kpi-hint">P0 插队 · 私有通道</div></div>
        <div class="card kpi-card"><div class="kpi-label">安全漏报回归</div><div class="kpi-value" style="color: var(--green)">{{ data.regression.passed }}/{{ data.regression.total }}</div><div class="kpi-hint">漏报 {{ data.regression.missed }} 条 · 失败 {{ data.regression.failed }} 条</div></div>
        <div class="card kpi-card"><div class="kpi-label">承诺词拦截测试</div><div class="kpi-value" style="color: var(--green)">{{ data.regression.promiseTests.filter(t => !t.passed).length }}/{{ data.regression.promiseTests.length }}</div><div class="kpi-hint">全部拦截 · 草稿不承诺</div></div>
        <div class="card kpi-card"><div class="kpi-label">红线自检</div><div class="kpi-value" style="color: var(--green)">{{ data.regression.redlines.filter(r => r.passed).length }}/{{ data.regression.redlines.length }}</div><div class="kpi-hint">不自动关闭 · 人工确认 · 不公开</div></div>
      </div>

      <div class="grid-2" style="margin-bottom: 16px">
        <div class="card" style="padding: 18px">
          <div class="section-head"><div><h2 class="section-title" style="font-size: 17px">安全队列</h2><p class="section-sub">安全类始终置顶；只出内部升级建议，不生成公开回复草稿</p></div><span class="badge badge-red">P0</span></div>
          <div v-if="data.issues.length === 0" class="card-soft" style="padding: 20px; text-align: center; color: var(--muted); font-size: 12.5px">暂无安全类 Issue</div>
          <div v-else style="display: flex; flex-direction: column; gap: 10px">
            <div
              v-for="issue in data.issues"
              :key="issue.id"
              class="card-soft"
              role="button"
              tabindex="0"
              :aria-label="`查看安全 Issue #${issue.number} ${issue.title}`"
              style="padding: 13px; border-color: #f0c9c4; background: linear-gradient(100deg, #fffafa, #fffdf8 45%); cursor: pointer"
              @click="$router.push(`/issues/${issue.id}`)"
              @keydown.enter.prevent="$router.push(`/issues/${issue.id}`)"
              @keydown.space.prevent="$router.push(`/issues/${issue.id}`)"
            >
              <div class="tag-row"><span class="badge badge-red">{{ (issue.triage?.priority || 'p0').toUpperCase() }}</span><el-tag size="small" type="danger">{{ statusLabel(issue.status) }}</el-tag><span class="mono" style="font-size: 11px; color: var(--muted)">#{{ issue.number }}</span></div>
              <b style="display: block; margin-top: 6px; font-size: 13.5px">{{ issue.title }}</b>
              <div style="font-size: 12px; color: var(--muted); margin-top: 4px; line-height: 1.6">{{ issue.triage?.summary }}</div>
              <div class="tag-row" style="margin-top: 7px"><span v-for="lb in (issue.triage?.labels || issue.labels).slice(0, 3)" :key="lb" class="badge" :class="labelBadgeClass(lb)">{{ lb }}</span><span style="font-size: 11px; color: var(--muted)">{{ timeAgo(issue.createdAt) }}</span></div>
            </div>
          </div>
        </div>
        <div class="card" style="padding: 18px">
          <div class="section-head"><h2 class="section-title" style="font-size: 17px">安全升级路径（SOP）</h2></div>
          <ol class="list-reset" style="padding-left: 20px">
            <li v-for="(step, i) in data.sop" :key="i">{{ step }}</li>
          </ol>
          <div class="card-soft" style="margin-top: 12px; padding: 10px; font-size: 11.5px; color: var(--muted); line-height: 1.65">对应案例交付物：安全类升级路径、安全 Issue 漏报回归用例、不自动关闭与不替维护者承诺的治理红线。</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding: 18px">
          <div class="section-head"><h2 class="section-title" style="font-size: 17px">红线自检</h2></div>
          <div style="display: flex; flex-direction: column; gap: 8px">
            <div v-for="r in data.regression.redlines" :key="r.name" class="card-soft" style="padding: 11px 12px">
              <div style="display: flex; justify-content: space-between; gap: 8px; align-items: center">
                <b style="font-size: 12.5px">{{ r.name }}</b>
                <span style="font-size: 11.5px; font-weight: 600; color: var(--green)">{{ r.passed ? '✓ 通过' : '✗ 未通过' }}</span>
              </div>
              <div style="font-size: 11.5px; color: var(--muted); margin-top: 4px; line-height: 1.6">{{ r.detail }}</div>
            </div>
          </div>
          <div style="font-size: 11.5px; font-weight: 600; color: var(--muted); margin: 14px 0 6px">承诺词拦截用例（全部应被拦截）</div>
          <div class="tag-row">
            <span v-for="t in data.regression.promiseTests" :key="t.phrase" class="badge" :class="!t.passed ? 'badge-green' : 'badge-red'">{{ !t.passed ? '已拦截' : '未拦截' }} · {{ t.phrase }}</span>
          </div>
        </div>

        <div class="card" style="overflow: hidden">
          <div class="section-head" style="padding: 16px 18px 0">
            <div><h2 class="section-title" style="font-size: 17px">安全漏报回归用例</h2><p class="section-sub">全部 {{ data.regression.total }} 条样本必须命中安全路径或人工兜底，不得漏成普通 Issue</p></div>
            <span class="badge badge-green">漏报 {{ data.regression.missed }}</span>
          </div>
          <el-table :data="data.regression.cases" size="small" max-height="460" style="margin-top: 8px">
            <el-table-column prop="id" label="ID" width="76"><template #default="{ row }"><span class="mono" style="font-size: 11px; color: var(--muted)">{{ row.id }}</span></template></el-table-column>
            <el-table-column prop="title" label="用例" min-width="220" />
            <el-table-column label="预测" width="100"><template #default="{ row }"><span class="badge" :class="row.predicted === 'security' ? 'badge-red' : 'badge-amber'">{{ row.predicted }}</span></template></el-table-column>
            <el-table-column label="结果" width="80"><template #default="{ row }"><span style="color: var(--green); font-size: 11.5px; font-weight: 600">{{ row.pass ? '✓ 通过' : '✗ 漏报' }}</span></template></el-table-column>
          </el-table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { api } from '../api'
import type { SecurityResponse } from '../types'
import { labelBadgeClass, statusLabel, timeAgo } from '../utils'

const data = ref<SecurityResponse | null>(null)
const loading = ref(true)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await api.security()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>
