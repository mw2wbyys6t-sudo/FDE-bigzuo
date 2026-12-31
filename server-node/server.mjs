// IssuePilot Node.js 20 动态服务端（零第三方依赖）。
// 提供登录认证、动态 Issue / 分诊 / 审计 API，并托管 Vue 前端静态文件。
// 线上可作为 FunctionWeb 运行；本地可直接 `node server-node/server.mjs`。

import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runTriage } from './triage.mjs'
import { providerList, getProvider, fetchAccount, fetchUserRepos, fetchRepoSnapshot, fetchRepoPulls, writeBackIssue, performIssueAction, performPullAction, publicPlatform } from './platforms.mjs'
import { llmInfo } from './llm.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname)
const PORT = Number(process.env.PORT || 8000)

const ACCOUNTS = {
  maintainer: { password: 'issuepilot123', user: { username: 'maintainer', name: '林维护', role: '维护者' } },
  security: { password: 'security123', user: { username: 'security', name: '安全值班', role: '安全负责人' } },
  viewer: { password: 'viewer123', user: { username: 'viewer', name: '访客协作', role: '只读访客' } },
}

const TEAM_MEMBERS = [
  { username: 'maintainer', handle: '@maintainer', name: '林维护', role: '维护者', color: '#0f6b4f' },
  { username: 'security', handle: '@security-oncall', name: '安全值班', role: '安全负责人', color: '#b42318' },
  { username: 'maintainer-lin', handle: '@maintainer-lin', name: '林工', role: 'API / 服务端维护者', color: '#0e7490' },
  { username: 'maintainer-yu', handle: '@maintainer-yu', name: '余工', role: 'Web 前端维护者', color: '#2563eb' },
  { username: 'maintainer-zhao', handle: '@maintainer-zhao', name: '赵工', role: '文档维护者', color: '#6d28d9' },
  { username: 'maintainer-chen', handle: '@maintainer-chen', name: '陈工', role: 'CLI 维护者', color: '#c2410c' },
  { username: 'viewer', handle: '@viewer', name: '访客协作', role: '只读访客', color: '#6b7280' },
]

function actorFromUser(user) {
  const raw = String(user?.username || '')
  const team = TEAM_MEMBERS.find((m) => m.username === raw)
  if (team) return { ...team, role: user.role || team.role }
  const login = raw.includes(':') ? raw.split(':').slice(1).join(':') : raw
  return {
    username: raw,
    handle: `@${login}`,
    name: user?.name || login || '成员',
    role: user?.role || '成员',
    color: '#0f6b4f',
  }
}

function isReadOnlyUser(user) {
  return user?.role === '只读访客'
}

function permissionsFor(user) {
  const readOnly = isReadOnlyUser(user)
  return { canWrite: !readOnly, isViewer: readOnly, role: user?.role || '成员' }
}

function seedFile() {
  const candidates = [
    process.env.SEED_FILE,
    path.join(ROOT, 'seed-data.json'),
    path.join(ROOT, '../frontend/public/demo-data.json'),
    path.join(ROOT, 'public/demo-data.json'),
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error('找不到种子数据文件，请设置 SEED_FILE 或提供 seed-data.json')
}

function publicDir() {
  const candidates = [
    process.env.FRONTEND_DIST,
    path.join(ROOT, 'public'),
    path.join(ROOT, '../frontend/dist'),
    path.join(ROOT, 'dist/public'),
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) return candidate
  }
  return ''
}

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

const seed = JSON.parse(fs.readFileSync(seedFile(), 'utf8'))
const state = {
  issues: new Map(),
  triages: new Map(),
  traces: new Map(),
  pulls: new Map(),
  discussions: new Map(),
  shareLinks: new Map(),
  audit: [],
  config: seed.config || {},
  security: seed.security || {},
}

// 启动时载入离线演示种子（Issue / 分诊 / 轨迹），保证本地 mock 与线上演示站首屏有数据。
function hydrateSeedState() {
  const issues = Array.isArray(seed.issues) ? seed.issues : []
  for (const raw of issues) {
    const issue = { ...raw }
    const embeddedTriage = issue.triage || null
    delete issue.triage
    const detail = seed.details?.[issue.id] || null
    const triage = detail?.triage || embeddedTriage || null
    const trace = detail?.trace || seed.traceDetails?.[issue.traceId]?.trace || null
    if (triage?.id) {
      state.triages.set(triage.id, triage)
      issue.triageId = triage.id
    }
    if (trace?.traceId) {
      state.traces.set(trace.traceId, trace)
      issue.traceId = trace.traceId
    }
    state.issues.set(issue.id, issue)
  }
}
hydrateSeedState()

const repoConfig = {
  connected: false,
  provider: 'github',
  providerName: 'GitHub',
  repoId: '',
  url: '',
  owner: '',
  repo: '',
  fullName: '',
  name: '',
  description: '',
  stars: 0,
  openIssues: 0,
  defaultBranch: '',
  htmlUrl: '',
  token: process.env.GITHUB_TOKEN || '',
  lastSyncedAt: '',
  labels: [],
  assignees: [],
  assigneeIds: {},
}

const sessions = new Map()
const platformReposCache = new Map()

// DeepSeek 调用限流（公开演示站防额度滥用）：每会话每小时 10 次，全站每小时 60 次。
const LLM_WINDOW_MS = 3600 * 1000
const LLM_LIMIT_SESSION = 10
const LLM_LIMIT_GLOBAL = 60
const llmTriageUsage = { global: [], bySession: new Map() }

function consumeLlmQuota(sessionKey) {
  const key = sessionKey || 'anonymous'
  const now = Date.now()
  const cutoff = now - LLM_WINDOW_MS
  llmTriageUsage.global = llmTriageUsage.global.filter((t) => t > cutoff)
  const sessionList = (llmTriageUsage.bySession.get(key) || []).filter((t) => t > cutoff)
  if (sessionList.length >= LLM_LIMIT_SESSION) {
    llmTriageUsage.bySession.set(key, sessionList)
    return { allowed: false, message: `当前会话的 DeepSeek 调用已达上限（每小时 ${LLM_LIMIT_SESSION} 次），请稍后再试。` }
  }
  if (llmTriageUsage.global.length >= LLM_LIMIT_GLOBAL) {
    return { allowed: false, message: `全站 DeepSeek 调用已达上限（每小时 ${LLM_LIMIT_GLOBAL} 次），请稍后再试。` }
  }
  sessionList.push(now)
  llmTriageUsage.bySession.set(key, sessionList)
  llmTriageUsage.global.push(now)
  return { allowed: true }
}

function nowISO() {
  return new Date().toISOString()
}

function shortId(prefix) {
  return `${prefix}_${Math.random().toString(16).slice(2, 10)}`
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex')
}


function repoStatusPayload() {
  return {
    connected: repoConfig.connected,
    provider: repoConfig.provider,
    providerName: repoConfig.providerName,
    repoId: repoConfig.repoId,
    url: repoConfig.url,
    owner: repoConfig.owner,
    repo: repoConfig.repo,
    fullName: repoConfig.fullName || (repoConfig.owner && repoConfig.repo ? `${repoConfig.owner}/${repoConfig.repo}` : ''),
    name: repoConfig.name,
    description: repoConfig.description,
    stars: repoConfig.stars,
    openIssues: repoConfig.openIssues,
    defaultBranch: repoConfig.defaultBranch,
    htmlUrl: repoConfig.htmlUrl,
    lastSyncedAt: repoConfig.lastSyncedAt,
    hasToken: Boolean(repoConfig.token),
    labelCount: repoConfig.labels.length,
    assigneeCount: repoConfig.assignees.length,
    issueCount: state.issues.size,
    pullCount: state.pulls.size,
  }
}

function detectProvider(value) {
  const raw = String(value || '').toLowerCase()
  if (raw.includes('gitlab.com')) return 'gitlab'
  if (raw.includes('gitee.com')) return 'gitee'
  if (raw.includes('github.com')) return 'github'
  return ''
}

