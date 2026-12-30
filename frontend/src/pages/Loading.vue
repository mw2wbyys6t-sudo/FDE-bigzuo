<template>
  <div class="loading-page">
    <div class="loading-orb loading-orb-a" />
    <div class="loading-orb loading-orb-b" />
    <div class="loading-shell">
      <div class="loading-mark">
        <img src="/brand/logo.png" alt="IssuePilot" />
        <span class="loading-ring" />
      </div>
      <div class="loading-brand font-display">IssuePilot</div>
      <div class="loading-title">正在进入工作台</div>
      <div class="loading-sub-text">{{ currentText }}</div>

      <div class="loading-progress" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100">
        <div class="loading-progress-inner" :style="{ width: `${progress}%` }" />
      </div>

      <div class="loading-steps">
        <div v-for="(step, i) in steps" :key="step.key" class="loading-step" :class="{ done: step.done, active: activeIndex === i && !step.done }">
          <span class="loading-step-dot">
            <el-icon v-if="step.done" :size="11"><Check /></el-icon>
            <span v-else-if="activeIndex === i" class="loading-pulse" />
          </span>
          <span>{{ step.label }}</span>
        </div>
      </div>

      <div class="loading-flow" aria-hidden="true">
        <template v-for="(item, i) in flow" :key="item">
          <span class="loading-flow-node" :class="{ active: flowActive === i }">{{ item }}</span>
          <span v-if="i < flow.length - 1" class="loading-flow-arrow">→</span>
        </template>
      </div>

      <div class="loading-hint">数据由动态服务端实时同步 · 登录会话 {{ authState.user?.name || '维护者' }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Check } from '@element-plus/icons-vue'
import { api } from '../api'
import { authState, clearAuth, fetchMe } from '../auth'

const route = useRoute()
const router = useRouter()

const progress = ref(8)
const activeIndex = ref(0)
const flowActive = ref(0)
const steps = ref([
  { key: 'verify', label: '验证登录会话', done: false },
  { key: 'config', label: '加载工作台配置与编排规则', done: false },
  { key: 'data', label: '同步 Issue、运行轨迹与统计', done: false },
])
const flow = ['输入预检', '类型识别', '证据 ∥ 标签', '回复草稿', 'Yuyi 汇总']

const currentText = computed(() => {
  if (steps.value[0].done && !steps.value[1].done) return '正在加载工作台配置与编排规则…'
  if (steps.value[1].done && !steps.value[2].done) return '正在同步 Issue、运行轨迹与统计数据…'
  if (steps.value[2].done) return '准备就绪，即将进入工作台'
  return '正在验证登录会话…'
})

let flowTimer: ReturnType<typeof setInterval> | null = null
let alive = true

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function targetPath() {
  const to = typeof route.query.to === 'string' ? route.query.to : '/'
  return to.startsWith('/') && to !== '/login' && to !== '/loading' ? to : '/'
}

onMounted(async () => {
  flowTimer = setInterval(() => {
    flowActive.value = (flowActive.value + 1) % flow.length
  }, 420)
  const startedAt = Date.now()
  const target = targetPath()
  try {
    progress.value = 22
    const user = await fetchMe()
    if (!alive) return
    if (!user) {
      clearAuth()
      await router.replace({ path: '/login', query: { redirect: target } })
      return
    }
    steps.value[0].done = true
    activeIndex.value = 1
    progress.value = 42

    await Promise.all([api.config().catch(() => null), api.health().catch(() => null)])
    if (!alive) return
    steps.value[1].done = true
    activeIndex.value = 2
    progress.value = 70

    await Promise.all([api.stats().catch(() => null), api.issues({ pageSize: 10 }).catch(() => null)])
    if (!alive) return
    steps.value[2].done = true
    activeIndex.value = 3
    progress.value = 100

    const elapsed = Date.now() - startedAt
    if (elapsed < 1100) await sleep(1100 - elapsed)
    if (!alive) return
    await router.replace(target)
  } catch (e) {
    if (!alive) return
    await router.replace({ path: '/login', query: { redirect: target } })
  }
})

onBeforeUnmount(() => {
  alive = false
  if (flowTimer) clearInterval(flowTimer)
})
</script>

