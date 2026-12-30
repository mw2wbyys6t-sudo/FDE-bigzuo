<template>
  <div class="card collab-card">
    <div class="section-head" style="margin-bottom: 12px">
      <div>
        <h2 class="section-title" style="font-size: 15px">团队协作</h2>
        <p class="section-sub">认领、评审与只读分享，讨论不会写到公开评论</p>
      </div>
      <span v-if="!writeAllowed" class="badge badge-amber">只读访客</span>
    </div>

    <div v-if="loading" class="collab-loading">
      <el-icon class="is-loading" :size="15"><Loading /></el-icon>
      <span>正在加载协作信息…</span>
    </div>

    <template v-else>
      <div v-if="error" class="notice warn" style="font-size: 11.5px; margin-bottom: 10px">{{ error }}</div>

      <div class="collab-block">
        <div class="collab-label">任务认领</div>
        <div v-if="assignee" class="assignee-chip">
          <span class="member-avatar" :style="{ background: assignee.color || '#0f6b4f' }">{{ initial(assignee.name) }}</span>
          <div class="assignee-info">
            <b>{{ assignee.name }} <em v-if="isMine">· 我</em></b>
            <span>{{ assignee.role }} · {{ assignee.handle }}</span>
          </div>
        </div>
        <div v-else class="assignee-chip empty">
          <span class="member-avatar ghost">?</span>
          <div class="assignee-info">
            <b>暂未认领</b>
            <span>认领后团队能知道谁在跟进</span>
          </div>
        </div>

        <div v-if="writeAllowed" class="assign-actions">
          <div class="assign-row">
            <el-button v-if="!isMine" size="small" type="primary" :loading="assignBusy" @click="claimSelf">我来认领</el-button>
            <el-button v-if="assignee" size="small" link @click="clearAssignee">取消认领</el-button>
          </div>
          <div class="assign-transfer">
            <el-select v-model="assignTarget" size="small" placeholder="转交给团队成员…" style="flex: 1; min-width: 0">
              <el-option
                v-for="m in team.filter((t) => t.username !== assignee?.username)"
                :key="m.username"
                :label="`${m.name} ${m.handle}`"
                :value="m.username"
              />
            </el-select>
            <el-button size="small" :disabled="!assignTarget || assignBusy" :loading="assignBusy" @click="transfer">转交</el-button>
          </div>
        </div>
      </div>

      <div class="collab-block">
        <div class="collab-label">只读分享</div>
        <div v-if="share" class="share-box">
          <el-input :model-value="fullShareUrl" size="small" readonly />
          <div class="share-actions">
            <el-button size="small" @click="copyShare">复制链接</el-button>
            <el-button v-if="writeAllowed" size="small" link @click="rotateShare">重新生成</el-button>
            <el-button v-if="writeAllowed" size="small" link type="danger" @click="revokeShare">取消分享</el-button>
          </div>
          <div class="share-expire">有效期至 {{ formatDateTime(share.expiresAt) }} · 访客无需登录即可只读查看</div>
        </div>
        <template v-else>
          <el-button v-if="writeAllowed" size="small" :loading="shareBusy" @click="createShare">
            <el-icon><Share /></el-icon>创建只读分享链接
          </el-button>
          <div v-else class="collab-hint">只读访客无法创建分享链接。</div>
        </template>
      </div>

      <div class="collab-block" style="margin-bottom: 0">
        <div class="collab-label">团队评审 <span class="collab-count">{{ comments.length }}</span></div>
        <div class="comment-feed">
          <div v-if="comments.length === 0" class="comment-empty">还没有团队评论，@ 同事一起评审吧。</div>
          <div v-for="c in comments" :key="c.id" class="comment-item" :class="c.kind">
            <div v-if="c.kind === 'system'" class="system-note">
              <el-icon :size="11"><Connection /></el-icon>
              <span>{{ c.text }}</span>
              <time>{{ timeAgo(c.createdAt) }}</time>
            </div>
            <template v-else>
              <div class="comment-head">
                <span class="member-avatar small" :style="{ background: c.author.color || '#0f6b4f' }">{{ initial(c.author.name) }}</span>
                <b>{{ c.author.name }}</b>
                <span class="comment-role">{{ c.author.role }}</span>
                <time>{{ timeAgo(c.createdAt) }}</time>
              </div>
              <div class="comment-text">{{ c.text }}</div>
              <div v-if="c.mentions?.length" class="comment-mentions">
                <span v-for="m in c.mentions" :key="m.handle" class="mention-chip">{{ m.handle }}</span>
              </div>
            </template>
          </div>
        </div>

        <div class="comment-compose">
          <el-input
            v-model="draft"
            type="textarea"
            :rows="2"
            maxlength="2000"
            show-word-limit
            placeholder="写下评审意见，可用 @ 提及同事…"
            :disabled="!writeAllowed || submitting"
          />
          <div class="mention-row">
            <span>@提及</span>
            <button
              v-for="m in mentionable"
              :key="m.username"
              type="button"
              class="mention-btn"
              :disabled="!writeAllowed || submitting"
              @click="insertMention(m.handle)"
            >{{ m.handle }}</button>
          </div>
          <el-button type="primary" size="small" :loading="submitting" :disabled="!writeAllowed || !draft.trim()" @click="submitComment">
            发布评论
          </el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { canWrite } from '../auth'