function parseRepoInput(input, providerHint = '') {
  let raw = String(input || '').trim()
  if (!raw) throw new Error('请输入代码托管平台的仓库地址')
  raw = raw.replace(/^git@([^:]+):/i, 'https://$1/')
  raw = raw.replace(/\.git$/i, '').replace(/\/+$/, '')
  const normalized = raw.replace(/\/-\/.*$/, '')
  const provider = detectProvider(normalized) || providerHint || 'github'
  const hostMap = { github: 'github.com', gitlab: 'gitlab.com', gitee: 'gitee.com' }
  const host = hostMap[provider]
  let pathPart = ''
  const urlMatch = normalized.match(/^(?:https?:\/\/)?(?:www\.)?([^/]+)\/(.+)$/i)
  if (urlMatch) {
    pathPart = urlMatch[2]
  } else {
    const shortMatch = normalized.match(/^([A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+)$/)
    if (!shortMatch) throw new Error('仓库地址格式不正确，请填写 https://github.com/owner/repo、https://gitlab.com/group/repo 或 https://gitee.com/owner/repo')
    pathPart = shortMatch[1]
  }
  const segments = pathPart.split('/').filter(Boolean)
  if (segments.length < 2) throw new Error('仓库地址格式不正确，请填写完整仓库路径（例如 owner/repo）')
  const repo = segments[segments.length - 1]
  const owner = segments.slice(0, -1).join('/')
  const fullName = `${owner}/${repo}`
  return { provider, owner, repo, fullName, url: `https://${host}/${fullName}` }
}

async function syncRepository(target, options = {}) {
  const providerKey = options.provider || target.provider || repoConfig.provider || 'github'
  const provider = getProvider(providerKey)
  const token = options.token !== undefined ? options.token : repoConfig.token
  const snapshot = await fetchRepoSnapshot(providerKey, target, token)
  const fetched = snapshot.issues || []
  const info = snapshot.repo

  const previousIssues = options.reset ? new Map() : new Map(state.issues)
  const nextIssues = new Map()
  for (const mapped of fetched) {
    const existing = previousIssues.get(mapped.id)
    if (existing) {
      // 保留本地分诊结果、人工确认状态与已应用动作，只刷新远端字段。
      const preserved = {
        ...mapped,
        status: existing.status || mapped.status,
        labels: Array.isArray(existing.labels) && existing.labels.length ? existing.labels : mapped.labels,
        owner: existing.owner ?? mapped.owner,
        appliedActions: existing.appliedActions || [],
        triageId: existing.triageId || null,
        traceId: existing.traceId || null,
      }
      nextIssues.set(mapped.id, preserved)
    } else {
      nextIssues.set(mapped.id, mapped)
    }
  }
  state.issues = nextIssues
  if (options.reset) {
    state.triages.clear()
    state.traces.clear()
    state.audit = []
  }
  repoConfig.connected = true
  repoConfig.provider = info.provider
  repoConfig.providerName = info.providerName || provider.name
  repoConfig.repoId = info.repoId || ''
  repoConfig.url = info.htmlUrl || `https://${providerKey === 'gitlab' ? 'gitlab.com' : providerKey === 'gitee' ? 'gitee.com' : 'github.com'}/${info.fullName}`
  repoConfig.owner = info.owner
  repoConfig.repo = info.repo
  repoConfig.fullName = info.fullName
  repoConfig.name = info.fullName
  repoConfig.description = info.description || ''
  repoConfig.stars = Number(info.stars || 0)
  repoConfig.openIssues = Number(info.openIssues || 0)
  repoConfig.defaultBranch = info.defaultBranch || ''
  repoConfig.htmlUrl = info.htmlUrl || repoConfig.url
  repoConfig.labels = info.labels || []
  repoConfig.assignees = info.assignees || []
  repoConfig.assigneeIds = info.assigneeIds || {}
  repoConfig.lastSyncedAt = nowISO()
  if (options.token !== undefined) repoConfig.token = options.token
  let pulls = []
  try {
    pulls = await fetchRepoPulls(providerKey, { owner: info.owner, repo: info.repo, fullName: info.fullName, repoId: info.repoId }, token)
  } catch { /* PR 读取失败不阻断 Issue 同步 */ }
  state.pulls = new Map(pulls.map((p) => [p.id, p]))
  return { imported: fetched.length, total: nextIssues.size, pulls: pulls.length, status: repoStatusPayload() }
}

function mapLabelsForRepo(labels) {
  const repoLabels = repoConfig.labels || []
  if (repoLabels.length === 0) return [...new Set(labels)]
  const exact = new Map(repoLabels.map((l) => [l.toLowerCase(), l]))
  const aliases = {
    bug: [/^bug$/i, /defect/i, /^fix/i],
    feature: [/enhancement/i, /feature/i],
    question: [/question/i, /help/i, /support/i],
    security: [/security/i, /vulnerability/i],
    'needs-info': [/needs[- _]?info/i, /more info/i],
    'needs-confirm': [/needs[- _]?confirm/i, /triage/i],
  }
  const out = []
  for (const label of labels) {
    if (exact.has(label.toLowerCase())) {
      out.push(exact.get(label.toLowerCase()))
      continue
    }
    const patterns = aliases[label]
    if (patterns) {
      const hit = repoLabels.find((l) => patterns.some((re) => re.test(l)))
      if (hit) {
        out.push(hit)
        continue
      }
    }
    if (label.startsWith('module/')) {
      const key = label.slice(7)
      const hit = repoLabels.find((l) => l.toLowerCase().includes(key))
      if (hit) {
        out.push(hit)
        continue
      }
    }
    out.push(label)
  }
  return [...new Set(out)]
}

async function writeBackToRepo(issue, actions, triage) {
  const provider = getProvider(repoConfig.provider || 'github')
  if (!repoConfig.connected) throw new Error(`当前未接入 ${provider.name} 仓库，无法真实写回`)
  if (!repoConfig.token) throw new Error(`未配置 ${provider.name} 写回令牌：请重新授权平台账号或填写具有写权限的访问令牌`)

  let labelsToWrite = []
  let ownerToWrite = ''
  let commentBody = ''
  if (actions.includes('add_labels')) {
    labelsToWrite = mapLabelsForRepo(triage.labels || [])
  }
  if (actions.includes('assign_owner')) {
    const candidate = String(triage.owners?.[0]?.name || '').replace(/^@/, '')
    if (!candidate) throw new Error('缺少有效的负责人候选，请重新分诊或取消指派')
    if (repoConfig.assignees.length > 0 && !repoConfig.assignees.some((a) => a.toLowerCase() === candidate.toLowerCase())) {
      throw new Error(`负责人 ${candidate} 不是仓库可指派协作者；请刷新同步仓库或在 ${provider.name} 邀约该协作者后再试`)
    }
    ownerToWrite = candidate
  }
  if (actions.includes('add_comment')) {
    if (triage.type === 'security') throw new Error('安全类禁止公开评论')
    commentBody = String(triage.replyDraft?.draft_md || '').trim()
    if (!commentBody) throw new Error('没有可发布的回复草稿')
  }

  const result = await writeBackIssue({
    providerKey: repoConfig.provider || 'github',
    repoConfig,
    issue,
    labels: labelsToWrite,
    owner: ownerToWrite,
    commentBody,
  })
  if (result.htmlUrl) {
    issue.github = { ...(issue.github || {}), htmlUrl: result.htmlUrl }
  }
  return result
}

function healthPayload() {
  return {
    status: 'ok',
    mode: llmInfo().mode,
    llm: llmInfo(),
    version: '0.5.0',
    storage: { engine: 'memory', persistent: false },
    authRequired: true,
    server: 'node-dynamic',
    time: nowISO(),
  }
}

function triageSummary(triage) {
  if (!triage) return null
  return {
    id: triage.id,
    traceId: triage.traceId,
    type: triage.type,
    priority: triage.priority,
    summary: triage.summary,
    confidence: triage.confidence,
    labels: triage.labels,
    owners: triage.owners,
    security: triage.security,
    evidence: {
      status: triage.evidence?.status,
      missing: triage.evidence?.missing || [],
      missing_labels: triage.evidence?.missing_labels || [],
    },
    nextStep: triage.mainAgent?.nextStep,
    status: triage.status,
    approval: triage.approval || null,
    actions: triage.actions,
  }
}

function serializeIssue(issue) {
  const out = { ...issue }
  delete out.pre_triage
  const triage = issue.triageId ? state.triages.get(issue.triageId) : null
  out.triage = triage ? triageSummary(triage) : null
  out.commentCount = (state.discussions.get(issue.id) || []).filter((c) => c.kind === 'comment').length
  out.shared = Boolean(publicShareFor(issue.id))
  if (out.collabAssignee === undefined) out.collabAssignee = null
  return out
}

function briefIssue(issue) {
  return {
    id: issue.id,
    number: issue.number,
    title: issue.title,
    repo: issue.repo,
    status: issue.status,
    type: issue.triageId ? (state.triages.get(issue.triageId)?.type || null) : null,
    collabAssignee: issue.collabAssignee || null,
    commentCount: (state.discussions.get(issue.id) || []).filter((c) => c.kind === 'comment').length,
    shared: Boolean(publicShareFor(issue.id)),
  }
}

function buildCollabOverview(user) {
  const actor = actorFromUser(user)
  const allComments = []
  for (const [issueId, list] of state.discussions.entries()) {
    const issue = state.issues.get(issueId)
    if (!issue) continue
    for (const entry of list) {
      allComments.push({
        ...entry,
        issueId,
        issueNumber: issue.number,
        issueTitle: issue.title,
        repo: issue.repo,
      })
    }
  }
  allComments.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  const issues = [...state.issues.values()]
  const myAssigned = issues.filter((i) => i.collabAssignee && (i.collabAssignee.username === actor.username || i.collabAssignee.handle === actor.handle))
  const mentions = allComments.filter((c) => c.kind === 'comment' && (c.mentions || []).some((m) => m.username === actor.username || m.handle === actor.handle))
  const shares = []
  const now = Date.now()
  for (const rec of state.shareLinks.values()) {
    if (rec.expiresAt && rec.expiresAt < now) continue
    const issue = state.issues.get(rec.issueId)
    if (!issue) continue
    shares.push({
      token: rec.token,
      path: `/#/share/${rec.token}`,
      issueId: issue.id,
      issueNumber: issue.number,
      issueTitle: issue.title,
      createdBy: rec.createdBy,
      createdAt: rec.createdAt,
      expiresAt: new Date(rec.expiresAt).toISOString(),
    })
  }
  shares.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  const assignedCounts = new Map()
  for (const issue of issues) {
    const a = issue.collabAssignee
    if (!a) continue
    assignedCounts.set(a.username, (assignedCounts.get(a.username) || 0) + 1)
  }
  return {
    team: TEAM_MEMBERS.map((m) => ({ ...m, assignedCount: assignedCounts.get(m.username) || 0 })),
    me: actor,
    permissions: permissionsFor(user),
    stats: {
      myAssignedCount: myAssigned.length,
      myMentionCount: mentions.length,
      totalComments: allComments.filter((c) => c.kind === 'comment').length,
      activeSharesCount: shares.length,
      unassignedCount: issues.filter((i) => !i.collabAssignee).length,
    },
    myAssigned: myAssigned.map(briefIssue),
    mentions: mentions.slice(0, 12),
    recent: allComments.slice(0, 12),
    shares: shares.slice(0, 20),
  }
}

function sortedIssues(q = '', type = '', status = '', filterOptions = {}) {
  const keyword = q.toLowerCase().trim()
  const assigneeFilter = String(filterOptions.assignee || '').trim()
  const targetUsername = assigneeFilter === 'me' ? String(filterOptions.username || '').trim().toLowerCase() : assigneeFilter.toLowerCase()
  const items = []
  for (const issue of state.issues.values()) {
    const serialized = serializeIssue(issue)
    if (keyword) {
      const hay = `${serialized.number} ${serialized.title} ${serialized.body} ${serialized.author}`.toLowerCase()
      if (!hay.includes(keyword)) continue
    }
    if (assigneeFilter) {
      const owner = serialized.collabAssignee
      if (assigneeFilter === 'unassigned') {
        if (owner) continue
      } else if (assigneeFilter === 'assigned') {
        if (!owner) continue
      } else {
        if (!owner) continue
        const ownerNames = [owner.username, owner.handle].filter(Boolean).map((v) => String(v).toLowerCase())
        if (!ownerNames.includes(targetUsername)) continue
      }
    }
    const triage = serialized.triage
    const isSecurity = triage?.type === 'security'
    if (type && type !== 'all') {
      if (type === 'security') {
        if (!isSecurity) continue
      } else if (!isSecurity && triage?.type !== type) {
        continue
      }
    }
    if (!isSecurity && status && status !== 'all' && serialized.status !== status) continue
    items.push(serialized)
  }
  items.sort((a, b) => {
    const sa = a.triage?.type === 'security' ? 1 : 0
    const sb = b.triage?.type === 'security' ? 1 : 0
    if (sa !== sb) return sb - sa
    return Number(b.number || 0) - Number(a.number || 0)
  })
  return items
}

function computeStats(user = null) {
  const items = sortedIssues('', '', '')
  const counts = { total: items.length, pending: 0, awaitingReview: 0, security: 0, humanQueue: 0, approved: 0 }
  const typeCounts = { bug: 0, feature: 0, question: 0, security: 0, unknown: 0 }
  const securityQueue = []
  const humanQueue = []
  for (const item of items) {
    if (item.status === 'pending') counts.pending++
    else if (item.status === 'triaged' || item.status === 'security_escalated') counts.awaitingReview++
    else if (item.status === 'approved') counts.approved++
    else if (item.status === 'human_queue') {
      counts.humanQueue++
      humanQueue.push(item)
    }
    const t = item.triage?.type
    if (t && typeCounts[t] !== undefined) typeCounts[t]++
    if (t === 'security') {
      counts.security++
      securityQueue.push(item)
    }
  }
  const colors = { bug: '#c2410c', feature: '#2563eb', question: '#0e7490', security: '#b42318', unknown: '#9a6700' }
  const names = { bug: '缺陷 bug', feature: '需求 feature', question: '提问 question', security: '安全 security', unknown: '待人工 unknown' }
  const typeDistribution = ['bug', 'feature', 'question', 'security', 'unknown'].map((k) => ({
    type: k, name: names[k], value: typeCounts[k], color: colors[k],
  }))
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const trend = []
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(today.getTime() - offset * 86400000)
    let issues = 0
    let security = 0
    for (const item of items) {
      const created = new Date(item.createdAt)
      if (Number.isNaN(created.getTime())) continue
      const d = new Date(created)
      d.setUTCHours(0, 0, 0, 0)
      if (d.getTime() === day.getTime()) {
        issues++
        if (item.triage?.type === 'security') security++
      }
    }
    trend.push({ date: `${String(day.getUTCMonth() + 1).padStart(2, '0')}-${String(day.getUTCDate()).padStart(2, '0')}`, issues, security })
  }
  const traces = [...state.traces.values()]
  const avgTriageMs = traces.length ? Math.round(traces.reduce((s, t) => s + Number(t.durationMs || 0), 0) / traces.length) : 0
  const activity = [...state.audit].reverse().slice(0, 10).map((item) => ({ ...item, summary: `${item.agentTitle || item.agent} · ${item.action}` }))
  const agentDefs = [
    ['main_plan', '主 Agent · 入口与汇总', 'P3'],
    ['type_triage', '子 Agent 1 · 类型识别', 'P4'],
    ['evidence_check', '子 Agent 2 · 证据核查', 'P4'],
    ['label_owner', '子 Agent 3 · 标签负责人', 'P4'],
    ['reply_draft', '子 Agent 4 · 回复草稿', 'P4'],
    ['router', '编排底座 · 路由 / 契约 / 审计', 'P1'],
  ]
  const agentHealth = agentDefs.map(([key, name, owner]) => {
    let sum = 0
    let runs = 0
    for (const trace of traces) {
      for (const ev of trace.events || []) {
        if (ev.agent === key) {
          sum += Number(ev.durationMs || 0)
          runs++
        }
      }
    }
    return { key, name, owner, status: 'healthy', avgMs: runs ? Math.round(sum / runs) : 0, runs }
  })
  return {
    counts,
    avgTriageMs,
    typeDistribution,
    trend,
    recentActivity: activity,
    agentHealth,
    securityQueue: securityQueue.slice(0, 4),
    humanQueue: humanQueue.slice(0, 4),
    llm: llmInfo(),
    collab: user ? buildCollabOverview(user) : null,
    generatedAt: nowISO(),
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 1024 * 1024) {
        reject(new Error('请求体过大'))
        req.destroy()
        return
      }
      raw += chunk
    })
    req.on('end', () => resolve(raw))
    req.on('error', reject)
  })
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  })
  res.end(body)
}

