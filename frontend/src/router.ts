import { createRouter, createWebHashHistory } from 'vue-router'
import Dashboard from './pages/Dashboard.vue'
import Issues from './pages/Issues.vue'
import IssueDetail from './pages/IssueDetail.vue'
import Traces from './pages/Traces.vue'
import TraceDetail from './pages/TraceDetail.vue'
import ConfigPage from './pages/Config.vue'
import Security from './pages/Security.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Dashboard, meta: { title: '分诊总览' } },
    { path: '/issues', component: Issues, meta: { title: 'Issue 工作台' } },
    { path: '/issues/:id', component: IssueDetail, meta: { title: '分诊详情' } },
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

export default router