<style scoped>
.loading-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 28px;
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 12%, rgba(15, 107, 79, 0.13), transparent 34%),
    radial-gradient(circle at 84% 86%, rgba(200, 162, 74, 0.12), transparent 32%),
    var(--bg);
}
.loading-page::before {
  content: "";
  position: absolute; inset: 0;
  background-image: radial-gradient(rgba(15, 107, 79, 0.1) 1px, transparent 1px);
  background-size: 26px 26px;
  mask-image: radial-gradient(circle at 50% 45%, rgba(0,0,0,.5), transparent 68%);
  -webkit-mask-image: radial-gradient(circle at 50% 45%, rgba(0,0,0,.5), transparent 68%);
  pointer-events: none;
}
.loading-orb { position: absolute; border-radius: 50%; filter: blur(4px); pointer-events: none; animation: floatOrb 9s ease-in-out infinite; }
.loading-orb-a { width: 420px; height: 420px; right: -140px; top: -160px; background: radial-gradient(circle, rgba(15, 107, 79, 0.14), transparent 64%); }
.loading-orb-b { width: 340px; height: 340px; left: -120px; bottom: -140px; background: radial-gradient(circle, rgba(200, 162, 74, 0.12), transparent 64%); animation-delay: -3s; }
.loading-shell {
  position: relative; z-index: 1; width: min(520px, 100%);
  background: linear-gradient(180deg, #fffefb, #fffcf5);
  border: 1px solid rgba(206, 197, 177, 0.75); border-radius: 26px;
  box-shadow: 0 1px 0 rgba(255,255,255,.9) inset, 0 28px 70px -24px rgba(23, 36, 30, 0.22), 0 2px 8px rgba(23, 36, 30, 0.04);
  padding: 38px 34px 30px; text-align: center;
}
.loading-mark {
  width: 66px; height: 66px; margin: 0 auto; border-radius: 19px;
  display: grid; place-items: center; position: relative;
  background: transparent;
  box-shadow: 0 14px 28px -10px rgba(11, 53, 41, 0.35);
}
.loading-mark img { width: 100%; height: 100%; border-radius: 19px; display: block; }
.loading-ring {
  position: absolute; inset: -8px; border-radius: 25px;
  border: 1.5px solid rgba(15, 107, 79, 0.22); border-top-color: var(--green); border-right-color: rgba(200, 162, 74, 0.7);
  animation: spinRing 1.15s linear infinite;
}
.loading-brand { margin-top: 20px; font-size: 23px; font-weight: 700; letter-spacing: 0.5px; }
.loading-title { margin-top: 6px; font-size: 14px; font-weight: 600; }
.loading-sub-text { margin-top: 5px; font-size: 12px; color: var(--muted); min-height: 20px; }
.loading-progress { height: 7px; border-radius: 999px; background: var(--line-soft); overflow: hidden; margin-top: 22px; }
.loading-progress-inner {
  height: 100%; border-radius: 999px;
  background: linear-gradient(90deg, #0b5c44, #1b8f6a 55%, #d9b25a);
  transition: width 0.45s ease;
  position: relative;
}
.loading-progress-inner::after {
  content: ""; position: absolute; inset: 0;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,0.35), transparent);
  animation: progressShine 1.4s ease-in-out infinite;
}
.loading-steps { margin-top: 22px; display: flex; flex-direction: column; gap: 10px; text-align: left; }
.loading-step { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--muted); transition: color 0.2s ease; }
.loading-step.active { color: var(--ink); font-weight: 600; }
.loading-step.done { color: var(--green); }
.loading-step-dot {
  width: 18px; height: 18px; border-radius: 50%; flex: none;
  display: grid; place-items: center;
  border: 1px solid var(--line); background: var(--surface-2); color: #fff;
}
.loading-step.done .loading-step-dot { background: var(--green); border-color: var(--green); }
.loading-step.active .loading-step-dot { border-color: var(--green); background: var(--green-soft); }
.loading-pulse { width: 7px; height: 7px; border-radius: 50%; background: var(--green); animation: pulseDot 1.1s ease-in-out infinite; }
.loading-flow { margin-top: 24px; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding-top: 18px; border-top: 1px dashed var(--line); }
.loading-flow-node {
  padding: 4px 8px; border-radius: 8px; font-size: 10.5px;
  border: 1px solid var(--line); background: var(--surface-2); color: var(--muted);
  transition: all 0.25s ease;
}
.loading-flow-node.active { border-color: var(--green); background: var(--green-soft); color: var(--green-deep); font-weight: 600; }
.loading-flow-arrow { font-size: 10px; color: var(--line-strong); align-self: center; }
.loading-hint { margin-top: 18px; font-size: 11px; color: var(--muted); }

@keyframes spinRing { to { transform: rotate(360deg); } }
@keyframes progressShine { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
@keyframes pulseDot { 0%, 100% { transform: scale(1); opacity: 0.55; } 50% { transform: scale(1.45); opacity: 1; } }
@keyframes floatOrb { 0%, 100% { transform: translate3d(0, 0, 0); } 50% { transform: translate3d(0, -16px, 0); } }
@media (prefers-reduced-motion: reduce) {
  .loading-ring, .loading-progress-inner::after, .loading-pulse, .loading-orb { animation: none; }
}
</style>
