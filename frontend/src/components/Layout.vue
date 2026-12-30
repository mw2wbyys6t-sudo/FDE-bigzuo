<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">
          <el-icon :size="20"><List /></el-icon>
        </div>
        <div>
          <div class="brand-name font-display">IssuePilot</div>
          <div class="brand-sub">VUE · GO · HARNESS</div>
        </div>
      </div>

      <div class="nav-caption">工作台</div>
      <nav class="nav-list">
        <router-link
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="sidebar-link"
          :class="{ active: isActive(item) }"
        >
          <el-icon :size="17"><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
          <span v-if="item.to === '/security'" class="nav-dot" />
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <div class="mode-card">
          <div class="mode-title">
            <span class="mode-dot" :class="modeClass" />
            {{ modeLabel }}
          </div>
          <p class="mode-desc">{{ modeDesc }}</p>
          <div v-if="llm?.mode === 'api' && llm.configured" class="mode-model mono">model: {{ llm.model }}</div>
          <div v-if="storage" class="storage-line" :title="storage.persistent ? 'SQLite 持久化：重启后保留分诊结果、人工确认与审计记录' : '当前为内存存储：重启后数据不保留'">
            <el-icon :size="12"><Coin /></el-icon>
            <span>{{ storage.persistent ? `SQLite · ${storage.file || 'issuepilot.db'}` : '内存存储 · 未持久化' }}</span>
          </div>
        </div>
        <div class="owner-list">
          <div><span>编排底座 / 安全</span><b>P1</b></div>
          <div><span>设计 / 前端 / 后端</span><b>P2</b></div>
          <div><span>主 Agent / 4 子 Agent</span><b>P3 · P4</b></div>
          <div><span>测试 / 修复</span><b>P5</b></div>
        </div>
      </div>
    </aside>

    <header class="mobile-header">
      <div class="mobile-brand">
        <div class="brand-mark small"><el-icon :size="16"><List /></el-icon></div>
        <div>
          <div class="brand-name font-display" style="font-size: 17px">IssuePilot</div>
          <div class="brand-sub">Vue + Go + Harness</div>
        </div>
      </div>
      <span class="badge" :class="modeBadge">{{ modeLabel }}</span>
      <div class="mobile-nav">
        <router-link v-for="item in navItems" :key="item.to" :to="item.to" class="mobile-link" :class="{ active: isActive(item) }">
          {{ item.label }}
        </router-link>
      </div>
    </header>

    <main class="main-area">
      <div class="main-inner">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import type { LlmInfo } from '../types'

const route = useRoute()
const llm = ref<LlmInfo | null>(null)
const storage = ref<{ engine: string; persistent: boolean; file?: string } | null>(null)

const navItems = [
  { to: '/', label: '总览', icon: 'DataAnalysis', exact: true },
  { to: '/issues', label: 'Issue 工作台', icon: 'Tickets', exact: false },
  { to: '/traces', label: '运行轨迹', icon: 'Share', exact: false },
  { to: '/config', label: '规则与数据', icon: 'Setting', exact: false },
  { to: '/security', label: '安全中心', icon: 'Lock', exact: false },
]

function isActive(item: { to: string; exact: boolean }) {
  if (item.exact) return route.path === item.to
  return route.path === item.to || route.path.startsWith(item.to + '/')
}

onMounted(async () => {
  try {
    const h = await api.health()
    llm.value = h.llm
    storage.value = h.storage || null
  } catch {
    // ignore
  }
})

const isMock = computed(() => llm.value?.mode === 'mock')
const apiReady = computed(() => llm.value?.mode === 'api' && Boolean(llm.value?.configured))
const modeLabel = computed(() => (!llm.value ? '检查模型配置…' : isMock.value ? 'Mock 测试模式' : apiReady.value ? '远程大模型' : '未配置模型 API'))
const modeBadge = computed(() => (!llm.value ? 'badge-gray' : isMock.value ? 'badge-amber' : apiReady.value ? 'badge-green' : 'badge-red'))
const modeClass = computed(() => (!llm.value ? 'gray' : isMock.value ? 'amber' : apiReady.value ? 'green' : 'red'))
const modeDesc = computed(() => {
  if (!llm.value) return '正在检查模型接入方式…'
  if (isMock.value) return '确定性规则替身，仅用于自动化测试与离线演示；正式运行请配置远端 API。'
  if (apiReady.value) return '大模型调用统一走远端 OpenAI-compatible API，不在本地运行模型。'
  return '请在本地 .env 设置 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL 后重启；不会在本地加载模型，也不会静默回退。'
})
</script>
