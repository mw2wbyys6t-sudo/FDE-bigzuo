// IssuePilot Node.js 20 动态服务端（零第三方依赖）。
// 提供登录认证、动态 Issue / 分诊 / 审计 API，并托管 Vue 前端静态文件。
// 线上可作为 FunctionWeb 运行；本地可直接 `node server-node/server.mjs`。

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runTriage } from './triage.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname)
const PORT = Number(process.env.PORT || 8000)

const ACCOUNTS = {
  maintainer: { password: 'issuepilot123', user: { username: 'maintainer', name: '林维护', role: '维护者' } },
  security: { password: 'security123', user: { username: 'security', name: '安全值班', role: '安全负责人' } },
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
  audit: [],
  config: seed.config || {},
  security: seed.security || {},
}
for (const detail of Object.values(seed.details || {})) {
  if (detail.issue) state.issues.set(detail.issue.id, clone(detail.issue))
  if (detail.triage) state.triages.set(detail.triage.id, clone(detail.triage))
  if (detail.trace) state.traces.set(detail.trace.traceId, clone(detail.trace))
}
if (state.issues.size === 0) {
  for (const issue of seed.issues || []) state.issues.set(issue.id, clone(issue))
}
for (const trace of state.traces.values()) {
  if (Array.isArray(trace.audit)) {
    for (const item of trace.audit) {
      if (!state.audit.some((a) => a.id === item.id)) state.audit.push(clone(item))
    }
  }
}

const sessions = new Map()

function nowISO() {
  return new Date().toISOString()
}

function shortId(prefix) {
  return `${prefix}_${Math.random().toString(16).slice(2, 10)}`
}

function llmInfo() {
  return {
    mode: 'mock',
    provider: 'mock',
    provider_name: 'Node 动态服务',
    configured: true,
    model: 'node-dynamic-skills',
    base_url_configured: true,
    api_key_configured: false,
  }
}

function healthPayload() {
  return {
    status: 'ok',
    mode: 'mock',
    llm: llmInfo(),
    version: '0.4.0',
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
  return out
}

function sortedIssues(q = '', type = '', status = '') {
  const keyword = q.toLowerCase().trim()
  const items = []
  for (const issue of state.issues.values()) {
    const serialized = serializeIssue(issue)
    if (keyword) {
      const hay = `${serialized.number} ${serialized.title} ${serialized.body} ${serialized.author}`.toLowerCase()
      if (!hay.includes(keyword)) continue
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

function computeStats() {
  const items = sortedIssues('', 'all', 'all')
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

function currentUser(req) {
  const token = bearer(req)
  if (!token) return null
  const session = sessions.get(token)
  if (!session) return null
  if (session.expires < Date.now()) {
    sessions.delete(token)
    return null
  }
  return session.user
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
  if (method === 'GET' && pathname === '/api/ready') return sendJson(res, 200, { status: 'ready', mode: 'mock', llm: llmInfo() })
  if (method === 'POST' && pathname === '/api/auth/login') {
    let payload = {}
    try { payload = JSON.parse((await readBody(req)) || '{}') } catch { return sendJson(res, 400, { detail: '请求体格式错误' }) }
    const username = String(payload.username || '').trim()
    const password = String(payload.password || '')
    if (!username || !password) return sendJson(res, 400, { detail: '请输入用户名和密码' })
    const account = ACCOUNTS[username.toLowerCase()]
    if (!account || account.password !== password) return sendJson(res, 401, { detail: '用户名或密码不正确' })
    const token = shortId('tok') + shortId('')
    sessions.set(token, { user: account.user, expires: Date.now() + 24 * 3600 * 1000 })
    return sendJson(res, 200, { token, user: account.user, expiresIn: 86400 })
  }

  const user = currentUser(req)
  if (!user) return sendJson(res, 401, { detail: '请先登录' })

  if (method === 'GET' && pathname === '/api/auth/me') return sendJson(res, 200, { user })
  if (method === 'POST' && pathname === '/api/auth/logout') {
    sessions.delete(bearer(req))
    return sendJson(res, 200, { ok: true })
  }
  if (method === 'GET' && pathname === '/api/stats') return sendJson(res, 200, computeStats())
  if (method === 'GET' && pathname === '/api/issues') {
    const all = sortedIssues(url.searchParams.get('q') || '', url.searchParams.get('type') || '', url.searchParams.get('status') || '')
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
      id: `ISS-${number}`, number, title, body, author, repo: 'issuepilot/demo-repo',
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
    const issue = state.issues.get(decodeURIComponent(triageMatch[1]))
    if (!issue) return sendJson(res, 404, { detail: 'Issue 不存在' })
    const { triage, trace, audit } = runTriage(issue)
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
      let appliedLabels = []
      let appliedOwner = null
      if (actions.includes('add_labels')) {
        appliedLabels = [...(triage.labels || [])]
        const existing = new Set([...(issue.labels || []), ...appliedLabels])
        issue.labels = [...existing]
      }
      if (actions.includes('assign_owner')) {
        const owner = triage.owners?.[0]?.name
        if (!owner) return sendJson(res, 400, { detail: '缺少有效的负责人候选，请重新分诊或取消指派' })
        appliedOwner = owner
        issue.owner = owner
      }
      const commentPosted = actions.includes('add_comment')
      issue.status = 'approved'
      issue.appliedActions = actions
      issue.updatedAt = nowISO()
      triage.approval = {
        approvedAt: nowISO(), actions, note: String(payload.note || ''), appliedLabels, appliedOwner, commentPosted,
        confirmedBy: `maintainer (human) · ${user.username}`,
      }
      triage.status = 'approved'
      saveAudit([{
        id: shortId('aud'), traceId: triage.traceId, triageId: triage.id, issueId: issue.id, issueNumber: issue.number,
        agent: 'human_approval', agentTitle: '人工确认（维护者）', owner: 'human', action: 'approve', status: 'completed',
        matchedRules: ['writes_require_human_approval=true', 'auto_close=false'], type: triage.type,
        evidence: triage.evidence?.status || '—', labels: appliedLabels, ownerCandidate: appliedOwner || '—',
        timestamp: nowISO(), note: payload.note || '', actions,
      }])
      return sendJson(res, 200, { issue: serializeIssue(issue), triage, message: '已按人工确认应用白名单写回（模拟）' })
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
    const items = [...state.audit].reverse().filter((a) => (!issueId || a.issueId === issueId) && (!traceId || a.traceId === traceId))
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
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
  if (rel.includes('..')) return sendJson(res, 400, { detail: '非法路径' })
  let filePath = path.join(dir, path.normalize(rel || 'index.html'))
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(dir, 'index.html')
  if (path.relative(dir, filePath).startsWith('..')) filePath = path.join(dir, 'index.html')
  const ext = path.extname(filePath).toLowerCase()
  const content = fs.readFileSync(filePath)
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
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
    sendJson(res, 500, { detail: err?.message || '服务端异常' })
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`IssuePilot Node server listening on http://0.0.0.0:${PORT} (static=${publicDir() || 'none'})`)
})
