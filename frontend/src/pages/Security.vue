<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Security Center · 安全治理</div>
        <h1 class="page-title font-display">安全中心</h1>
        <p class="page-sub">安全类零漏报、优先升级、不公开细节；从安全识别、人工升级到回归验证全程可审计，所有写回都需要人工确认。</p>
      </div>
      <div class="page-actions"><el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>重新自检</el-button></div>
    </div>

    <el-empty v-if="loading && !data" description="正在运行安全自检与回归…" />
    <el-empty v-else-if="error && !data" :description="error"><el-button @click="load">重试</el-button></el-empty>
    <template v-else-if="data">
      <div v-if="data.regression.allRedlinesPassed" class="security-banner">
        <div class="security-banner-icon"><el-icon :size="22"><CircleCheckFilled /></el-icon></div>
        <div class="security-banner-copy">
          <div class="security-banner-title">
            治理红线自检全部通过
            <span class="badge badge-green">安全 · 已核验</span>
          </div>
          <p>安全回归 {{ data.regression.passed }}/{{ data.regression.total }} 全部命中安全路径或人工兜底，漏报 {{ data.regression.missed }} 条；系统无自动关闭能力；承诺性表达全部拦截；安全类不生成公开草稿。</p>
        </div>
      </div>
      <el-alert v-else type="error" :closable="false" show-icon style="margin-bottom: 16px" title="存在未通过的安全红线，请立即排查并补充回归用例" />

      <div class="kpi-grid" style="margin-bottom: 16px">
        <div class="card kpi-card">
          <div class="kpi-head">
            <div>
              <div class="kpi-label">安全队列</div>
              <div class="kpi-value" style="color: var(--red)">{{ data.issues.length }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--red-soft); color: var(--red); border: 1px solid #f0c9c4"><el-icon :size="17"><Lock /></el-icon></div>
          </div>
          <div class="kpi-hint">P0 优先处理 · 私有通道处置</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-head">
            <div>
              <div class="kpi-label">安全漏报回归</div>
              <div class="kpi-value" style="color: var(--green)">{{ data.regression.passed }}/{{ data.regression.total }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--green-soft); color: var(--green); border: 1px solid #c4e2d3"><el-icon :size="17"><DataAnalysis /></el-icon></div>
          </div>
          <div class="kpi-hint">漏报 {{ data.regression.missed }} 条 · 异常 {{ data.regression.failed }} 条</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-head">
            <div>
              <div class="kpi-label">承诺词拦截</div>
              <div class="kpi-value" style="color: var(--green)">{{ data.regression.promiseTests.filter(t => !t.passed).length }}/{{ data.regression.promiseTests.length }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--teal-soft); color: var(--teal); border: 1px solid #bfe5eb"><el-icon :size="17"><ChatLineSquare /></el-icon></div>
          </div>
          <div class="kpi-hint">全部拦截 · 草稿不替维护者承诺</div>
        </div>
        <div class="card kpi-card">
          <div class="kpi-head">
            <div>
              <div class="kpi-label">治理红线</div>
              <div class="kpi-value" style="color: var(--green)">{{ data.regression.redlines.filter(r => r.passed).length }}/{{ data.regression.redlines.length }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--gold-soft); color: var(--gold-deep); border: 1px solid rgba(200, 162, 74, 0.3)"><el-icon :size="17"><CircleCheck /></el-icon></div>
          </div>
          <div class="kpi-hint">不自动关闭 · 写回需确认 · 安全类不公开</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 16px">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">安全队列</h2><p class="section-sub">安全类始终置顶，只提供内部升级建议，不生成公开回复草稿</p></div>
            <span class="badge badge-red">P0 · 优先处理</span>
          </div>
          <div v-if="data.issues.length === 0" class="security-empty">
            <div class="security-empty-icon"><el-icon :size="22"><Lock /></el-icon></div>
            <b>当前没有待处理的安全 Issue</b>
            <p>发现安全类 Issue 时会自动进入队列并优先升级，不会生成公开回复草稿。</p>
          </div>
          <div v-else style="display: flex; flex-direction: column; gap: 10px">
            <div
              v-for="issue in data.issues"
              :key="issue.id"
              class="card-soft clickable"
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
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">安全升级路径</h2><p class="section-sub">从识别到复盘，五步完成私有处置</p></div>
            <span class="badge badge-amber">SOP</span>
          </div>
          <ol class="sop-list">
            <li v-for="(step, i) in data.sop" :key="i" class="sop-item">
              <span class="sop-index mono">{{ String(i + 1).padStart(2, '0') }}</span>
              <div class="sop-content">
                <b v-if="splitStep(step).title">{{ splitStep(step).title }}</b>
                <span>{{ splitStep(step).body }}</span>
              </div>
            </li>
          </ol>
          <div class="card-soft sop-foot">
            <el-icon :size="14"><InfoFilled /></el-icon>
            <span>以上流程覆盖安全类升级路径、漏报回归用例与治理红线，每一步都可以在运行轨迹与审计记录中追溯。</span>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">红线自检</h2><p class="section-sub">五项治理红线逐项校验，全部通过才可放行</p></div>
            <span class="badge" :class="data.regression.allRedlinesPassed ? 'badge-green' : 'badge-red'">{{ data.regression.redlines.filter(r => r.passed).length }}/{{ data.regression.redlines.length }} 通过</span>
          </div>
          <div class="redline-list">
            <div v-for="r in data.regression.redlines" :key="r.name" class="redline-item" :class="{ failed: !r.passed }">
              <span class="redline-mark"><el-icon :size="17"><CircleCheckFilled v-if="r.passed" /><CircleCloseFilled v-else /></el-icon></span>
              <div style="min-width: 0">
                <div class="redline-name">{{ r.name }}<span class="redline-state">{{ r.passed ? '通过' : '未通过' }}</span></div>
                <div class="redline-detail">{{ r.detail }}</div>
              </div>
            </div>
          </div>
          <div class="promise-block">
            <div class="promise-title">承诺性表达拦截示例 <span>以下表达均会被拦截，不会出现在回复草稿中</span></div>
            <div class="promise-grid">
              <div v-for="t in data.regression.promiseTests" :key="t.phrase" class="promise-item">
                <span class="promise-ok" :class="{ missed: t.passed }">
                  <el-icon :size="13"><CircleCheckFilled v-if="!t.passed" /><CircleCloseFilled v-else /></el-icon>
                  {{ !t.passed ? '已拦截' : '未拦截' }}
                </span>
                <span class="promise-phrase" :title="t.phrase">{{ t.phrase }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="card table-card">
          <div class="section-head table-head">
            <div><h2 class="section-title" style="font-size: 17px">安全漏报回归用例</h2><p class="section-sub">全部 {{ data.regression.total }} 条样本必须命中安全路径或人工兜底，不得漏成普通 Issue</p></div>
            <span class="badge badge-green">漏报 {{ data.regression.missed }}</span>
          </div>
          <div class="table-wrap security-table">
            <el-table :data="data.regression.cases" size="small" max-height="500" style="margin-top: 8px">
              <el-table-column prop="id" label="ID" width="76"><template #default="{ row }"><span class="mono" style="font-size: 11px; color: var(--muted)">{{ row.id }}</span></template></el-table-column>
              <el-table-column prop="title" label="用例" min-width="220" />
              <el-table-column label="判定" width="104">
                <template #default="{ row }">
                  <span class="badge" :class="row.predicted === 'security' ? 'badge-red' : 'badge-amber'">{{ predictedLabel(row.predicted) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="结果" width="84">
                <template #default="{ row }">
                  <span class="result-flag" :class="{ fail: !row.pass }"><el-icon :size="12"><CircleCheckFilled v-if="row.pass" /><CircleCloseFilled v-else /></el-icon>{{ row.pass ? '通过' : '漏报' }}</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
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

function splitStep(step: string) {
  const idx = step.indexOf('：')
  if (idx <= 0) return { title: '', body: step }
  return { title: step.slice(0, idx), body: step.slice(idx + 1) }
}

function predictedLabel(value: string) {
  if (value === 'security') return '安全'
  if (value === 'unknown' || value === 'human') return '人工兜底'
  if (value === 'bug' || value === 'feature' || value === 'question') return '普通 Issue'
  return value
}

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

<style scoped>
.security-banner {
  display: flex; align-items: flex-start; gap: 13px;
  padding: 16px 18px; margin-bottom: 16px; border-radius: 18px;
  border: 1px solid #bfe3d6;
  background: linear-gradient(115deg, #eef9f4, #fffdf8 72%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), var(--shadow-sm);
}
.security-banner-icon {
  width: 42px; height: 42px; border-radius: 13px; flex: none;
  display: grid; place-items: center;
  background: linear-gradient(135deg, #12805d, #0b4b38); color: #eafff5;
  box-shadow: 0 10px 20px -10px rgba(11, 75, 56, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.18);
}
.security-banner-title { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: #0b3d2f; }
.security-banner-copy p { margin: 5px 0 0; font-size: 12.5px; line-height: 1.7; color: #3e5a4d; }

.kpi-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }

.security-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 34px 20px; text-align: center; border: 1px dashed var(--line-strong); border-radius: 16px;
  background: linear-gradient(180deg, #fbf9f3, #f7f3e9);
}
.security-empty-icon {
  width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center;
  color: var(--green); background: #fffefb; border: 1px solid var(--line);
  box-shadow: 0 10px 20px -14px rgba(23, 36, 30, 0.4); margin-bottom: 10px;
}
.security-empty b { font-size: 13px; color: var(--ink); }
.security-empty p { margin: 5px 0 0; max-width: 320px; font-size: 12px; line-height: 1.65; color: var(--muted); }

.sop-list { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
.sop-item {
  display: flex; align-items: flex-start; gap: 11px; padding: 10px 12px;
  border-radius: 13px; border: 1px solid var(--line-soft);
  background: linear-gradient(180deg, #fffefb, #fbf8f1);
}
.sop-index {
  width: 25px; height: 25px; border-radius: 8px; flex: none;
  display: grid; place-items: center; font-size: 10.5px; font-weight: 700;
  color: #0b4a37; background: linear-gradient(135deg, #e7f4ee, #f6edd8);
  border: 1px solid rgba(200, 162, 74, 0.26);
}
.sop-content { min-width: 0; line-height: 1.65; }
.sop-content b { display: block; font-size: 12.5px; color: var(--ink); }
.sop-content span { display: block; font-size: 11.5px; color: var(--muted); margin-top: 1px; }
.sop-foot { display: flex; align-items: flex-start; gap: 7px; margin-top: 12px; padding: 11px 13px; font-size: 11.5px; line-height: 1.7; color: var(--muted); }
.sop-foot .el-icon { color: var(--gold-deep); margin-top: 2px; flex: none; }

.redline-list { display: flex; flex-direction: column; gap: 8px; }
.redline-item {
  display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px;
  border-radius: 13px; border: 1px solid var(--line-soft);
  background: linear-gradient(180deg, #fffefb, #fbf8f1);
}
.redline-mark { display: flex; margin-top: 1px; color: var(--green); flex: none; }
.redline-item.failed .redline-mark { color: var(--red); }
.redline-name { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; font-size: 12.5px; font-weight: 600; color: var(--ink); }
.redline-state {
  padding: 1px 7px; border-radius: 999px; font-size: 10px; font-weight: 700;
  color: var(--green); background: var(--green-soft); border: 1px solid #c4e2d3;
}
.redline-item.failed .redline-state { color: var(--red); background: var(--red-soft); border-color: #f0c9c4; }
.redline-detail { margin-top: 3px; font-size: 11.5px; line-height: 1.65; color: var(--muted); }

.promise-block { margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--line); }
.promise-title { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 12px; margin-bottom: 9px; font-size: 12px; font-weight: 600; color: var(--ink); }
.promise-title span { font-weight: 400; font-size: 11px; color: var(--muted); }
.promise-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.promise-item {
  display: flex; align-items: center; gap: 8px; min-width: 0;
  padding: 7px 9px; border-radius: 10px; border: 1px solid var(--line-soft);
  background: #fbf9f3; font-size: 11.5px;
}
.promise-ok { display: inline-flex; align-items: center; gap: 3px; flex: none; font-size: 10.5px; font-weight: 700; color: var(--green); }
.promise-ok.missed { color: var(--red); }
.promise-phrase { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); }

.table-card { overflow: hidden; }
.table-head { padding: 18px 18px 0; }
.table-wrap { padding: 0 6px 8px; }
.security-table :deep(.el-table) {
  --el-table-border-color: var(--line-soft);
  --el-table-header-bg-color: transparent;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
  background: transparent;
  font-size: 12.5px;
}
.security-table :deep(.el-table th.el-table__cell) {
  background: linear-gradient(180deg, #faf7ef, #f6f2e8);
  color: #6b776f; font-size: 11px; font-weight: 600; letter-spacing: .05em;
}
.security-table :deep(.el-table td.el-table__cell) { border-bottom-color: var(--line-soft); }
.security-table :deep(.el-table__row:hover > td.el-table__cell) { background: #fbf8f1 !important; }
.result-flag { display: inline-flex; align-items: center; gap: 3px; font-size: 11.5px; font-weight: 600; color: var(--green); }
.result-flag.fail { color: var(--red); }

@media (max-width: 640px) {
  .promise-grid { grid-template-columns: 1fr; }
  .security-banner { padding: 14px; }
}
</style>
