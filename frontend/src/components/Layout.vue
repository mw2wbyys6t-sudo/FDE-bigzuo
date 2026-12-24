<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">
          <el-icon :size="20"><List /></el-icon>
        </div>
        <div>
          <div class="brand-name font-display">IssuePilot</div>
          <div class="brand-sub">VUE · GO · SKILLS</div>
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
          <div class="brand-sub">Vue + Go + Skills</div>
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
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import type { LlmInfo } from '../types'

const route = useRoute()
const llm = ref<LlmInfo | null>(null)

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
  } catch {
    // ignore
  }
})

const isMock = () => llm.value?.mode === 'mock'
const apiReady = () => llm.value?.mode === 'api' && llm.value.configured
const modeLabel = () => (!llm.value ? '检查运行模式…' : isMock() ? '本地 Skill 模式' : apiReady() ? '远端 API 测试' : 'API 测试未配置')
const modeBadge = () => (!llm.value ? 'badge-gray' : isMock() ? 'badge-amber' : apiReady() ? 'badge-green' : 'badge-red')
const modeClass = () => (!llm.value ? 'gray' : isMock() ? 'amber' : apiReady() ? 'green' : 'red')
const modeDesc = () => {
  if (!llm.value) return '正在检查模型接入方式…'
  if (isMock()) return '默认使用本地 Skill，不调用 LLM。'
  if (apiReady()) return '当前为可选 API 测试模式，主 Agent 仍使用固定规则。'
  return '本地 API 测试需要配置 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL。'
}
</script>
