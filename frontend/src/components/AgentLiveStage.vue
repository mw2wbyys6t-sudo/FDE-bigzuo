<template>
  <div class="agent-stage" :class="{ live }">
    <div class="stage-head">
      <div class="stage-head-copy">
        <div class="stage-title-row">
          <h2 class="section-title">{{ live ? 'Yuyi × dak 真实运行回放' : 'Yuyi × dak 协作舞台' }}</h2>
          <span class="badge" :class="live ? 'badge-violet' : 'badge-teal'">{{ live ? '真实编排' : '交互演示' }}</span>
        </div>
        <p class="section-sub">
          <template v-if="activeRun.issueNumber">#{{ String(activeRun.issueNumber).replace(/^#/, '') }} · </template>{{ displayAgentText(activeRun.issueTitle) }}
          <span class="stage-sub-sep">·</span>{{ activeRun.routeLabel }}
        </p>
      </div>

      <div class="stage-controls">
        <div v-if="!run" class="scenario-tabs" role="tablist" aria-label="切换演示场景">
          <button
            v-for="key in scenarioKeys"
            :key="key"
            type="button"
            class="scenario-tab"
            :class="{ active: activeScenario === key }"
            role="tab"
            :aria-selected="activeScenario === key"
            @click="activeScenario = key"
          >
            <span class="scenario-dot" :class="`dot-${key}`" />
            {{ DEMO_RUNS[key].tabLabel }}
            <small>{{ DEMO_RUNS[key].tabSub }}</small>
          </button>
        </div>
        <div class="playback-controls">
          <button type="button" class="stage-ctrl primary" @click="togglePlay">
            <el-icon :size="13"><VideoPause v-if="playing" /><VideoPlay v-else /></el-icon>
            {{ playing ? '暂停' : elapsed >= TOTAL_MS ? '重播' : '继续' }}
          </button>
          <button type="button" class="stage-ctrl" title="从头回放" @click="restart">
            <el-icon :size="13"><RefreshRight /></el-icon>重播
          </button>
          <button type="button" class="stage-ctrl speed" :title="`当前速度 ${speed}x`" @click="toggleSpeed">{{ speed }}x</button>
          <button
            type="button"
            class="stage-ctrl"
            :class="{ muted: !soundEnabledState }"
            :title="soundEnabledState ? '关闭智能体执行/完成音效' : '开启智能体执行/完成音效'"
            @click="toggleSound"
          >
            <el-icon :size="13"><Bell v-if="soundEnabledState" /><Mute v-else /></el-icon>{{ soundEnabledState ? '音效' : '静音' }}
          </button>
          <button type="button" class="stage-ctrl" title="跳过动画直接查看完整结果" @click="finishNow">
            看结果
          </button>
        </div>
      </div>
    </div>

    <div class="stage-progress-row">
      <div class="stage-progress" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100">
        <div :style="{ width: `${progressPercent}%` }" />
      </div>
      <span class="stage-clock mono">{{ (elapsed / 1000).toFixed(1) }}s / {{ (TOTAL_MS / 1000).toFixed(1) }}s</span>
    </div>

    <div class="stage-body">
      <div class="stage-main">
        <!-- Yuyi 主智能体节点 -->
        <div class="yuyi-bar" :class="{ 'is-dispatch': phase === 'dispatch' }">
          <div class="yuyi-id">
            <img :src="MAIN_AGENT_ICON" alt="Yuyi" />
            <div>
              <b>Yuyi</b>
              <span><i class="live-dot" :class="{ idle: phase === 'done' }" />{{ yuyiStatus }}</span>
            </div>
          </div>
          <div class="yuyi-stream">
            <span class="yuyi-stream-label">{{ phase === 'aggregate' || phase === 'done' ? '汇总' : '思考' }}</span>
            <span class="yuyi-thought">{{ yuyiThought }}</span>
          </div>
          <div class="yuyi-meta">
            <span class="yuyi-route">{{ activeRun.routeLabel }}</span>
            <span class="yuyi-phase">{{ phaseLabel }}</span>
          </div>
        </div>

        <div v-if="phase === 'dispatch'" class="dispatch-lane">
          <div class="dispatch-lane-head">
            <span class="dispatch-pulse" />
            <span>{{ activeRun.dispatchNote || `正在向 ${activeRun.tasks.length} 个 dak 发布任务单…` }}</span>
            <span class="dispatch-dots"><i /><i /><i /></span>
          </div>
          <div class="dispatch-track">
            <div class="dispatch-origin">
              <img :src="MAIN_AGENT_ICON" alt="Yuyi" />
              <span>Yuyi 发布口</span>
            </div>
            <div class="dispatch-wire" aria-hidden="true"><i /></div>
            <div class="dispatch-packets">
              <span
                v-for="(task, idx) in activeRun.tasks"
                :key="`packet-${task.key}`"
                class="dispatch-packet"
                :class="{ skipped: task.skipped, parallel: task.parallel && !task.skipped }"
                :style="{ animationDelay: `${idx * 130}ms` }"
              >
                <span class="mono">{{ task.ticket || `DELEG-0${idx + 1}` }}</span>
                <i>→</i>
                <span>dak · {{ task.title }}</span>
                <em v-if="task.skipped">跳过</em>
                <em v-else-if="task.parallel">并行</em>
              </span>
            </div>
          </div>
        </div>

        <!-- 4 个 dak 工作卡 -->
        <div class="dak-grid">
          <div
            v-for="(task, idx) in activeRun.tasks"
            :key="`${activeRun.id}-${task.key}`"
            class="dak-card"
            :class="taskState(task, idx)"
          >
            <div
              v-if="taskState(task, idx) !== 'idle'"
              class="task-ticket"
              :class="{ skipped: task.skipped }"
              :style="{ animationDelay: `${idx * 40}ms` }"
            >
              <span class="ticket-mark">{{ task.skipped ? '跳过' : '任务单' }}</span>
              <span class="mono">{{ task.ticket || `DELEG-0${idx + 1}` }}</span>
              <span class="ticket-target">→ dak · {{ task.title }}</span>
            </div>

            <div class="dak-head">
              <img :src="SUB_AGENT_ICON" alt="dak" />
              <div class="dak-title">
                <b>{{ task.title }}</b>
                <span>{{ task.skillLabel || task.skill || 'dak 能力' }}{{ task.parallel && !task.skipped ? ' · 并行' : '' }}</span>
              </div>
              <span class="dak-status" :class="taskState(task, idx)">{{ stateLabel(taskState(task, idx)) }}</span>
            </div>

            <div class="dak-thought" :class="taskState(task, idx)">
              <template v-if="taskState(task, idx) === 'working'">
                <span class="typing-dot" />
                <span>{{ currentTaskThought(task, idx) }}</span>
              </template>
              <template v-else-if="taskState(task, idx) === 'completed'">
                <el-icon :size="12" style="color: var(--green); margin-top: 2px; flex: none"><CircleCheckFilled /></el-icon>
                <span>{{ task.summary || '已完成分析并交付产物' }}</span>
              </template>
              <template v-else-if="taskState(task, idx) === 'skipped'">
                <el-icon :size="12" style="margin-top: 2px; flex: none"><Remove /></el-icon>
                <span>按路由跳过：{{ task.skipReason || '当前类型无需执行' }}</span>
              </template>
              <template v-else-if="taskState(task, idx) === 'assigned'">
                <span>已接收任务单，等待前置依赖完成…</span>
              </template>
              <template v-else>
                <span>待命中，等待 Yuyi 发布任务…</span>
              </template>
            </div>

            <div class="dak-progress">
              <div :style="{ width: `${Math.round(taskProgress(task, idx) * 100)}%` }" />
            </div>

            <Transition name="artifact">
              <div v-if="taskState(task, idx) === 'completed' && task.artifact" class="dak-artifact">
                <div class="artifact-head">
                  <span class="artifact-icon"><el-icon :size="12"><Document /></el-icon></span>
                  <b>{{ task.artifact.title }}</b>
                  <span v-if="task.artifact.tag" class="badge" :class="task.artifact.tagClass || 'badge-green'">{{ task.artifact.tag }}</span>
                </div>
                <div class="artifact-lines">
                  <span v-for="line in task.artifact.lines" :key="line">{{ line }}</span>
                </div>
                <div v-if="task.artifact.chips?.length" class="artifact-chips">
                  <span v-for="c in task.artifact.chips" :key="c">{{ c }}</span>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <div v-if="phase === 'aggregate' || phase === 'done'" class="collect-lane">
          <span class="collect-pulse" />
          <span>dak 产出物正在汇聚至 Yuyi 汇总</span>
          <span class="collect-track" aria-hidden="true"><i /><i /><i /><i /></span>
          <span class="collect-count">{{ completedCount }}/{{ activeTasksCount }} 已交付</span>
        </div>

        <!-- Yuyi 最终产出物 -->
        <Transition name="deliverable">
          <div v-if="phase === 'aggregate' || phase === 'done'" class="deliverable">
            <div class="deliverable-head">
              <div class="deliverable-title">
                <img :src="MAIN_AGENT_ICON" alt="Yuyi" />
                <div>
                  <b>{{ activeRun.finalArtifact.title }}</b>
                  <span>Yuyi 汇总裁决 · 最终产出物</span>
                </div>
              </div>
              <span class="badge" :class="activeRun.finalArtifact.badgeClass || 'badge-violet'">{{ activeRun.finalArtifact.nextStep }}</span>
            </div>
            <p class="deliverable-summary">{{ displayAgentText(activeRun.finalArtifact.summary) }}</p>
            <div v-if="activeRun.finalArtifact.decisions?.length" class="deliverable-decisions">
              <div v-for="d in activeRun.finalArtifact.decisions" :key="d.label">
                <span>{{ d.label }}</span><b>{{ d.value }}</b>
              </div>
            </div>
            <div class="deliverable-foot">
              <span class="human-gate"><el-icon :size="12"><Lock /></el-icon>等待人工确认 · 不自动关闭 Issue · 不替维护者承诺</span>
              <span v-if="activeRun.totalMs">参考关键路径 {{ activeRun.totalMs }} ms</span>
            </div>
          </div>
        </Transition>
      </div>

      <!-- 思考与决策流 -->
      <aside class="thought-rail" aria-label="思考与决策流">
        <div class="rail-head">
          <span class="rail-dot" />
          <span>思考与决策流</span>
          <span class="rail-count">{{ visibleEvents.length }}</span>
        </div>
        <div ref="logRef" class="rail-log">
          <div v-for="ev in visibleEvents" :key="ev.id" class="log-item" :class="ev.kind">
            <div class="log-meta">
              <span class="log-agent">{{ ev.agent }}</span>
              <span class="log-time">+{{ (ev.time / 1000).toFixed(1) }}s</span>
            </div>
            <div class="log-text">{{ ev.text }}</div>
          </div>
          <div v-if="phase !== 'done'" class="log-cursor">
            <span class="typing-dot" />
            <span>{{ railHint }}</span>
          </div>
        </div>
        <div class="rail-foot">
          <span class="badge">结构化推理轨迹</span>
          <span>展示依据、工具调用与裁决过程，不暴露模型私有思维</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { DEMO_RUNS, type CollabRun, type CollabTask } from '../agentRuns'
