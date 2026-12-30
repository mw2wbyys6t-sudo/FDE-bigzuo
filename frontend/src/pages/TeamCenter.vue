<template>
  <div>
    <div class="page-head">
      <div>
        <div class="eyebrow">Team Collaboration · 团队协作</div>
        <h1 class="page-title font-display">团队协作中心</h1>
        <p class="page-sub">查看团队成员、我认领的任务、@我的评论、只读分享链接与最近协作动态；所有评论和操作都会写入只读审计。</p>
      </div>
      <div class="page-actions">
        <span v-if="!writable" class="badge badge-amber">只读访客</span>
        <el-button :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
      </div>
    </div>

    <el-alert
      v-if="!writable"
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom: 16px"
      title="当前为只读访客账号：可以查看团队协作内容，但不能认领、评论、转交或撤销分享。"
    />

    <div v-if="loading && !data" class="card" style="padding: 46px; text-align: center; color: var(--muted)">
      <el-icon class="is-loading" :size="22"><Loading /></el-icon>
      <div style="margin-top: 8px; font-size: 12.5px">正在加载团队协作总览…</div>
    </div>
    <EmptyState v-else-if="error && !data" variant="traces" title="团队协作总览加载失败" :description="error">
      <el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>重试</el-button>
    </EmptyState>

    <template v-else-if="data">
      <div class="kpi-grid" style="margin-bottom: 16px">
        <div class="card kpi-card team-kpi">
          <div class="team-kpi-head">
            <div>
              <div class="kpi-label">我认领的 Issue</div>
              <div class="kpi-value" style="color: var(--green)">{{ data.stats.myAssignedCount }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--green-soft); color: var(--green); border: 1px solid #c4e2d3"><el-icon :size="17"><User /></el-icon></div>
          </div>
          <div class="kpi-hint">当前由我负责跟进的 Issue</div>
        </div>
        <div class="card kpi-card team-kpi">
          <div class="team-kpi-head">
            <div>
              <div class="kpi-label">@我的评论</div>
              <div class="kpi-value" style="color: var(--amber)">{{ data.stats.myMentionCount }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--amber-soft); color: var(--amber); border: 1px solid #ecd9a3"><el-icon :size="17"><ChatDotRound /></el-icon></div>
          </div>
          <div class="kpi-hint">团队评论中提及我的记录</div>
        </div>
        <div class="card kpi-card team-kpi">
          <div class="team-kpi-head">
            <div>
              <div class="kpi-label">团队评论总数</div>
              <div class="kpi-value">{{ data.stats.totalComments }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--blue-soft); color: var(--blue); border: 1px solid #c9dafb"><el-icon :size="17"><ChatLineSquare /></el-icon></div>
          </div>
          <div class="kpi-hint">内部评审评论，不会写到公开区</div>
        </div>
        <div class="card kpi-card team-kpi">
          <div class="team-kpi-head">
            <div>
              <div class="kpi-label">活跃分享链接</div>
              <div class="kpi-value" style="color: var(--violet)">{{ data.stats.activeSharesCount }}</div>
            </div>
            <div class="kpi-icon" style="background: var(--violet-soft); color: var(--violet); border: 1px solid #dacdf6"><el-icon :size="17"><Share /></el-icon></div>
          </div>
          <div class="kpi-hint">只读分享 · 待认领 {{ data.stats.unassignedCount }} 条</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 16px">
        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">团队成员</h2><p class="section-sub">认领、转交与 @ 提及均从以下成员中选择</p></div>
            <span class="badge badge-teal">{{ data.team.length }} 人</span>
          </div>
          <div class="team-grid">
            <div v-for="m in data.team" :key="m.username" class="card-soft team-member" :class="{ me: m.username === data.me.username }">
              <span class="team-avatar" :style="{ background: m.color || '#0f6b4f' }">{{ initial(m.name) }}</span>
              <div class="team-member-info">
                <b>{{ m.name }} <em v-if="m.username === data.me.username">· 我</em></b>
                <span>{{ m.role }} · {{ m.handle }}</span>
              </div>
              <span class="badge" :class="m.assignedCount ? 'badge-green' : 'badge-gray'">{{ m.assignedCount || 0 }} 个跟进</span>
            </div>
          </div>
        </div>

        <div class="card" style="padding: 18px">
          <div class="section-head">
            <div><h2 class="section-title" style="font-size: 17px">我的协作待办</h2><p class="section-sub">我认领的 Issue 与被 @ 的评论</p></div>
            <span class="badge badge-violet">{{ data.myAssigned.length + data.mentions.length }} 项</span>
          </div>
          <div v-if="data.myAssigned.length === 0 && data.mentions.length === 0" class="card-soft" style="padding: 20px; text-align: center; color: var(--muted); font-size: 12px">
            暂无协作待办。可在 Issue 详情「团队协作」中认领任务，或让同事在评论里 @ 你。
          </div>
          <div v-else class="team-todo-list">
            <div
              v-for="iss in data.myAssigned"
              :key="`a-${iss.id}`"
              class="card-soft clickable team-todo"
              role="button"
              tabindex="0"
              @click="$router.push(`/issues/${iss.id}`)"
              @keydown.enter.prevent="$router.push(`/issues/${iss.id}`)"
            >
              <span class="team-avatar small" :style="{ background: iss.collabAssignee?.color || '#0f6b4f' }">{{ initial(iss.collabAssignee?.name) }}</span>
              <div class="team-todo-main">
                <b>#{{ iss.number }} {{ iss.title }}</b>
                <span>我认领的 · {{ iss.commentCount }} 条评论{{ iss.shared ? ' · 已生成分享' : '' }}</span>
              </div>
              <span class="badge badge-green">跟进中</span>
            </div>
            <div
              v-for="m in data.mentions"
              :key="`m-${m.id}`"
              class="card-soft clickable team-todo mention"
              role="button"
              tabindex="0"
              @click="$router.push(`/issues/${m.issueId}`)"
              @keydown.enter.prevent="$router.push(`/issues/${m.issueId}`)"
            >
              <span class="team-avatar small" :style="{ background: m.author?.color || '#0f6b4f' }">{{ initial(m.author?.name) }}</span>
              <div class="team-todo-main">
                <b>{{ m.author?.name }} 在 #{{ m.issueNumber }} 提到了你</b>
                <span>{{ m.text }}</span>
              </div>
              <span class="badge badge-amber">@我</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="padding: 18px; margin-bottom: 16px">
        <div class="section-head">
          <div><h2 class="section-title" style="font-size: 17px">分享链接管理</h2><p class="section-sub">只读分享链接 7 天有效，不含团队内部评论，可复制给未登录同事查看</p></div>
          <span class="badge badge-amber">{{ data.shares.length }} 个活跃链接</span>
        </div>
        <div v-if="data.shares.length === 0" class="card-soft" style="padding: 18px; text-align: center; color: var(--muted); font-size: 12px">
          还没有活跃的只读分享链接。可在 Issue 详情的「团队协作」中创建。
        </div>
        <div v-else class="team-share-list">
          <div v-for="s in data.shares" :key="s.token" class="card-soft team-share-row">
            <div class="team-share-main">
              <b>#{{ s.issueNumber }} {{ s.issueTitle }}</b>
              <span>由 {{ s.createdBy?.name || '成员' }} 创建 · 有效期至 {{ formatDateTime(s.expiresAt) }}</span>
            </div>
            <div class="team-share-actions">
              <el-button size="small" @click="copyShare(s)">复制链接</el-button>
              <el-button size="small" @click="openShare(s)">打开只读页</el-button>
              <el-button v-if="writable" size="small" link type="danger" :loading="revoking === s.token" @click="revokeShare(s)">撤销</el-button>
            </div>
          </div>
        </div>
      </div>

      <div class="card" style="padding: 18px">
        <div class="section-head">
          <div><h2 class="section-title" style="font-size: 17px">最近协作动态</h2><p class="section-sub">团队评论与认领/转交/分享记录，完整审计可在运行轨迹页查看</p></div>
          <el-button link type="primary" @click="$router.push('/traces')">查看协作审计 →</el-button>
        </div>
        <div v-if="data.recent.length === 0" class="card-soft" style="padding: 18px; text-align: center; color: var(--muted); font-size: 12px">还没有团队协作动态。</div>
        <div v-else class="team-feed">
          <div v-for="item in data.recent" :key="item.id" class="team-feed-item" :class="item.kind">
            <template v-if="item.kind === 'system'">
              <div class="team-feed-system">
                <el-icon :size="12"><Connection /></el-icon>
                <span>{{ item.text }}</span>
                <b>#{{ item.issueNumber }} {{ item.issueTitle }}</b>
                <time>{{ timeAgo(item.createdAt) }}</time>
              </div>
            </template>
            <template v-else>
              <span class="team-avatar small" :style="{ background: item.author?.color || '#0f6b4f' }">{{ initial(item.author?.name) }}</span>
              <div class="team-feed-main">
                <div class="team-feed-head">
                  <b>{{ item.author?.name }}</b><span class="team-feed-role">{{ item.author?.role }}</span>
                  <span class="team-feed-issue" role="button" tabindex="0" @click="$router.push(`/issues/${item.issueId}`)" @keydown.enter.prevent="$router.push(`/issues/${item.issueId}`)">#{{ item.issueNumber }} {{ item.issueTitle }}</span>
                  <time>{{ timeAgo(item.createdAt) }}</time>
                </div>
                <p>{{ item.text }}</p>
                <div v-if="item.mentions?.length" class="tag-row" style="margin-top: 4px">
                  <span v-for="mn in item.mentions" :key="mn.handle" class="badge badge-green">{{ mn.handle }}</span>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { canWrite } from '../auth'
