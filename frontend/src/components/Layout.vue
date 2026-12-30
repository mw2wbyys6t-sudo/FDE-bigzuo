<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">
          <img src="/brand/logo.png" alt="IssuePilot" />
        </div>
        <div>
          <div class="brand-name font-display">IssuePilot</div>
          <div class="brand-sub">智能分诊工作台</div>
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
      </div>
    </aside>

    <header class="mobile-header">
      <div class="mobile-brand">
        <div class="brand-mark small"><img src="/brand/logo.png" alt="IssuePilot" /></div>
        <div>
          <div class="brand-name font-display" style="font-size: 17px">IssuePilot</div>
          <div class="brand-sub">智能分诊工作台</div>
        </div>
      </div>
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
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authState, logoutRequest } from '../auth'

const route = useRoute()
const router = useRouter()
const userInitial = computed(() => (authState.user?.name || authState.user?.username || '?').slice(0, 1).toUpperCase())

async function logout() {
  await logoutRequest()
  await router.replace('/login')
}

const navItems = [
  { to: '/', label: '总览', icon: 'DataAnalysis', exact: true },
  { to: '/issues', label: 'Issue 工作台', icon: 'Tickets', exact: false },
  { to: '/team', label: '团队协作', icon: 'ChatDotRound', exact: false },
  { to: '/traces', label: '运行轨迹', icon: 'Share', exact: false },
  { to: '/config', label: '规则与数据', icon: 'Setting', exact: false },
  { to: '/security', label: '安全中心', icon: 'Lock', exact: false },
]

function isActive(item: { to: string; exact: boolean }) {
  if (item.exact) return route.path === item.to
  return route.path === item.to || route.path.startsWith(item.to + '/')
}
</script>