import { MAIN_AGENT_ICON, SUB_AGENT_ICON, displayAgentText } from '../agentIdentity'
import { playTaskCompleteSound, soundEnabledState, startAgentExecutingSound, toggleSound } from '../sound'

const props = withDefaults(defineProps<{ run?: CollabRun; live?: boolean; sound?: boolean }>(), { sound: true })

type ScenarioKey = keyof typeof DEMO_RUNS
type Phase = 'plan' | 'dispatch' | 'work' | 'aggregate' | 'done'
type TaskState = 'idle' | 'assigned' | 'working' | 'completed' | 'skipped'

interface TimelineEvent {
  id: string
  time: number
  agent: string
  kind: 'plan' | 'handoff' | 'think' | 'skip' | 'artifact' | 'aggregate' | 'done'
  text: string
}

const scenarioKeys: ScenarioKey[] = ['bug', 'security', 'question']
const activeScenario = ref<ScenarioKey>('bug')
const activeRun = computed<CollabRun>(() => props.run || DEMO_RUNS[activeScenario.value])

const PLAN_MS = 1700
const DISPATCH_MS = 1500
const WORK_MS = 4800
const AGG_MS = 1800
const PLAN_END = PLAN_MS
const DISPATCH_END = PLAN_END + DISPATCH_MS
const WORK_END = DISPATCH_END + WORK_MS
const TOTAL_MS = WORK_END + AGG_MS