import EmptyState from '../components/EmptyState.vue'
import type { CollabOverview, CollabShareItem } from '../types'
import { formatDateTime, timeAgo } from '../utils'

const data = ref<CollabOverview | null>(null)
const loading = ref(true)
const error = ref('')
const revoking = ref('')
const writable = computed(() => canWrite())

function initial(name?: string) {
  return String(name || '?').trim().slice(0, 1).toUpperCase() || '?'
}

function shareUrl(share: CollabShareItem) {
  return /^https?:\/\//i.test(share.path) ? share.path : `${window.location.origin}${share.path}`
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    data.value = await api.collabOverview()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载团队协作总览失败'
  } finally {
    loading.value = false
  }
}

async function copyShare(share: CollabShareItem) {
  const url = shareUrl(share)
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
    else throw new Error('unavailable')
    ElMessage.success('分享链接已复制')
  } catch {
    ElMessage.warning('复制失败，请手动复制链接')
  }
}

function openShare(share: CollabShareItem) {
  window.open(shareUrl(share), '_blank', 'noopener,noreferrer')
}

async function revokeShare(share: CollabShareItem) {
  if (!writable.value || revoking.value) return
  revoking.value = share.token
  try {
    await api.revokeShareLink(share.issueId)
    ElMessage.success('分享链接已撤销')
    await load()
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '撤销分享失败')
  } finally {
    revoking.value = ''
  }
}

