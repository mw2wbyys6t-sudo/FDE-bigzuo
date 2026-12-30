import { createRouter, createWebHashHistory } from 'vue-router'
import Dashboard from './pages/Dashboard.vue'
import Issues from './pages/Issues.vue'
import IssueDetail from './pages/IssueDetail.vue'
import Traces from './pages/Traces.vue'
import TraceDetail from './pages/TraceDetail.vue'
import ConfigPage from './pages/Config.vue'
import Security from './pages/Security.vue'
import Login from './pages/Login.vue'
import Loading from './pages/Loading.vue'
import SharedIssue from './pages/SharedIssue.vue'
import TeamCenter from './pages/TeamCenter.vue'
import { authState } from './auth'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', component: Login, meta: { title: '登录', bare: true, public: true } },
    { path: '/loading', component: Loading, meta: { title: '正在加载', bare: true, public: true } },
    { path: '/share/:token', component: SharedIssue, meta: { title: '只读分享', bare: true, public: true } },
    { path: '/', component: Dashboard, meta: { title: '分诊总览' } },
    { path: '/issues', component: Issues, meta: { title: 'Issue 工作台' } },
    { path: '/issues/:id', component: IssueDetail, meta: { title: '分诊详情' } },
    { path: '/team', component: TeamCenter, meta: { title: '团队协作' } },
    { path: '/traces', component: Traces, meta: { title: '运行轨迹' } },
    { path: '/traces/:traceId', component: TraceDetail, meta: { title: '轨迹详情' } },
    { path: '/config', component: ConfigPage, meta: { title: '规则与数据' } },
    { path: '/security', component: Security, meta: { title: '安全中心' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.beforeEach((to) => {
  const loggedIn = Boolean(authState.token)
  if (to.meta.public) {
    if (to.path === '/login' && loggedIn) {
      const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/'
      return { path: '/loading', query: { to: redirect } }
    }
    return true
  }
  if (!loggedIn) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

// P2 · 每个路由同步浏览器标签页标题，便于多标签定位与读屏器识别当前页面。
router.afterEach((to) => {
  const pageTitle = typeof to.meta?.title === 'string' ? to.meta.title : ''
  document.title = pageTitle ? `${pageTitle} · IssuePilot` : 'IssuePilot · Vue 工作台'
})

export default router