function bearer(req) {
  const header = req.headers.authorization || ''
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
}

function currentSession(req) {
  const token = bearer(req)
  if (!token) return null
  const session = sessions.get(token)
  if (!session) return null
  if (session.expires < Date.now()) {
    sessions.delete(token)
    platformReposCache.delete(token)
    return null
  }
  return session
}

function currentUser(req) {
  return currentSession(req)?.user || null
}

function ensureDiscussion(issueId) {
  if (!state.discussions.has(issueId)) state.discussions.set(issueId, [])
  return state.discussions.get(issueId)
}

function pushSystemNote(issueId, actor, text) {
  const list = ensureDiscussion(issueId)
  list.push({
    id: shortId('note'),
    kind: 'system',
    author: actor,
    text: String(text || ''),
    mentions: [],
    createdAt: nowISO(),
  })
}

function publicShareFor(issueId) {
  for (const record of state.shareLinks.values()) {
    if (record.issueId !== issueId) continue
    if (record.expiresAt && record.expiresAt < Date.now()) {
      state.shareLinks.delete(record.token)
      continue
    }
    return {
      token: record.token,
      path: `/#/share/${record.token}`,
      createdAt: record.createdAt,
      expiresAt: new Date(record.expiresAt).toISOString(),
      createdBy: record.createdBy,
    }
  }
  return null
}