onMounted(load)
</script>

<style scoped>
.team-kpi { padding: 20px 20px 18px; }
.team-kpi-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.team-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.team-member { display: flex; align-items: center; gap: 9px; padding: 10px 11px; border-radius: 12px; }
.team-member.me { border-color: rgba(200, 162, 74, 0.45); background: linear-gradient(120deg, #fffaf0, #fffdf8); }
.team-avatar { width: 34px; height: 34px; border-radius: 11px; flex: none; display: grid; place-items: center; color: #fff; font-size: 12px; font-weight: 800; box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 5px 10px -7px rgba(0, 0, 0, 0.4); }
.team-avatar.small { width: 26px; height: 26px; border-radius: 8px; font-size: 10px; }
.team-member-info { min-width: 0; flex: 1; }
.team-member-info b { display: block; font-size: 12px; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.team-member-info b em { font-style: normal; color: var(--green); font-size: 10px; }
.team-member-info span { display: block; margin-top: 1px; font-size: 10px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.team-todo-list { display: flex; flex-direction: column; gap: 8px; max-height: 330px; overflow-y: auto; padding-right: 3px; }
.team-todo { display: flex; align-items: center; gap: 9px; padding: 10px 11px; border-radius: 12px; cursor: pointer; }
.team-todo.mention { border-color: rgba(200, 162, 74, 0.36); background: linear-gradient(90deg, #fffaf0, #fffdf8); }
.team-todo-main { flex: 1; min-width: 0; }
.team-todo-main b { display: block; font-size: 12px; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.team-todo-main span { display: block; margin-top: 2px; font-size: 10.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.team-share-list { display: flex; flex-direction: column; gap: 8px; }
.team-share-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 11px 12px; border-radius: 12px; }
.team-share-main { min-width: 0; flex: 1; }
.team-share-main b { display: block; font-size: 12.5px; color: var(--ink); }
.team-share-main span { display: block; margin-top: 2px; font-size: 10.5px; color: var(--muted); }
.team-share-actions { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.team-feed { display: flex; flex-direction: column; gap: 9px; }
.team-feed-item { display: flex; align-items: flex-start; gap: 9px; }
.team-feed-item.system { padding: 7px 10px; border-radius: 10px; background: var(--surface-2); border: 1px dashed var(--line); }
.team-feed-system { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; width: 100%; font-size: 11px; color: var(--muted); }
.team-feed-system .el-icon { color: var(--green); }
.team-feed-system b { color: var(--ink); font-size: 11px; }
.team-feed-system time { margin-left: auto; font-size: 10px; }
.team-feed-main { min-width: 0; flex: 1; }
.team-feed-head { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11px; color: var(--muted); }
.team-feed-head b { color: var(--ink); font-size: 11.5px; }
.team-feed-role { font-size: 9.5px; padding: 0 5px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--line-soft); }
.team-feed-issue { color: var(--green); cursor: pointer; font-weight: 600; }
.team-feed-issue:hover { text-decoration: underline; }
.team-feed-head time { margin-left: auto; font-size: 10px; }
.team-feed-main p { margin: 3px 0 0; font-size: 12px; line-height: 1.65; color: #36463d; white-space: pre-wrap; word-break: break-word; }
@media (max-width: 900px) {
  .team-grid { grid-template-columns: 1fr; }
}
</style>