import type { CollabAssignee, CollabComment, Issue, ShareLink, TeamMember } from '../types'
import { formatDateTime, timeAgo } from '../utils'

const props = defineProps<{ issue: Issue }>()
const emit = defineEmits<{ (e: 'updated', issue: Issue): void }>()

const team = ref<TeamMember[]>([])
const me = ref<TeamMember | null>(null)
const comments = ref<CollabComment[]>([])
const assignee = ref<CollabAssignee | null>(null)
const share = ref<ShareLink | null>(null)
const loading = ref(true)
const error = ref('')
const draft = ref('')
const submitting = ref(false)
const assignBusy = ref(false)
const assignTarget = ref('')
const shareBusy = ref(false)

const writeAllowed = computed(() => canWrite())
const isMine = computed(() => {
  if (!assignee.value || !me.value) return false
  return assignee.value.username === me.value.username || assignee.value.handle === me.value.handle
})
const mentionable = computed(() => team.value.filter((m) => m.username !== 'viewer').slice(0, 6))
const fullShareUrl = computed(() => {
  const path = share.value?.path || ''
  if (!path) return ''
  return /^https?:\/\//i.test(path) ? path : `${window.location.origin}${path}`
})

function initial(name?: string) {
  return String(name || '?').trim().slice(0, 1).toUpperCase() || '?'
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [teamRes, snapshot] = await Promise.all([api.team(), api.issueCollab(props.issue.id)])
    team.value = snapshot.team?.length ? snapshot.team : teamRes.members
    me.value = snapshot.me || teamRes.me
    comments.value = snapshot.comments || []
    assignee.value = snapshot.assignee || props.issue.collabAssignee || null
    share.value = snapshot.share || null
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载协作信息失败'
  } finally {
    loading.value = false
  }
}

async function claimSelf() {
  if (!writeAllowed.value || assignBusy.value) return
  assignBusy.value = true
  error.value = ''
  try {
    const res = await api.assignIssue(props.issue.id, { self: true })
    assignee.value = res.issue.collabAssignee || null
    comments.value = res.comments || comments.value
    emit('updated', res.issue)
    ElMessage.success(res.message)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '认领失败'
  } finally {
    assignBusy.value = false
  }
}

async function transfer() {
  if (!writeAllowed.value || !assignTarget.value || assignBusy.value) return
  assignBusy.value = true
  error.value = ''
  try {
    const res = await api.assignIssue(props.issue.id, { username: assignTarget.value })
    assignee.value = res.issue.collabAssignee || null
    comments.value = res.comments || comments.value
    assignTarget.value = ''
    emit('updated', res.issue)
    ElMessage.success(res.message)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '转交失败'
  } finally {
    assignBusy.value = false
  }
}

async function clearAssignee() {
  if (!writeAllowed.value || assignBusy.value) return
  assignBusy.value = true
  error.value = ''
  try {
    const res = await api.assignIssue(props.issue.id, { clear: true })
    assignee.value = null
    comments.value = res.comments || comments.value
    emit('updated', res.issue)
    ElMessage.success(res.message)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '取消认领失败'
  } finally {
    assignBusy.value = false
  }
}

function insertMention(handle: string) {
  if (!writeAllowed.value) return
  const prefix = draft.value && !draft.value.endsWith(' ') ? ' ' : ''
  draft.value = `${draft.value}${prefix}${handle} `
}

async function submitComment() {
  const text = draft.value.trim()
  if (!writeAllowed.value || !text || submitting.value) return
  submitting.value = true
  error.value = ''
  try {
    const res = await api.addIssueComment(props.issue.id, text)
    comments.value = res.comments || [...comments.value, res.comment]
    draft.value = ''
    ElMessage.success(res.mentions?.length ? `评论已发布，并提及 ${res.mentions.map((m) => m.handle).join('、')}` : '评论已发布')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发布评论失败'
  } finally {
    submitting.value = false
  }
}

async function createShare() {
  if (!writeAllowed.value || shareBusy.value) return
  shareBusy.value = true
  error.value = ''
  try {
    const res = await api.createShareLink(props.issue.id)
    share.value = res.share
    ElMessage.success('只读分享链接已生成')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '创建分享链接失败'
  } finally {
    shareBusy.value = false
  }
}

async function rotateShare() {
  if (!writeAllowed.value || shareBusy.value) return
  shareBusy.value = true
  error.value = ''
  try {
    const res = await api.createShareLink(props.issue.id, true)
    share.value = res.share
    ElMessage.success('已重新生成分享链接，旧链接立即失效')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '重新生成失败'
  } finally {
    shareBusy.value = false
  }
}