function denyReadOnly(res, user) {
  if (!isReadOnlyUser(user)) return false
  sendJson(res, 403, { detail: '当前为只读访客账号，仅可查看，不能执行写操作。' })
  return true
}

function saveAudit(items) {
  for (const item of items) state.audit.push(item)
}

function parsePagination(pageStr, sizeStr) {
  let page = 1
  const p = Number.parseInt(pageStr || '', 10)
  if (Number.isFinite(p) && p > 0) page = p
  let pageSize = 0
  const s = Number.parseInt(sizeStr || '', 10)
  if (Number.isFinite(s) && s > 0) pageSize = Math.min(s, 100)
  return { page, pageSize }
}

function serializeTraceWithAudit(trace) {
  if (!trace) return null
  const audit = state.audit.filter((a) => a.traceId === trace.traceId)
  const merged = [...new Map([...(trace.audit || []), ...audit].map((a) => [a.id, a])).values()]
  return { ...trace, audit: merged }
}

function traceSummary(trace) {
  const issue = state.issues.get(trace.issueId)
  const agents = new Set()
  for (const ev of trace.events || []) {
    if (ev.status === 'skipped') continue
    if (ev.agent === 'main_plan' || ev.agent === 'main_aggregate') agents.add('main')
    else if (['type_triage', 'evidence_check', 'label_owner', 'reply_draft'].includes(ev.agent)) agents.add(ev.agent)
  }
  return {
    traceId: trace.traceId,
    issueId: trace.issueId,
    issueNumber: trace.issueNumber,
    issueTitle: trace.issueTitle,
    type: trace.type,
    status: trace.status,
    startedAt: trace.startedAt,
    durationMs: trace.durationMs,
    eventCount: trace.eventCount || (trace.events || []).length,
    agentCount: agents.size,
    issueStatus: issue?.status || '—',
  }
}