const elapsed = ref(0)
const playing = ref(true)
const speed = ref<1 | 2>(1)
const logRef = ref<HTMLElement | null>(null)
let rafId = 0
let lastTs = 0

function frame(ts: number) {
  if (!playing.value) return
  if (!lastTs) lastTs = ts
  const delta = (ts - lastTs) * speed.value
  lastTs = ts
  elapsed.value = Math.min(TOTAL_MS, elapsed.value + delta)
  if (elapsed.value >= TOTAL_MS) {
    playing.value = false
    lastTs = 0
    return
  }
  rafId = requestAnimationFrame(frame)
}

function startPlayback() {
  cancelAnimationFrame(rafId)
  playing.value = true
  lastTs = 0
  rafId = requestAnimationFrame(frame)
}

function pausePlayback() {
  playing.value = false
  cancelAnimationFrame(rafId)
  lastTs = 0
}

let stopExecSound: (() => void) | null = null
let lastCompletedRun = ''

function stopExecutingSound() {
  if (stopExecSound) {
    stopExecSound()
    stopExecSound = null
  }
}

function syncExecutionSound() {
  if (!props.sound || !soundEnabledState.value) {
    stopExecutingSound()
    return
  }
  const running = playing.value && phase.value !== 'done'
  if (running && !stopExecSound) stopExecSound = startAgentExecutingSound()
  if (!running) stopExecutingSound()
}

function restart() {
  pausePlayback()
  stopExecutingSound()
  lastCompletedRun = ''
  elapsed.value = 0
  nextTick(() => {
    if (logRef.value) logRef.value.scrollTop = 0
  })
  startPlayback()
}

function togglePlay() {
  if (playing.value) {
    pausePlayback()
    return
  }
  if (elapsed.value >= TOTAL_MS) elapsed.value = 0
  startPlayback()
}

function finishNow() {
  pausePlayback()
  elapsed.value = TOTAL_MS
}

function toggleSpeed() {
  speed.value = speed.value === 1 ? 2 : 1
}

const progressPercent = computed(() => Math.min(100, Math.round((elapsed.value / TOTAL_MS) * 100)))
const phase = computed<Phase>(() => {
  const e = elapsed.value
  if (e < PLAN_END) return 'plan'
  if (e < DISPATCH_END) return 'dispatch'
  if (e < WORK_END) return 'work'
  if (e < TOTAL_MS) return 'aggregate'
  return 'done'
})
const phaseLabel = computed(() => {
  const map: Record<Phase, string> = { plan: '规划与拆解', dispatch: '发布任务', work: '并行协作', aggregate: '汇总裁决', done: '协作完成' }
  return map[phase.value]
})
const yuyiStatus = computed(() => {
  const map: Record<Phase, string> = {
    plan: '理解意图与拆解任务',
    dispatch: '向 dak 发布任务单',
    work: '调度并等待 dak 回报',
    aggregate: '汇总 dak 结果并裁决',
    done: '已生成产出物 · 等待人工确认',
  }
  return map[phase.value]
})

const yuyiPlan = computed(() => {
  const list = activeRun.value.yuyiPlan.filter(Boolean)
  return list.length ? list : ['解析 Issue 内容与安全预检', '拆分委托任务并发布给 dak']
})
const yuyiAggregate = computed(() => {
  const list = activeRun.value.yuyiAggregate.filter(Boolean)
  return list.length ? list : ['收齐 dak 结果并生成最终建议']
})

const yuyiThought = computed(() => {
  const r = activeRun.value
  if (phase.value === 'plan') {
    const idx = Math.min(yuyiPlan.value.length - 1, Math.floor((elapsed.value / PLAN_MS) * yuyiPlan.value.length))
    return displayAgentText(yuyiPlan.value[idx])
  }
  if (phase.value === 'dispatch') {
    return r.dispatchNote || `正在向 ${r.tasks.length} 个 dak 发布任务单…`
  }
  if (phase.value === 'work') {
    return r.yuyiWait || '保持任务边界，等待 dak 回报结构化结论…'
  }
  if (phase.value === 'aggregate') {
    const local = elapsed.value - WORK_END
    const idx = Math.min(yuyiAggregate.value.length - 1, Math.floor((local / AGG_MS) * yuyiAggregate.value.length))
    return displayAgentText(yuyiAggregate.value[idx])
  }
  return `协作完成：已生成「${r.finalArtifact.title}」，进入${r.finalArtifact.nextStep}`
})