async function revokeShare() {
  if (!writeAllowed.value || shareBusy.value) return
  shareBusy.value = true
  error.value = ''
  try {
    await api.revokeShareLink(props.issue.id)
    share.value = null
    ElMessage.success('已取消只读分享')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '取消分享失败'
  } finally {
    shareBusy.value = false
  }
}

async function copyShare() {
  const url = fullShareUrl.value
  if (!url) return
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
    else throw new Error('clipboard unavailable')
    ElMessage.success('分享链接已复制')
  } catch {
    ElMessage.warning('复制失败，请手动复制链接')
  }
}

watch(
  () => props.issue.id,
  () => {
    draft.value = ''
    assignTarget.value = ''
    void load()
  },
)

onMounted(load)
</script>

<style scoped>
.collab-card { padding: 16px; margin-top: 14px; }
.collab-loading { display: flex; align-items: center; gap: 7px; padding: 10px 2px; font-size: 12px; color: var(--muted); }
.collab-block { padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px dashed var(--line); }
.collab-label { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; font-size: 11px; font-weight: 700; letter-spacing: .04em; color: var(--muted); }
.collab-count { padding: 0 6px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--line-soft); color: var(--ink); font-size: 9.5px; line-height: 1.6; }
.collab-hint { font-size: 11px; color: var(--muted); line-height: 1.6; }

.member-avatar {
  width: 32px; height: 32px; border-radius: 10px; flex: none;
  display: grid; place-items: center; color: #fff; font-size: 12px; font-weight: 800;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 5px 10px -7px rgba(0, 0, 0, 0.45);
}
.member-avatar.small { width: 23px; height: 23px; border-radius: 7px; font-size: 10px; }
.member-avatar.ghost { background: var(--surface-2); color: var(--muted); border: 1px dashed var(--line-strong); box-shadow: none; }

.assignee-chip { display: flex; align-items: center; gap: 9px; padding: 9px 10px; border-radius: 12px; border: 1px solid var(--line-soft); background: linear-gradient(180deg, #fffefb, #fbf8f1); }
.assignee-chip.empty { background: var(--surface-2); }
.assignee-info { min-width: 0; }
.assignee-info b { display: block; font-size: 12px; color: var(--ink); line-height: 1.3; }
.assignee-info b em { font-style: normal; color: var(--green); font-size: 10.5px; }
.assignee-info span { display: block; margin-top: 1px; font-size: 10.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.assign-actions { margin-top: 8px; display: flex; flex-direction: column; gap: 7px; }
.assign-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.assign-transfer { display: flex; align-items: center; gap: 6px; }

.share-box { display: flex; flex-direction: column; gap: 7px; }
.share-actions { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.share-expire { font-size: 10px; color: var(--muted); line-height: 1.5; }

.comment-feed { display: flex; flex-direction: column; gap: 8px; max-height: 240px; overflow-y: auto; padding-right: 3px; margin-bottom: 10px; }
.comment-empty { padding: 12px 10px; border-radius: 11px; border: 1px dashed var(--line); background: var(--surface-2); font-size: 11.5px; color: var(--muted); text-align: center; }
.comment-item { padding: 8px 9px; border-radius: 11px; border: 1px solid var(--line-soft); background: #fffefb; }
.comment-item.system { padding: 0; border: 0; background: transparent; }
.comment-head { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 11px; }
.comment-head b { color: var(--ink); }
.comment-role { font-size: 9.5px; color: var(--muted); padding: 0 5px; border-radius: 999px; background: var(--surface-2); border: 1px solid var(--line-soft); }
.comment-head time { margin-left: auto; font-size: 9.5px; color: var(--muted); }
.comment-text { margin-top: 5px; font-size: 11.5px; line-height: 1.65; color: #2f3f36; white-space: pre-wrap; word-break: break-word; }
.comment-mentions { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.mention-chip { padding: 1px 6px; border-radius: 999px; background: var(--green-soft); color: var(--green); border: 1px solid #c4e2d3; font-size: 9.5px; font-weight: 600; }
.system-note { display: flex; align-items: flex-start; gap: 5px; padding: 5px 7px; border-radius: 9px; background: var(--surface-2); border: 1px dashed var(--line); font-size: 10.5px; line-height: 1.55; color: var(--muted); }
.system-note .el-icon { margin-top: 2px; flex: none; color: var(--green); }
.system-note time { margin-left: auto; flex: none; font-size: 9.5px; color: var(--muted); }

.comment-compose { display: flex; flex-direction: column; gap: 7px; }
.comment-compose :deep(.el-textarea__inner) { font-size: 12px; line-height: 1.65; }
.mention-row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; font-size: 10px; color: var(--muted); }
.mention-btn { border: 1px solid var(--line-soft); background: var(--surface-2); color: #4d5b52; border-radius: 999px; padding: 1px 6px; font-size: 9.5px; font-family: inherit; cursor: pointer; transition: all .14s ease; }
.mention-btn:hover:not(:disabled) { border-color: var(--green); color: var(--green); background: var(--green-soft); }
.mention-btn:disabled { opacity: .45; cursor: not-allowed; }
.comment-compose .el-button { align-self: flex-end; }
</style>
