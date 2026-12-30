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
        <div v-if="authState.user" class="user-card">
          <div class="user-avatar">{{ userInitial }}</div>
          <div class="user-meta">
            <b>{{ authState.user.name }}</b>
            <span>{{ authState.user.role }} · {{ authState.user.username }}</span>
          </div>
          <button class="user-logout" type="button" title="退出登录" aria-label="退出登录" @click="logout">
            <el-icon :size="15"><SwitchButton /></el-icon>
          </button>
        </div>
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
      <div v-if="authState.user" class="mobile-account">
        <span>{{ authState.user.name }} · {{ authState.user.role }}</span>
        <button type="button" class="mobile-logout" @click="logout">退出登录</button>
      </div>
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
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { authState, logoutRequest } from '../auth'
import type { LlmInfo } from '../types'

const route = useRoute()
const router = useRouter()
const userInitial = computed(() => (authState.user?.name || authState.user?.username || '?').slice(0, 1).toUpperCase())

async function logout() {
  await logoutRequest()
  await router.replace('/login')
}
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
const apiConfigured = computed(() => llm.value?.mode === 'api' && llm.value.configured)
const modeLabel = computed(() => {
  if (!llm.value) return '检查运行模式…'
  if (isMock.value) return '本地 Skill 模式'
  return apiConfigured.value ? '远端模型（待接入）' : '本地 Skill 模式'
})
const modeBadge = computed(() => (!llm.value ? 'badge-gray' : isMock.value ? 'badge-amber' : apiConfigured.value ? 'badge-green' : 'badge-amber'))
const modeClass = computed(() => (!llm.value ? 'gray' : isMock.value ? 'amber' : apiConfigured.value ? 'green' : 'amber'))
const modeDesc = computed(() => {
  if (!llm.value) return '正在检查运行模式…'
  if (isMock.value) return '当前阶段由确定性 Skill / 规则驱动，无需 API Key；最终 LLM 由负责人接入。'
  if (apiConfigured.value) return '已填写远端模型配置；当前 tty 阶段运行路径仍为本地 Skill，最终 LLM 接入后启用。'
  return '当前 tty 阶段运行路径仍为本地 Skill；远端模型配置尚未填写，留待最终 LLM 接入。'
})
</script>