function taskAssignedAt(idx: number) {
  return PLAN_END + idx * 180
}
function taskStartAt(task: CollabTask) {
  return DISPATCH_END + task.start * WORK_MS
}
function taskEndAt(task: CollabTask) {
  return DISPATCH_END + task.end * WORK_MS
}
function taskState(task: CollabTask, idx: number): TaskState {
  const e = elapsed.value
  if (e < taskAssignedAt(idx)) return 'idle'
  if (task.skipped) return e >= taskAssignedAt(idx) + 260 ? 'skipped' : 'assigned'
  if (e >= taskEndAt(task)) return 'completed'
  if (e >= taskStartAt(task)) return 'working'
  return 'assigned'
}
function stateLabel(state: TaskState) {
  const map: Record<TaskState, string> = { idle: '待命', assigned: '已接单', working: '分析中', completed: '已交付', skipped: '已跳过' }
  return map[state]
}
function taskProgress(task: CollabTask, idx: number) {
  const state = taskState(task, idx)
  if (state === 'completed') return 1
  if (state !== 'working') return 0
  const start = taskStartAt(task)
  const end = taskEndAt(task)
  return Math.max(0, Math.min(1, (elapsed.value - start) / Math.max(1, end - start)))
}
function currentTaskThought(task: CollabTask, idx: number) {
  const list = task.thoughts.length ? task.thoughts : [task.summary || '正在分析…']
  const progress = taskProgress(task, idx)
  const thoughtIdx = Math.min(list.length - 1, Math.floor(progress * list.length))
  return displayAgentText(list[thoughtIdx])
}

const allEvents = computed<TimelineEvent[]>(() => {
  const r = activeRun.value
  const events: TimelineEvent[] = []
  const plan = yuyiPlan.value
  plan.forEach((text, i) => {
    events.push({
      id: `plan-${i}`,
      time: ((i + 0.3) / Math.max(1, plan.length)) * PLAN_MS * 0.9,
      agent: 'Yuyi · 规划',
      kind: 'plan',
      text: displayAgentText(text),
    })
  })
  r.tasks.forEach((task, idx) => {
    events.push({
      id: `handoff-${task.key}`,
      time: taskAssignedAt(idx) + 150,
      agent: 'Yuyi · 派发',
      kind: 'handoff',
      text: `发布任务单 ${task.ticket || `DELEG-0${idx + 1}`} → dak · ${task.title}${task.skipped ? '（按路由跳过）' : task.parallel ? '（并行组）' : ''}`,
    })
    if (task.skipped) {
      events.push({
        id: `skip-${task.key}`,
        time: DISPATCH_END + 120 + idx * 110,
        agent: `dak · ${task.title}`,
        kind: 'skip',
        text: `按路由跳过：${task.skipReason || '当前类型无需执行'}`,
      })
      return
    }
    const start = taskStartAt(task)
    const end = taskEndAt(task)
    const list = task.thoughts.length ? task.thoughts : [task.summary || '正在分析']
    list.forEach((text, j) => {
      events.push({
        id: `think-${task.key}-${j}`,
        time: start + ((j + 0.35) / Math.max(1, list.length)) * (end - start),
        agent: `dak · ${task.title}`,
        kind: 'think',
        text: displayAgentText(text),
      })
    })
    if (task.artifact) {
      events.push({
        id: `artifact-${task.key}`,
        time: end + 80,
        agent: `dak · ${task.title}`,
        kind: 'artifact',
        text: `产出物已生成：${task.artifact.title}${task.artifact.tag ? ` · ${task.artifact.tag}` : ''}`,
      })
    }
  })
  const agg = yuyiAggregate.value
  agg.forEach((text, i) => {
    events.push({
      id: `agg-${i}`,
      time: WORK_END + ((i + 0.3) / Math.max(1, agg.length)) * AGG_MS * 0.84,
      agent: 'Yuyi · 汇总',
      kind: 'aggregate',
      text: displayAgentText(text),
    })
  })
  events.push({
    id: 'done',
    time: TOTAL_MS - 120,
    agent: 'Yuyi · 裁决',
    kind: 'done',
    text: `产出物完成：${r.finalArtifact.title} · ${r.finalArtifact.nextStep}（等待人工确认）`,
  })
  return events.sort((a, b) => a.time - b.time)
})

const visibleEvents = computed(() => allEvents.value.filter((ev) => ev.time <= elapsed.value))
const activeTasksCount = computed(() => activeRun.value.tasks.filter((t) => !t.skipped).length)
const completedCount = computed(() => activeRun.value.tasks.filter((t, idx) => !t.skipped && taskState(t, idx) === 'completed').length)

const railHint = computed(() => {
  const map: Record<Phase, string> = {
    plan: 'Yuyi 正在解析 Issue 并拆分委托单…',
    dispatch: '任务单正在分发给各 dak…',
    work: 'dak 正在按各自能力分析并生成产物…',
    aggregate: 'Yuyi 正在收齐产物并汇总裁决…',
    done: '',
  }
  return map[phase.value] || ''
})

watch(
  () => visibleEvents.value.length,
  async () => {
    await nextTick()
    const el = logRef.value
    if (el && playing.value) el.scrollTop = el.scrollHeight
  },
)

watch(activeScenario, () => restart())
watch(
  () => props.run,
  () => restart(),
)
watch([playing, phase, () => props.sound, soundEnabledState], () => syncExecutionSound())
watch(phase, (next) => {
  if (next !== 'done') return
  stopExecutingSound()
  if (!props.sound) return
  const key = activeRun.value.id
  if (lastCompletedRun === key) return
  lastCompletedRun = key
  playTaskCompleteSound()
})

onMounted(() => {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    elapsed.value = TOTAL_MS
    playing.value = false
    return
  }
  startPlayback()
  syncExecutionSound()
})

onBeforeUnmount(() => {
  stopExecutingSound()
  pausePlayback()
})
</script>