async function handleApi(req, res, url) {
  const pathname = url.pathname
  const method = req.method || 'GET'

  if (method === 'GET' && pathname === '/api/health') return sendJson(res, 200, healthPayload())
  if (method === 'GET' && pathname === '/api/ready') return sendJson(res, 200, { status: 'ready', mode: llmInfo().mode, llm: llmInfo() })
  if (method === 'GET' && pathname === '/api/auth/providers') return sendJson(res, 200, { providers: providerList() })
  if (method === 'POST' && pathname === '/api/auth/login') {
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const username = String(payload.username || '').trim()
    const password = String(payload.password || '')
    if (!username || !password) return sendJson(res, 400, { detail: '请输入用户名和密码' })
    const account = ACCOUNTS[username.toLowerCase()]
    if (!account || account.password !== password) return sendJson(res, 401, { detail: '用户名或密码不正确' })
    const token = randomToken()
    sessions.set(token, { user: account.user, expires: Date.now() + 24 * 3600 * 1000 })
    return sendJson(res, 200, { token, user: account.user, permissions: permissionsFor(account.user), expiresIn: 86400 })
  }
  if (method === 'POST' && pathname === '/api/auth/platform/login') {
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const providerKey = String(payload.provider || '').toLowerCase()
    const accessToken = String(payload.token || '').trim()
    if (!providerKey || !accessToken) return sendJson(res, 400, { detail: '请选择代码托管平台并填写访问令牌' })
    try {
      const account = await fetchAccount(providerKey, accessToken)
      const sessionToken = randomToken()
      const user = {
        username: `${account.provider}:${account.login}`,
        name: account.name || account.login,
        role: `${account.providerName} 账号`,
        provider: account.provider,
        providerName: account.providerName,
        avatarUrl: account.avatarUrl,
        htmlUrl: account.htmlUrl,
      }
      const session = {
        user,
        expires: Date.now() + 24 * 3600 * 1000,
        platform: { provider: account.provider, providerName: account.providerName, token: accessToken, account },
      }
      sessions.set(sessionToken, session)
      return sendJson(res, 200, { token: sessionToken, user, platform: publicPlatform(session), permissions: permissionsFor(user), expiresIn: 86400 })
    } catch (e) {
      const message = e instanceof Error ? e.message : '代码托管平台账号验证失败'
      return sendJson(res, /无效|过期|权限|令牌|请填写|不支持/.test(message) ? 401 : 502, { detail: message })
    }
  }

  const sharedMatch = pathname.match(/^\/api\/shared\/([^/]+)$/)
  if (method === 'GET' && sharedMatch) {
    const shareToken = decodeURIComponent(sharedMatch[1])
    const record = state.shareLinks.get(shareToken)
    if (!record || (record.expiresAt && record.expiresAt < Date.now())) {
      if (record) state.shareLinks.delete(shareToken)
      return sendJson(res, 404, { detail: '分享链接不存在或已过期' })
    }
    const sharedIssue = state.issues.get(record.issueId)
    if (!sharedIssue) return sendJson(res, 404, { detail: 'Issue 不存在或已失效' })
    const sharedTriage = sharedIssue.triageId ? state.triages.get(sharedIssue.triageId) || null : null
    const sharedTrace = sharedIssue.traceId ? serializeTraceWithAudit(state.traces.get(sharedIssue.traceId)) : null
    return sendJson(res, 200, {
      readOnly: true,
      sharedAt: record.createdAt,
      expiresAt: new Date(record.expiresAt).toISOString(),
      sharedBy: record.createdBy,
      issue: serializeIssue(sharedIssue),
      triage: sharedTriage,
      trace: sharedTrace,
    })
  }

  const session = currentSession(req)
  const user = session?.user || null
  if (!session || !user) return sendJson(res, 401, { detail: '请先登录' })

  if (method === 'GET' && pathname === '/api/auth/me') return sendJson(res, 200, { user, platform: publicPlatform(session), me: actorFromUser(user), permissions: permissionsFor(user) })
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = bearer(req)
    sessions.delete(token)
    platformReposCache.delete(token)
    return sendJson(res, 200, { ok: true })
  }

  if (method === 'GET' && pathname === '/api/team') {
    return sendJson(res, 200, { members: TEAM_MEMBERS, me: actorFromUser(user), permissions: permissionsFor(user) })
  }
  if (method === 'GET' && pathname === '/api/collab/overview') {
    return sendJson(res, 200, buildCollabOverview(user))
  }

  const collabMatch = pathname.match(/^\/api\/issues\/([^/]+)\/collab$/)
  if (method === 'GET' && collabMatch) {
    const collabIssue = state.issues.get(decodeURIComponent(collabMatch[1]))
    if (!collabIssue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    return sendJson(res, 200, {
      comments: ensureDiscussion(collabIssue.id),
      team: TEAM_MEMBERS,
      me: actorFromUser(user),
      permissions: permissionsFor(user),
      assignee: collabIssue.collabAssignee || null,
      share: publicShareFor(collabIssue.id),
    })
  }

  const commentMatch = pathname.match(/^\/api\/issues\/([^/]+)\/comments$/)
  if (method === 'POST' && commentMatch) {
    if (denyReadOnly(res, user)) return
    const commentIssue = state.issues.get(decodeURIComponent(commentMatch[1]))
    if (!commentIssue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const textValue = String(payload.text || '').trim()
    if (textValue.length < 1 || textValue.length > 2000) return sendJson(res, 400, { detail: '评论内容需为 1–2000 字' })
    const actor = actorFromUser(user)
    const mentionKeys = new Set()
    const mentions = []
    const hasMention = (token) => {
      const escaped = String(token || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (!escaped) return false
      return new RegExp(`${escaped}(?![A-Za-z0-9_-])`).test(textValue)
    }
    for (const m of TEAM_MEMBERS) {
      if (hasMention(m.handle) || hasMention(`@${m.username}`) || hasMention(`@${m.name}`)) {
        if (!mentionKeys.has(m.username)) {
          mentionKeys.add(m.username)
          mentions.push({ username: m.username, handle: m.handle, name: m.name, role: m.role })
        }
      }
    }
    if ((hasMention(actor.handle) || hasMention(`@${actor.username}`)) && !mentionKeys.has(actor.username)) {
      mentions.push({ username: actor.username, handle: actor.handle, name: actor.name, role: actor.role })
    }
    const comment = {
      id: shortId('cmt'),
      kind: 'comment',
      author: actor,
      text: textValue,
      mentions,
      createdAt: nowISO(),
    }
    const list = ensureDiscussion(commentIssue.id)
    list.push(comment)
    commentIssue.updatedAt = nowISO()
    saveAudit([{
      id: shortId('aud'), traceId: commentIssue.traceId || 'collab', triageId: commentIssue.triageId || 'collab',
      issueId: commentIssue.id, issueNumber: commentIssue.number,
      agent: 'team_comment', agentTitle: '团队评审评论', owner: user.username, action: 'comment', status: 'completed',
      matchedRules: mentions.length ? [`mentions=${mentions.map((m) => m.handle).join(',')}`] : ['team_review=true'],
      type: '—', evidence: '—', labels: [], ownerCandidate: '—', timestamp: nowISO(), note: textValue.slice(0, 200), actions: ['comment'],
    }])
    return sendJson(res, 200, { comment, comments: list, mentions })
  }

  const assignMatch = pathname.match(/^\/api\/issues\/([^/]+)\/assign$/)
  if (method === 'POST' && assignMatch) {
    if (denyReadOnly(res, user)) return
    const assignIssue = state.issues.get(decodeURIComponent(assignMatch[1]))
    if (!assignIssue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const actor = actorFromUser(user)
    let target = null
    if (!payload.clear) {
      if (payload.self) target = actor
      else {
        const raw = String(payload.username || '').trim()
        target = TEAM_MEMBERS.find((m) => m.username === raw || m.handle === raw) || (raw && raw === user.username ? actor : null)
      }
      if (!target) return sendJson(res, 400, { detail: '请选择有效的团队成员' })
    }
    const previous = assignIssue.collabAssignee || null
    assignIssue.collabAssignee = target ? {
      username: target.username, handle: target.handle, name: target.name, role: target.role, color: target.color,
      assignedBy: actor.name, assignedAt: nowISO(),
    } : null
    assignIssue.updatedAt = nowISO()
    let noteText = ''
    if (!target) noteText = `${actor.name} 取消了 Issue 认领`
    else if (previous && previous.username !== target.username) noteText = `${actor.name} 将 Issue 从 ${previous.name} 转交给 ${target.name}（${target.handle}）`
    else if (target.username === actor.username) noteText = `${actor.name} 认领了该 Issue`
    else noteText = `${actor.name} 将 Issue 指派给 ${target.name}（${target.handle}）`
    pushSystemNote(assignIssue.id, actor, noteText)
    saveAudit([{
      id: shortId('aud'), traceId: assignIssue.traceId || 'collab', triageId: assignIssue.triageId || 'collab',
      issueId: assignIssue.id, issueNumber: assignIssue.number,
      agent: 'team_assign', agentTitle: '任务认领与交接', owner: user.username, action: target ? (previous ? 'transfer' : 'assign') : 'unassign', status: 'completed',
      matchedRules: ['human_confirm=true', 'team_collab=true'], type: '—', evidence: '—', labels: [], ownerCandidate: target ? target.handle : '—',
      timestamp: nowISO(), note: noteText, actions: ['assign'],
    }])
    return sendJson(res, 200, { issue: serializeIssue(assignIssue), comments: ensureDiscussion(assignIssue.id), message: noteText })
  }

  const shareMatch = pathname.match(/^\/api\/issues\/([^/]+)\/share$/)
  if (method === 'POST' && shareMatch) {
    if (denyReadOnly(res, user)) return
    const shareIssue = state.issues.get(decodeURIComponent(shareMatch[1]))
    if (!shareIssue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { payload = {} }
    let existing = publicShareFor(shareIssue.id)
    if (existing && !payload.rotate) return sendJson(res, 200, { share: existing })
    if (existing) state.shareLinks.delete(existing.token)
    const shareToken = randomToken()
    const actor = actorFromUser(user)
    state.shareLinks.set(shareToken, {
      token: shareToken,
      issueId: shareIssue.id,
      createdBy: actor,
      createdAt: nowISO(),
      expiresAt: Date.now() + 7 * 24 * 3600 * 1000,
    })
    pushSystemNote(shareIssue.id, actor, existing ? `${actor.name} 重新生成了只读分享链接` : `${actor.name} 创建了只读分享链接`)
    saveAudit([{
      id: shortId('aud'), traceId: shareIssue.traceId || 'collab', triageId: shareIssue.triageId || 'collab',
      issueId: shareIssue.id, issueNumber: shareIssue.number,
      agent: 'team_share', agentTitle: '只读分享', owner: user.username, action: existing ? 'share_rotate' : 'share_create', status: 'completed',
      matchedRules: ['human_confirm=true', 'readonly_share=true'], type: '—', evidence: '—', labels: [], ownerCandidate: '—',
      timestamp: nowISO(), note: '只读分享链接（7 天有效，不含内部评论）', actions: ['share'],
    }])
    return sendJson(res, 200, { share: publicShareFor(shareIssue.id) })
  }
  if (method === 'DELETE' && shareMatch) {
    if (denyReadOnly(res, user)) return
    const shareIssue = state.issues.get(decodeURIComponent(shareMatch[1]))
    if (!shareIssue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    for (const [token, record] of state.shareLinks.entries()) {
      if (record.issueId === shareIssue.id) state.shareLinks.delete(token)
    }
    const actor = actorFromUser(user)
    pushSystemNote(shareIssue.id, actor, `${actor.name} 取消了只读分享`)
    saveAudit([{
      id: shortId('aud'), traceId: shareIssue.traceId || 'collab', triageId: shareIssue.triageId || 'collab',
      issueId: shareIssue.id, issueNumber: shareIssue.number,
      agent: 'team_share', agentTitle: '只读分享', owner: user.username, action: 'share_revoke', status: 'completed',
      matchedRules: ['human_confirm=true', 'readonly_share=true'], type: '—', evidence: '—', labels: [], ownerCandidate: '—',
      timestamp: nowISO(), note: '取消只读分享链接', actions: ['share'],
    }])
    return sendJson(res, 200, { ok: true, share: null })
  }

  if (method === 'GET' && pathname === '/api/platform/session') return sendJson(res, 200, { platform: publicPlatform(session) })
  if (method === 'POST' && pathname === '/api/platform/connect') {
    if (denyReadOnly(res, user)) return
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const providerKey = String(payload.provider || '').toLowerCase()
    const accessToken = String(payload.token || '').trim()
    if (!providerKey || !accessToken) return sendJson(res, 400, { detail: '请选择代码托管平台并填写访问令牌' })
    try {
      const account = await fetchAccount(providerKey, accessToken)
      session.platform = { provider: account.provider, providerName: account.providerName, token: accessToken, account }
      platformReposCache.delete(bearer(req))
      return sendJson(res, 200, { platform: publicPlatform(session) })
    } catch (e) {
      const message = e instanceof Error ? e.message : '代码托管平台授权失败'
      return sendJson(res, /无效|过期|权限|令牌|请填写|不支持/.test(message) ? 401 : 502, { detail: message })
    }
  }
  if (method === 'POST' && pathname === '/api/platform/disconnect') {
    if (denyReadOnly(res, user)) return
    delete session.platform
    platformReposCache.delete(bearer(req))
    return sendJson(res, 200, { ok: true, platform: null })
  }
  if (method === 'GET' && pathname === '/api/platform/repos') {
    const platform = session.platform
    if (!platform) return sendJson(res, 400, { detail: '请先绑定代码托管平台账号，再查看账户下的仓库' })
    try {
      const sessionKey = bearer(req)
      const force = url.searchParams.get('refresh') === '1'
      const cachedEntry = platformReposCache.get(sessionKey)
      let items
      let cached = false
      let fetchedAt
      if (!force && cachedEntry && cachedEntry.provider === platform.provider && Date.now() - cachedEntry.at < 5 * 60 * 1000) {
        items = cachedEntry.items
        fetchedAt = cachedEntry.fetchedAt
        cached = true
      } else {
        items = await fetchUserRepos(platform.provider, platform.token)
        fetchedAt = nowISO()
        platformReposCache.set(sessionKey, { provider: platform.provider, items, at: Date.now(), fetchedAt })
      }
      return sendJson(res, 200, {
        provider: platform.provider,
        providerName: platform.providerName,
        account: publicPlatform(session).account,
        items,
        total: items.length,
        fetchedAt,
        cached,
      })
    } catch (e) {
      return sendJson(res, 502, { detail: e instanceof Error ? e.message : '读取账户仓库失败' })
    }
  }

  if (method === 'GET' && pathname === '/api/repo/status') return sendJson(res, 200, repoStatusPayload())
  if (method === 'POST' && pathname === '/api/repo/connect') {
    if (denyReadOnly(res, user)) return
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    try {
      const explicitProvider = String(payload.provider || '').toLowerCase()
      let parsed
      if (payload.fullName || (payload.owner && payload.repo)) {
        const fullName = String(payload.fullName || `${payload.owner}/${payload.repo}`).replace(/^\/+|\/+$/g, '')
        const segments = fullName.split('/').filter(Boolean)
        if (segments.length < 2) throw new Error('仓库名称格式不正确')
        const repo = segments.pop()
        const owner = segments.join('/')
        const provider = explicitProvider || (session.platform?.provider || 'github')
        parsed = { provider, owner, repo, fullName: `${owner}/${repo}` }
      } else {
        parsed = parseRepoInput(payload.url, explicitProvider)
      }
      const tokenInput = typeof payload.token === 'string' ? payload.token.trim() : ''
      const platform = session.platform && session.platform.provider === parsed.provider ? session.platform : null
      const fallbackToken = repoConfig.provider === parsed.provider ? repoConfig.token : ''
      const token = tokenInput || (platform ? platform.token : '') || fallbackToken
      const result = await syncRepository(
        { provider: parsed.provider, owner: parsed.owner, repo: parsed.repo, fullName: parsed.fullName, repoId: payload.repoId },
        { provider: parsed.provider, token, reset: true },
      )
      repoConfig.token = token
      return sendJson(res, 200, { ...result.status, imported: result.imported })
    } catch (e) {
      const message = e instanceof Error ? e.message : '连接仓库失败'
      return sendJson(res, /格式不正确|请输入|不完整/.test(message) ? 400 : 502, { detail: message })
    }
  }
  if (method === 'POST' && pathname === '/api/repo/sync') {
    if (denyReadOnly(res, user)) return
    if (!repoConfig.connected) return sendJson(res, 400, { detail: '尚未连接代码托管仓库' })
    try {
      const result = await syncRepository(
        { provider: repoConfig.provider, owner: repoConfig.owner, repo: repoConfig.repo, fullName: repoConfig.fullName, repoId: repoConfig.repoId },
        { provider: repoConfig.provider, token: repoConfig.token },
      )
      return sendJson(res, 200, { ...result.status, imported: result.imported })
    } catch (e) {
      return sendJson(res, 502, { detail: e instanceof Error ? e.message : '同步仓库失败' })
    }
  }
  if (method === 'POST' && pathname === '/api/repo/disconnect') {
    if (denyReadOnly(res, user)) return
    repoConfig.connected = false
    repoConfig.provider = 'github'
    repoConfig.providerName = 'GitHub'
    repoConfig.repoId = ''
    repoConfig.url = ''
    repoConfig.owner = ''
    repoConfig.repo = ''
    repoConfig.fullName = ''
    repoConfig.name = ''
    repoConfig.description = ''
    repoConfig.stars = 0
    repoConfig.openIssues = 0
    repoConfig.defaultBranch = ''
    repoConfig.htmlUrl = ''
    repoConfig.lastSyncedAt = ''
    repoConfig.token = ''
    repoConfig.labels = []
    repoConfig.assignees = []
    repoConfig.assigneeIds = {}
    state.issues = new Map()
    state.pulls = new Map()
    state.triages.clear()
    state.traces.clear()
    state.audit = []
    return sendJson(res, 200, repoStatusPayload())
  }
  if (method === 'GET' && pathname === '/api/repo/pulls') {
    const items = [...state.pulls.values()].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return sendJson(res, 200, { items, total: items.length })
  }
  const issueActionMatch = pathname.match(/^\/api\/repo\/issues\/([^/]+)\/action$/)
  if (method === 'POST' && issueActionMatch) {
    if (denyReadOnly(res, user)) return
    const issue = state.issues.get(decodeURIComponent(issueActionMatch[1]))
    if (!issue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    if (!repoConfig.connected) return sendJson(res, 400, { detail: '尚未连接代码托管仓库' })
    if (issue.provider && repoConfig.provider && issue.provider !== repoConfig.provider) return sendJson(res, 400, { detail: '只能操作当前已连接仓库的 Issue' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const action = String(payload.action || '')
    if (!['comment', 'close', 'reopen'].includes(action)) return sendJson(res, 400, { detail: '不支持的 Issue 操作' })
    const body = String(payload.body || '').trim()
    if (action === 'comment' && (body.length < 1 || body.length > 4000)) return sendJson(res, 400, { detail: '评论内容需为 1–4000 字' })
    try {
      const result = await performIssueAction(repoConfig.provider || 'github', repoConfig, issue, action, { body })
      if (action === 'close' || action === 'reopen') {
        issue.github = { ...(issue.github || {}), state: result.state, htmlUrl: result.htmlUrl || issue.github?.htmlUrl }
      }
      issue.updatedAt = nowISO()
      saveAudit([{
        id: shortId('aud'), traceId: issue.traceId || 'repo', triageId: issue.triageId || 'repo', issueId: issue.id, issueNumber: issue.number,
        agent: 'human_repo_action', agentTitle: '人工仓库操作', owner: 'human', action, status: 'completed',
        matchedRules: ['human_confirm=true', 'repo_action=true'], type: issue.triageId ? (state.triages.get(issue.triageId)?.type || '—') : '—',
        evidence: '—', labels: [], ownerCandidate: user.username, timestamp: nowISO(), note: body || '', actions: [action],
      }])
      const labels = { close: '已关闭 Issue', reopen: '已重新打开 Issue', comment: '已追加评论' }
      return sendJson(res, 200, { issue: serializeIssue(issue), message: `${repoConfig.providerName || '仓库'} #${issue.externalNumber || issue.number} ${labels[action]}` })
    } catch (e) {
      return sendJson(res, 502, { detail: `${repoConfig.providerName || '仓库'} 操作失败：${e instanceof Error ? e.message : '未知错误'}` })
    }
  }
  const pullActionMatch = pathname.match(/^\/api\/repo\/pulls\/([^/]+)\/action$/)
  if (method === 'POST' && pullActionMatch) {
    if (denyReadOnly(res, user)) return
    const pull = state.pulls.get(decodeURIComponent(pullActionMatch[1]))
    if (!pull) return sendJson(res, 404, { detail: 'PR 不存在或已刷新，请重新同步' })
    if (!repoConfig.connected) return sendJson(res, 400, { detail: '尚未连接代码托管仓库' })
    if (pull.provider !== repoConfig.provider) return sendJson(res, 400, { detail: '只能操作当前已连接仓库的 PR' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const action = String(payload.action || '')
    if (!['comment', 'close', 'reopen', 'merge'].includes(action)) return sendJson(res, 400, { detail: '不支持的 PR 操作' })
    const body = String(payload.body || '').trim()
    if (action === 'comment' && (body.length < 1 || body.length > 4000)) return sendJson(res, 400, { detail: '评论内容需为 1–4000 字' })
    const mergeMethod = String(payload.mergeMethod || 'merge')
    if (action === 'merge' && !['merge', 'squash', 'rebase'].includes(mergeMethod)) return sendJson(res, 400, { detail: '不支持的合并方式' })
    try {
      const result = await performPullAction(repoConfig.provider || 'github', repoConfig, pull, action, { body, mergeMethod })
      if (action === 'close' || action === 'reopen' || action === 'merge') pull.state = result.state
      pull.updatedAt = nowISO()
      saveAudit([{
        id: shortId('aud'), traceId: 'pull', triageId: 'pull', issueId: pull.id, issueNumber: pull.number,
        agent: 'human_repo_action', agentTitle: '人工 PR 操作', owner: 'human', action: `pr_${action}`, status: 'completed',
        matchedRules: ['human_confirm=true', 'repo_action=true'], type: 'PR', evidence: '—', labels: [], ownerCandidate: user.username,
        timestamp: nowISO(), note: body || '', actions: [action],
      }])
      const labels = { close: '已关闭 PR', reopen: '已重新打开 PR', comment: '已评论 PR', merge: '已合并 PR' }
      return sendJson(res, 200, { pull, message: `${repoConfig.providerName || '仓库'} PR #${pull.externalNumber || pull.number} ${labels[action]}` })
    } catch (e) {
      return sendJson(res, 502, { detail: `${repoConfig.providerName || '仓库'} PR 操作失败：${e instanceof Error ? e.message : '未知错误'}` })
    }
  }
  if (method === 'GET' && pathname === '/api/stats') return sendJson(res, 200, computeStats(user))
  if (method === 'GET' && pathname === '/api/issues') {
    const all = sortedIssues(url.searchParams.get('q') || '', url.searchParams.get('type') || '', url.searchParams.get('status') || '', {
      assignee: url.searchParams.get('assignee') || '',
      username: user.username,
    })
    const securityCount = all.filter((i) => i.triage?.type === 'security').length
    const total = all.length
    const { page, pageSize } = parsePagination(url.searchParams.get('page'), url.searchParams.get('pageSize'))
    let items = all
    let totalPages = 1
    let currentPage = 1
    if (pageSize > 0) {
      totalPages = Math.max(1, Math.ceil(total / pageSize))
      currentPage = Math.min(Math.max(1, page), totalPages)
      const start = (currentPage - 1) * pageSize
      items = all.slice(start, start + pageSize)
    }
    return sendJson(res, 200, { items, total, page: currentPage, pageSize, totalPages, securityCount, generatedAt: nowISO() })
  }
  if (method === 'POST' && pathname === '/api/issues') {
    if (denyReadOnly(res, user)) return
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const title = String(payload.title || '').trim()
    const body = String(payload.body || '').trim()
    const author = String(payload.author || '').trim() || 'demo-user'
    if ([...title].length < 2 || [...body].length < 2) return sendJson(res, 400, { detail: '请填写标题与正文（至少 2 个字）' })
    if ([...title].length > 200 || [...body].length > 20000 || [...author].length > 80) {
      return sendJson(res, 400, { detail: '标题最多 200 字、正文最多 20000 字、提交者最多 80 字' })
    }
    let maxNumber = 1000
    for (const issue of state.issues.values()) maxNumber = Math.max(maxNumber, Number(issue.number || 0))
    const number = maxNumber + 1
    const now = nowISO()
    const issue = {
      id: `ISS-${number}`, number, title, body, author, repo: repoConfig.connected ? `${repoConfig.owner}/${repoConfig.repo}` : 'local',
      createdAt: now, updatedAt: now, status: 'pending', labels: [], owner: null,
      appliedActions: [], triageId: null, traceId: null,
    }
    state.issues.set(issue.id, issue)
    return sendJson(res, 200, { issue: serializeIssue(issue) })
  }
  const issueMatch = pathname.match(/^\/api\/issues\/([^/]+)$/)
  if (method === 'GET' && issueMatch) {
    const issue = state.issues.get(decodeURIComponent(issueMatch[1]))
    if (!issue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    const triage = issue.triageId ? state.triages.get(issue.triageId) || null : null
    const trace = issue.traceId ? serializeTraceWithAudit(state.traces.get(issue.traceId)) : null
    return sendJson(res, 200, { issue: serializeIssue(issue), triage, trace })
  }
  const triageMatch = pathname.match(/^\/api\/issues\/([^/]+)\/triage$/)
  if (method === 'POST' && triageMatch) {
    if (denyReadOnly(res, user)) return
    const issue = state.issues.get(decodeURIComponent(triageMatch[1]))
    if (!issue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    const llmState = llmInfo()
    if (llmState.mode === 'api' && llmState.configured) {
      const quota = consumeLlmQuota(bearer(req) || req.socket?.remoteAddress || 'anonymous')
      if (!quota.allowed) return sendJson(res, 429, { detail: quota.message })
    }
    const { triage, trace, audit } = await runTriage(issue, { assignees: repoConfig.assignees })
    state.triages.set(triage.id, triage)
    state.traces.set(trace.traceId, trace)
    saveAudit(audit)
    issue.triageId = triage.id
    issue.traceId = trace.traceId
    issue.updatedAt = triage.createdAt
    if (triage.type === 'security') issue.status = 'security_escalated'
    else if (triage.type === 'unknown') issue.status = 'human_queue'
    else issue.status = 'triaged'
    return sendJson(res, 200, { issue: serializeIssue(issue), triage, trace })
  }
  const approveMatch = pathname.match(/^\/api\/issues\/([^/]+)\/approve$/)
  const rejectMatch = pathname.match(/^\/api\/issues\/([^/]+)\/reject$/)
  if (method === 'POST' && (approveMatch || rejectMatch)) {
    if (denyReadOnly(res, user)) return
    const issue = state.issues.get(decodeURIComponent((approveMatch || rejectMatch)[1]))
    if (!issue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const triage = issue.triageId ? state.triages.get(issue.triageId) : null
    if (!triage) return sendJson(res, 400, { detail: '请先运行分诊。' })
    if (payload.triageId && payload.triageId !== triage.id) return sendJson(res, 409, { detail: '分诊结果已更新，请刷新后重新核对。' })
    if (triage.approval || triage.status === 'approved') return sendJson(res, 409, { detail: '此分诊已确认，请刷新查看处理记录。' })
    if (approveMatch) {
      const actions = Array.isArray(payload.actions) ? payload.actions.map(String) : []
      if (actions.length === 0) return sendJson(res, 400, { detail: '至少选择一项白名单写回动作' })
      const allowed = new Set(triage.actions?.allowed_writes || [])
      for (const action of actions) {
        if (!allowed.has(action)) {
          if (action.includes('close')) return sendJson(res, 400, { detail: '红线拦截：系统不支持自动关闭 Issue，且不提供 close 能力。' })
          return sendJson(res, 400, { detail: `越权写回：动作 ${action} 不在白名单内。` })
        }
      }
      let writeback
      const providerName = repoConfig.providerName || '代码托管平台'
      try {
        writeback = await writeBackToRepo(issue, actions, triage)
      } catch (e) {
        return sendJson(res, 400, { detail: `${providerName} 写回失败：${e instanceof Error ? e.message : '未知错误'}` })
      }
      const appliedLabels = writeback.labels || []
      const appliedOwner = writeback.owner || null
      if (actions.includes('add_labels') && appliedLabels.length > 0) {
        issue.labels = [...new Set([...(issue.labels || []), ...appliedLabels])]
      }
      if (actions.includes('assign_owner') && appliedOwner) issue.owner = appliedOwner
      const commentPosted = Boolean(writeback.commentPosted)
      issue.status = 'approved'
      issue.appliedActions = actions
      issue.updatedAt = nowISO()
      triage.approval = {
        approvedAt: nowISO(), actions, note: String(payload.note || ''), appliedLabels, appliedOwner, commentPosted,
        confirmedBy: `maintainer (human) · ${user.username}`,
        writeback: {
          target: repoConfig.provider || 'github',
          providerName,
          repo: repoConfig.fullName || `${repoConfig.owner}/${repoConfig.repo}`,
          issueNumber: issue.externalNumber || issue.number,
          htmlUrl: writeback.htmlUrl,
        },
      }
      triage.status = 'approved'
      saveAudit([{
        id: shortId('aud'), traceId: triage.traceId, triageId: triage.id, issueId: issue.id, issueNumber: issue.number,
        agent: 'human_approval', agentTitle: '人工确认（维护者）', owner: 'human', action: 'approve', status: 'completed',
        matchedRules: ['writes_require_human_approval=true', 'auto_close=false', `${repoConfig.provider || 'github'}_writeback=true`], type: triage.type,
        evidence: triage.evidence?.status || '—', labels: appliedLabels, ownerCandidate: appliedOwner || '—',
        timestamp: nowISO(), note: payload.note || '', actions,
      }])
      return sendJson(res, 200, { issue: serializeIssue(issue), triage, message: `已写回 ${providerName} #${issue.externalNumber || issue.number}（标签 / 负责人 / 评论均按确认结果提交）` })
    }
    // reject
    triage.status = 'human_queue'
    saveAudit([{
      id: shortId('aud'), traceId: triage.traceId, triageId: triage.id, issueId: issue.id, issueNumber: issue.number,
      agent: 'human_reject', agentTitle: '人工打回（维护者）', owner: 'human', action: 'reject', status: 'completed',
      matchedRules: ['needs_human_review=true'], type: triage.type, evidence: triage.evidence?.status || '—',
      labels: [], ownerCandidate: '—', timestamp: nowISO(), note: String(payload.reason || ''),
    }])
    issue.status = 'human_queue'
    issue.updatedAt = nowISO()
    return sendJson(res, 200, { issue: serializeIssue(issue), triage, message: '已打回人工队列' })
  }
  if (method === 'GET' && pathname === '/api/traces') {
    const rows = [...state.traces.values()].map(traceSummary).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
    return sendJson(res, 200, { items: rows, total: rows.length })
  }
  const traceMatch = pathname.match(/^\/api\/traces\/([^/]+)$/)
  if (method === 'GET' && traceMatch) {
    const trace = state.traces.get(decodeURIComponent(traceMatch[1]))
    if (!trace) return sendJson(res, 404, { detail: 'Trace 不存在' })
    const issue = state.issues.get(trace.issueId) || null
    const triage = state.triages.get(trace.triageId) || null
    return sendJson(res, 200, { trace: serializeTraceWithAudit(trace), issue: issue ? serializeIssue(issue) : null, triage })
  }
  if (method === 'GET' && pathname === '/api/audit') {
    const issueId = url.searchParams.get('issue_id') || ''
    const traceId = url.searchParams.get('trace_id') || ''
    const scope = url.searchParams.get('scope') || ''
    let items = [...state.audit].reverse().filter((a) => (!issueId || a.issueId === issueId) && (!traceId || a.traceId === traceId))
    if (scope === 'collab') {
      items = items.filter((a) => ['team_comment', 'team_assign', 'team_share', 'human_repo_action'].includes(a.agent))
    }
    return sendJson(res, 200, { items, total: items.length })
  }
  if (method === 'GET' && pathname === '/api/config') {
    return sendJson(res, 200, { ...state.config, llm: llmInfo() })
  }
  if (method === 'GET' && pathname === '/api/security') {
    const issues = sortedIssues('', 'security', 'all')
    return sendJson(res, 200, {
      issues,
      regression: state.security.regression || { total: 0, passed: 0, missed: 0, failed: 0, allRedlinesPassed: true, cases: [], redlines: [], promiseTests: [] },
      sop: state.security.sop || [],
      llm: llmInfo(),
    })
  }
  if (method === 'POST' && /^\/api\/p4\/agents\/[^/]+\/run$/.test(pathname)) {
    return sendJson(res, 200, { ok: true, agent: pathname.split('/')[4], result: {}, note: 'Node 动态服务端未启用单 Agent 调试，请使用完整分诊流程。' })
  }
  return sendJson(res, 404, { detail: 'API 不存在' })
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

function serveStatic(req, res, url) {
  const dir = publicDir()
  if (!dir) return sendJson(res, 200, { service: 'IssuePilot Node API', hint: '前端尚未构建：请在 frontend 运行 npm run build' })
  let rel = ''
  try {
    rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
  } catch {
    return sendJson(res, 400, { detail: '非法路径' })
  }
  if (rel.includes('..') || rel.startsWith('.')) return sendJson(res, 400, { detail: '非法路径' })
  let filePath = path.join(dir, path.normalize(rel || 'index.html'))
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(dir, 'index.html')
  if (path.relative(dir, filePath).startsWith('..')) filePath = path.join(dir, 'index.html')
  const ext = path.extname(filePath).toLowerCase()
  const content = fs.readFileSync(filePath)
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Origin': '*',
  }
  if (ext === '.html') headers['Cache-Control'] = 'no-cache'
  res.writeHead(200, headers)
  res.end(content)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    })
    res.end()
    return
  }
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url)
    } else {
      serveStatic(req, res, url)
    }
  } catch (err) {
    console.error('[issuepilot] request failed:', err instanceof Error ? err.message : String(err))
    if (!res.headersSent) sendJson(res, 500, { detail: '服务端异常，请稍后重试' })
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`IssuePilot Node server listening on http://0.0.0.0:${PORT} (static=${publicDir() || 'none'})`)
})