<style scoped>
.agent-stage { position: relative; }
.stage-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.stage-head-copy { min-width: 0; flex: 1 1 280px; }
.stage-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.stage-sub { margin: 4px 0 0; font-size: 12px; color: var(--muted); line-height: 1.6; }
.stage-sub-sep { margin: 0 5px; color: var(--line-strong); }
.stage-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.scenario-tabs { display: inline-flex; align-items: center; gap: 3px; padding: 4px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface-2); }
.scenario-tab {
  display: inline-flex; align-items: center; gap: 5px; border: 1px solid transparent; background: transparent;
  border-radius: 9px; padding: 6px 10px; font-family: inherit; font-size: 11.5px; font-weight: 600; color: var(--muted);
  cursor: pointer; transition: all .16s ease; white-space: nowrap;
}
.scenario-tab small { font-size: 10px; font-weight: 400; color: var(--muted); }
.scenario-tab:hover { color: var(--ink); }
.scenario-tab.active { background: #fffefb; color: var(--green-deep); border-color: var(--line); box-shadow: 0 3px 8px -4px rgba(23, 36, 30, 0.25); }
.scenario-tab.active small { color: var(--muted); }
.scenario-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }
.dot-bug { background: var(--orange); }
.dot-security { background: var(--red); }
.dot-question { background: var(--teal); }
.playback-controls { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.stage-ctrl {
  display: inline-flex; align-items: center; gap: 4px; padding: 6px 10px; border-radius: 9px;
  border: 1px solid var(--line); background: linear-gradient(180deg, #fffefb, #fbf7ee);
  color: var(--ink); font-family: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer;
  transition: all .16s ease; white-space: nowrap;
}
.stage-ctrl:hover { border-color: var(--green); color: var(--green); transform: translateY(-1px); }
.stage-ctrl.primary {
  color: #fff; border-color: #0b4a37;
  background: linear-gradient(135deg, #12805d, #0b523d);
  box-shadow: 0 6px 14px -8px rgba(11, 82, 61, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.stage-ctrl.primary:hover { color: #fff; filter: brightness(1.06); }
.stage-ctrl.speed { min-width: 42px; justify-content: center; color: var(--gold-deep); border-color: rgba(200, 162, 74, 0.35); background: var(--gold-soft); }
.stage-ctrl.muted { color: var(--muted); background: var(--surface-2); }

.stage-progress-row { display: flex; align-items: center; gap: 10px; margin: 12px 0 12px; }
.stage-progress { flex: 1; height: 3px; border-radius: 999px; background: var(--line-soft); overflow: hidden; }
.stage-progress > div { height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--green), #4bb38e 62%, var(--gold)); transition: width .12s linear; }
.stage-clock { flex: none; font-size: 10px; color: var(--muted); font-variant-numeric: tabular-nums; }

.stage-body { display: grid; grid-template-columns: minmax(0, 1fr) 292px; gap: 14px; align-items: stretch; }
.stage-main { min-width: 0; }

.yuyi-bar {
  position: relative; overflow: hidden; display: flex; align-items: center; gap: 11px; flex-wrap: wrap;
  padding: 12px 14px; border-radius: 16px; margin-bottom: 12px;
  background:
    radial-gradient(circle at 88% 20%, rgba(200, 162, 74, 0.2), transparent 44%),
    linear-gradient(125deg, #0c3b2d, #092a21);
  color: #f1f7f3; border: 1px solid rgba(230, 194, 106, 0.32);
  box-shadow: 0 16px 34px -22px rgba(7, 35, 27, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.yuyi-bar.is-dispatch::after {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(100deg, transparent 28%, rgba(230, 194, 106, 0.22) 50%, transparent 72%);
  animation: yuyiSweep 1.25s linear infinite;
}
.yuyi-id { display: flex; align-items: center; gap: 9px; flex: none; position: relative; z-index: 1; }
.yuyi-id img { width: 38px; height: 38px; border-radius: 12px; flex: none; box-shadow: 0 6px 14px -6px rgba(0, 0, 0, 0.5); border: 1px solid rgba(230, 194, 106, 0.35); }
.yuyi-id b { display: block; font-size: 13.5px; line-height: 1.2; color: #fff; }
.yuyi-id span { display: flex; align-items: center; font-size: 10.5px; color: #e8cd8d; margin-top: 2px; }
.live-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #e6c26a; margin-right: 5px; animation: pulseSoft 1.4s ease-in-out infinite; flex: none; }
.live-dot.idle { background: #8fd3b6; }
.yuyi-stream {
  position: relative; z-index: 1; flex: 1 1 220px; min-width: 0;
  display: flex; align-items: flex-start; gap: 7px;
  padding: 8px 10px; border-radius: 11px;
  background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 255, 255, 0.09);
  font-size: 11.5px; line-height: 1.55; color: rgba(235, 247, 241, 0.9);
}
.yuyi-stream-label { flex: none; margin-top: 1px; padding: 1px 6px; border-radius: 6px; font-size: 9.5px; font-weight: 700; letter-spacing: .06em; color: #f0d795; background: rgba(230, 194, 106, 0.14); border: 1px solid rgba(230, 194, 106, 0.25); }
.yuyi-thought { min-width: 0; word-break: break-word; }
.yuyi-meta { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 5px; align-items: center; flex: none; }
.yuyi-route { padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 600; color: #f6e7c4; background: rgba(230, 194, 106, 0.16); border: 1px solid rgba(230, 194, 106, 0.32); }
.yuyi-phase { padding: 3px 9px; border-radius: 999px; font-size: 10.5px; color: #cfe9dd; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.1); }

.dispatch-lane {
  margin: -2px 0 13px; padding: 10px 12px; border-radius: 13px;
  border: 1px dashed rgba(200, 162, 74, 0.5);
  background: linear-gradient(120deg, rgba(246, 237, 216, 0.82), rgba(255, 254, 251, 0.72));
  animation: bannerIn .26s ease both;
}
.dispatch-lane-head { display: flex; align-items: center; gap: 7px; font-size: 11px; font-weight: 600; color: #7a5a16; }
.dispatch-pulse { width: 7px; height: 7px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 3px rgba(200, 162, 74, 0.18); animation: pulseSoft 1.1s ease-in-out infinite; flex: none; }
.dispatch-dots { display: inline-flex; gap: 3px; margin-left: auto; }
.dispatch-dots i { width: 4px; height: 4px; border-radius: 50%; background: var(--gold); animation: dotBounce 1s infinite ease-in-out; }
.dispatch-dots i:nth-child(2) { animation-delay: .15s; }
.dispatch-dots i:nth-child(3) { animation-delay: .3s; }
.dispatch-track { display: flex; align-items: center; gap: 8px; margin-top: 9px; flex-wrap: wrap; }
.dispatch-origin {
  display: inline-flex; align-items: center; gap: 5px; flex: none;
  padding: 4px 9px 4px 5px; border-radius: 999px; background: #0c3529; color: #f0d795;
  font-size: 10px; font-weight: 600; box-shadow: 0 6px 14px -8px rgba(7, 35, 27, 0.6);
}
.dispatch-origin img { width: 21px; height: 21px; border-radius: 7px; display: block; }
.dispatch-wire { position: relative; width: 46px; height: 2px; flex: none; background: linear-gradient(90deg, rgba(200, 162, 74, 0.2), rgba(200, 162, 74, 0.65)); border-radius: 999px; overflow: hidden; }
.dispatch-wire i { position: absolute; top: 50%; left: 0; width: 12px; height: 2px; margin-top: -1px; border-radius: 999px; background: linear-gradient(90deg, transparent, #fff6dc, #e6c26a); animation: wireFlow 1s linear infinite; }
.dispatch-packets { display: flex; flex-wrap: wrap; gap: 5px; }
.dispatch-packet {
  display: inline-flex; align-items: center; gap: 4px; padding: 3px 7px; border-radius: 999px;
  border: 1px solid rgba(200, 162, 74, 0.42); background: #fffefb; color: #6b4a0d;
  font-size: 9.5px; font-weight: 600; white-space: nowrap;
  box-shadow: 0 5px 10px -8px rgba(120, 86, 18, 0.5);
  animation: packetFly .5s cubic-bezier(.2, .9, .3, 1.15) both;
}
.dispatch-packet i { font-style: normal; color: var(--gold-deep); }
.dispatch-packet em { font-style: normal; margin-left: 1px; padding: 0 4px; border-radius: 999px; font-size: 8.5px; background: var(--teal-soft); color: var(--teal); }
.dispatch-packet.parallel { border-color: rgba(14, 116, 144, 0.28); }
.dispatch-packet.skipped { border-style: dashed; color: var(--muted); background: #f8f4ea; box-shadow: none; }
.dispatch-packet.skipped em { background: #ece7db; color: var(--muted); }

.collect-lane {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  margin-top: 12px; padding: 8px 11px; border-radius: 11px;
  border: 1px solid rgba(200, 162, 74, 0.34);
  background: linear-gradient(90deg, rgba(246, 242, 253, 0.85), rgba(255, 253, 248, 0.85));
  font-size: 11px; font-weight: 600; color: #5a4a1e;
  animation: bannerIn .3s ease both;
}
.collect-pulse { width: 7px; height: 7px; border-radius: 50%; background: var(--gold); box-shadow: 0 0 0 3px rgba(200, 162, 74, 0.18); animation: pulseSoft 1.2s ease-in-out infinite; flex: none; }
.collect-track { display: inline-flex; align-items: center; gap: 4px; margin-left: 2px; }
.collect-track i { width: 16px; height: 3px; border-radius: 999px; background: linear-gradient(90deg, rgba(200, 162, 74, 0.18), #d9b25a, rgba(200, 162, 74, 0.18)); background-size: 200% 100%; animation: collectFlow 1.2s linear infinite; }
.collect-track i:nth-child(2) { animation-delay: .15s; }
.collect-track i:nth-child(3) { animation-delay: .3s; }
.collect-track i:nth-child(4) { animation-delay: .45s; }
.collect-count { margin-left: auto; font-size: 10px; font-weight: 600; color: var(--muted); }

.dak-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 11px; }
.dak-card {
  position: relative; display: flex; flex-direction: column; min-height: 148px;
  padding: 14px 12px 10px; border-radius: 15px; border: 1px solid var(--line);
  background: linear-gradient(180deg, #fffefb, #fbf8f1);
  transition: border-color .3s ease, box-shadow .3s ease, background .3s ease, opacity .3s ease;
}
.dak-card.idle { opacity: .72; }
.dak-card.assigned { border-color: rgba(200, 162, 74, 0.55); box-shadow: 0 10px 22px -18px rgba(120, 86, 18, 0.5); animation: acceptPulse .5s ease; }
.dak-card.working { border-color: #9fd6c3; background: linear-gradient(180deg, #f4fbf8, #fffefb); box-shadow: 0 12px 26px -18px rgba(15, 107, 79, 0.5); }
.dak-card.completed { border-color: #c4e2d3; }
.dak-card.skipped { border-style: dashed; opacity: .64; background: #fbf9f4; }

.task-ticket {
  position: absolute; top: -12px; left: 12px; z-index: 3;
  display: inline-flex; align-items: center; gap: 5px;
  padding: 2px 8px; border-radius: 999px; font-size: 9.5px; font-weight: 700;
  color: #6b4a0d; background: linear-gradient(180deg, #fbf1d9, #f6e6c2);
  border: 1px solid rgba(200, 162, 74, 0.5);
  box-shadow: 0 6px 12px -7px rgba(120, 86, 18, 0.55);
  animation: ticketDrop .55s cubic-bezier(.2, .9, .3, 1.2) both;
  white-space: nowrap;
}
.task-ticket .ticket-mark { padding: 0 4px; border-radius: 999px; background: rgba(200, 162, 74, 0.22); color: #7a5a16; }
.task-ticket .ticket-target { color: #8a6b2c; font-weight: 500; }
.task-ticket.skipped { color: var(--muted); background: #f3efe6; border-color: var(--line-strong); box-shadow: none; }
.task-ticket.skipped .ticket-mark { background: rgba(0, 0, 0, 0.05); color: var(--muted); }
.task-ticket.skipped .ticket-target { color: var(--muted); }

.dak-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.dak-head img { width: 28px; height: 28px; border-radius: 9px; flex: none; box-shadow: 0 4px 10px -5px rgba(23, 36, 30, 0.35); }
.dak-title { min-width: 0; flex: 1; }
.dak-title b { display: block; font-size: 12.5px; color: var(--ink); line-height: 1.25; }
.dak-title span { display: block; margin-top: 1px; font-size: 10px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dak-status { flex: none; padding: 2px 7px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font-size: 9.5px; font-weight: 700; }
.dak-status.assigned { color: #7a5a16; background: var(--gold-soft); border-color: rgba(200, 162, 74, 0.32); }
.dak-status.working, .dak-status.completed { color: var(--green); background: var(--green-soft); border-color: #c4e2d3; }
.dak-status.skipped { color: var(--muted); background: #f1ede2; }

.dak-thought { display: flex; align-items: flex-start; gap: 5px; min-height: 36px; font-size: 11px; line-height: 1.58; color: var(--muted); }
.dak-thought.working { color: #2c5143; font-weight: 500; }
.dak-thought.completed { color: #365247; }
.typing-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--green); margin-top: 5px; flex: none; animation: pulseSoft 1s ease-in-out infinite; }

.dak-progress { height: 4px; border-radius: 999px; background: var(--line-soft); overflow: hidden; margin-top: 8px; }
.dak-progress > div { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #0f6b4f, #57bd99 70%, #d9b25a); transition: width .14s linear; }
.dak-card.skipped .dak-progress > div { background: var(--line-strong); }

.dak-artifact {
  position: relative; overflow: hidden;
  margin-top: 9px; padding: 8px 9px; border-radius: 11px;
  border: 1px solid var(--line-soft); background: #fffefb;
  box-shadow: 0 8px 16px -14px rgba(23, 36, 30, 0.4);
}
.dak-artifact::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: -70px; width: 60px;
  background: linear-gradient(100deg, transparent, rgba(230, 194, 106, 0.28), transparent);
  transform: skewX(-16deg); animation: deliverableShine 1.1s ease-out .1s 1; pointer-events: none;
}
.artifact-head { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.artifact-head b { font-size: 10.5px; color: var(--ink); }
.artifact-icon { display: inline-flex; color: var(--green); }
.dak-artifact .badge { font-size: 9px; padding: 1px 6px; margin-left: auto; }
.artifact-lines { display: flex; flex-direction: column; gap: 2px; margin-top: 4px; font-size: 10px; line-height: 1.5; color: var(--muted); }
.artifact-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.artifact-chips span { padding: 1px 6px; border-radius: 6px; background: var(--surface-2); border: 1px solid var(--line-soft); font-size: 9px; color: #4d5b52; }

.deliverable {
  position: relative; overflow: hidden; margin-top: 12px; padding: 13px 15px;
  border-radius: 16px; border: 1px solid rgba(200, 162, 74, 0.4);
  background: linear-gradient(120deg, #f6f2fd, #fffdf8 56%, #fbf1dd);
  box-shadow: 0 18px 34px -26px rgba(60, 40, 100, 0.45);
}
.deliverable::after {
  content: ""; position: absolute; top: 0; bottom: 0; left: -140px; width: 120px;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.7), transparent);
  transform: skewX(-18deg); animation: deliverableShine 1.5s ease-in-out .15s 1; pointer-events: none;
}
.deliverable-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.deliverable-title { display: flex; align-items: center; gap: 8px; }
.deliverable-title img { width: 30px; height: 30px; border-radius: 9px; box-shadow: 0 4px 10px -4px rgba(23, 36, 30, 0.4); }
.deliverable-title b { display: block; font-size: 13px; color: #2b2140; line-height: 1.25; }
.deliverable-title span { display: block; margin-top: 1px; font-size: 10px; color: var(--muted); }
.deliverable-summary { margin: 8px 0 0; font-size: 12px; line-height: 1.7; color: #3b3350; }
.deliverable-decisions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 9px; }
.deliverable-decisions > div { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 9px; border-radius: 9px; background: rgba(255, 255, 255, 0.66); border: 1px solid rgba(218, 205, 246, 0.7); font-size: 10.5px; }
.deliverable-decisions span { color: var(--muted); }
.deliverable-decisions b { color: #2b2140; text-align: right; }
.deliverable-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 14px; margin-top: 10px; padding-top: 8px; border-top: 1px dashed rgba(200, 162, 74, 0.32); font-size: 10.5px; color: var(--muted); }
.human-gate { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; color: #7a5a16; }

.thought-rail {
  display: flex; flex-direction: column; min-height: 0; align-self: stretch; overflow: hidden;
  border-radius: 16px; border: 1px solid rgba(230, 194, 106, 0.22);
  background:
    radial-gradient(circle at 90% 0%, rgba(126, 217, 174, 0.12), transparent 38%),
    linear-gradient(170deg, #0c3529, #08251d);
  color: #e7f4ee;
  box-shadow: 0 18px 34px -24px rgba(7, 35, 27, 0.7);
}
.rail-head { display: flex; align-items: center; gap: 8px; padding: 12px 13px; font-size: 12px; font-weight: 600; border-bottom: 1px solid rgba(255, 255, 255, 0.08); background: rgba(255, 255, 255, 0.03); }
.rail-dot { width: 7px; height: 7px; border-radius: 50%; background: #8fd3b6; box-shadow: 0 0 0 3px rgba(143, 211, 182, 0.18); animation: pulseSoft 1.4s ease-in-out infinite; flex: none; }
.rail-count { margin-left: auto; padding: 1px 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.09); color: #cfe9dd; font-size: 10px; font-weight: 600; }
.rail-log { flex: 1; overflow-y: auto; padding: 10px 11px; display: flex; flex-direction: column; gap: 7px; max-height: 420px; min-height: 160px; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.16) transparent; }
.rail-log::-webkit-scrollbar { width: 5px; }
.rail-log::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 999px; }
.log-item { padding: 7px 9px; border-radius: 10px; background: rgba(255, 255, 255, 0.045); border: 1px solid rgba(255, 255, 255, 0.06); animation: logIn .28s ease both; }
.log-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.log-agent { font-size: 9.5px; font-weight: 700; letter-spacing: .03em; color: #f0d795; }
.log-time { font-size: 9.5px; color: rgba(215, 242, 227, 0.42); font-family: "SFMono-Regular", Consolas, monospace; }
.log-text { margin-top: 2px; font-size: 11px; line-height: 1.55; color: rgba(232, 246, 238, 0.86); word-break: break-word; }
.log-item.handoff { border-color: rgba(120, 205, 225, 0.18); background: rgba(14, 116, 144, 0.12); }
.log-item.handoff .log-agent { color: #9ad9f0; }
.log-item.think { border-color: rgba(143, 211, 182, 0.14); }
.log-item.artifact { border-color: rgba(143, 211, 182, 0.22); background: rgba(143, 211, 182, 0.08); }
.log-item.artifact .log-agent { color: #8fd3b6; }
.log-item.skip { opacity: .62; }
.log-item.done { border-color: rgba(200, 162, 74, 0.36); background: rgba(200, 162, 74, 0.12); }
.log-item.done .log-agent { color: #f6e7c4; }
.log-cursor { display: flex; align-items: center; gap: 6px; padding: 3px 4px; font-size: 10.5px; color: rgba(215, 242, 227, 0.55); }
.rail-foot { display: flex; flex-direction: column; gap: 5px; margin-top: auto; padding: 9px 12px; border-top: 1px solid rgba(255, 255, 255, 0.08); font-size: 10px; line-height: 1.5; color: rgba(215, 242, 227, 0.5); }
.rail-foot .badge { align-self: flex-start; background: rgba(255, 255, 255, 0.08); color: #cfe9dd; border-color: rgba(255, 255, 255, 0.1); }

/* transitions */
.artifact-enter-active { transition: opacity .32s ease, transform .32s cubic-bezier(.2, .8, .2, 1); }
.artifact-enter-from { opacity: 0; transform: translateY(9px) scale(.96); }
.artifact-leave-active { transition: opacity .15s ease; }
.artifact-leave-to { opacity: 0; }
.deliverable-enter-active { transition: opacity .45s ease, transform .45s cubic-bezier(.2, .8, .2, 1); }
.deliverable-enter-from { opacity: 0; transform: translateY(14px) scale(.98); }
.deliverable-leave-active { transition: opacity .15s ease; }
.deliverable-leave-to { opacity: 0; }

@keyframes wireFlow { 0% { transform: translateX(-12px); } 100% { transform: translateX(56px); } }
@keyframes packetFly {
  0% { opacity: 0; transform: translate(-14px, -10px) scale(.78); }
  65% { opacity: 1; transform: translate(2px, 1px) scale(1.04); }
  100% { opacity: 1; transform: translate(0, 0) scale(1); }
}
@keyframes collectFlow { 0% { background-position: 120% 0; opacity: .45; } 50% { opacity: 1; } 100% { background-position: -120% 0; opacity: .45; } }
@keyframes ticketDrop {
  0% { opacity: 0; transform: translateY(-24px) scale(.72) rotate(-5deg); }
  62% { opacity: 1; transform: translateY(3px) scale(1.04) rotate(1.5deg); }
  100% { opacity: 1; transform: translateY(0) scale(1) rotate(0); }
}
@keyframes acceptPulse {
  0% { box-shadow: 0 0 0 0 rgba(200, 162, 74, 0.35); }
  100% { box-shadow: 0 0 0 9px rgba(200, 162, 74, 0); }
}
@keyframes yuyiSweep { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
@keyframes deliverableShine { 0% { left: -140px; } 100% { left: 115%; } }
@keyframes bannerIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
@keyframes logIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dotBounce { 0%, 80%, 100% { transform: translateY(0); opacity: .45; } 40% { transform: translateY(-4px); opacity: 1; } }

@media (max-width: 1080px) {
  .stage-body { grid-template-columns: 1fr; }
  .rail-log { max-height: 240px; }
}
@media (max-width: 720px) {
  .dak-grid { grid-template-columns: 1fr; }
  .deliverable-decisions { grid-template-columns: 1fr; }
  .stage-controls { width: 100%; justify-content: flex-start; }
  .scenario-tab small { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .task-ticket, .dispatch-lane, .dispatch-packet, .dispatch-wire i, .collect-lane, .collect-track i, .log-item, .live-dot, .rail-dot, .typing-dot, .dispatch-pulse, .dispatch-dots i, .yuyi-bar.is-dispatch::after, .deliverable::after, .dak-artifact::after { animation: none !important; }
}
</style>
