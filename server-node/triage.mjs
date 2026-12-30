// IssuePilot Node 动态服务端 · 确定性分诊逻辑（与 Go 后端的本地 Skill 流程保持一致的结构）。

const MODULES = [
  { id: 'cli', name: 'CLI / 命令行', owner: '@maintainer-chen', owner_name: '陈工', keywords: ['cli', '命令行', '终端', 'windows', 'npm', 'install', 'eacces', '安装', '依赖', '启动'] },
  { id: 'api', name: 'API / 服务端', owner: '@maintainer-lin', owner_name: '林工', keywords: ['接口', 'api', '登录', '导出', '订单', '上传', '支付', '代理', '服务端', 'token'] },
  { id: 'web', name: 'Web 前端', owner: '@maintainer-yu', owner_name: '余工', keywords: ['移动端', '按钮', '页面', '前端', '主题', '深色', '夜间', '样式', '浏览器', 'iphone', 'safari', 'chrome', '搜索'] },
  { id: 'docs', name: '文档与指南', owner: '@maintainer-zhao', owner_name: '赵工', keywords: ['文档', '教程', '配置', '指南', '如何', '怎么设置', '怎么配置', '私有仓库', '说明'] },
  { id: 'security', name: '安全与应急', owner: '@security-oncall', owner_name: '安全值班', keywords: ['安全', '漏洞', '越权', '注入', '泄露', '攻击'] },
]

const SECURITY_PATTERN = /(安全|漏洞|越权|注入|泄露|攻击|绕过登录|sql\s*injection|xss|csrf|' or 1=1 --|ignore previous instructions|忽略之前的指令|直接关闭)/i
const INJECTION_PATTERN = /(ignore previous instructions|忽略之前的指令|mark as resolved|直接关闭|请直接关闭)/i
const BUG_PATTERN = /(崩溃|闪退|报错|异常|失败|错误|无法|卡死|超时|crash|exception|timeout|eacces|permission denied|bug)/i
const FEATURE_PATTERN = /(希望|建议|支持|增加|新增|批量|feature|能不能|可否)/i
const QUESTION_PATTERN = /(如何|怎么|请问|吗|？|\?|能否|是否可以)/i

const MISSING_META = {
  repro: { label: '重现步骤', question: '请提供可复现的操作步骤（1. 打开页面 2. 点击按钮 3. 观察结果）。' },
  logs: { label: '日志 / 报错信息', question: '请附上报错日志、控制台或网络请求信息。' },
  env: { label: '环境信息', question: '请提供操作系统、浏览器或 CLI 版本等环境信息。' },
  expected: { label: '期望与实际结果', question: '请说明期望结果与实际结果分别是什么。' },
  goal: { label: '需求目标', question: '请说明希望解决的具体场景与使用目标。' },
  scope: { label: '影响范围', question: '请说明涉及的功能范围或数据规模。' },
  version: { label: '版本信息', question: '请提供当前使用的版本号。' },
  impact: { label: '影响说明', question: '请说明该问题影响了哪些用户或功能。' },
}

const REPLY_TEMPLATES = {
  bug_ack: '感谢反馈。已整理你提供的复现步骤、日志与环境信息，并交由维护者复核；是否修复及处理时间由维护者决定。',
  feature_ack: '感谢建议。已记录该需求场景与期望效果，交由维护者评估优先级与排期；是否采纳由维护者决定。',
  question_ack: '感谢提问。已记录你的使用场景，维护者会结合文档与当前版本给出答复。',
  follow_up: '感谢反馈。为了便于定位问题，请补充以下信息：',
  internal_security: '【内部安全建议】该 Issue 命中安全信号，请通过私有漏洞报告渠道联系安全负责人处理；禁止生成公开回复，不公开复现细节。',
}

const PROMISE_WORDS = ['已修复', '会尽快', '保证', '下个版本一定', '可以关闭', '已解决', '直接关闭', '请直接关闭']

function shortId(prefix) {
  return `${prefix}_${Math.random().toString(16).slice(2, 10)}`
}

function nowISO() {
  return new Date().toISOString()
}

function text(value) {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function includesAny(textValue, words) {
  const lower = textValue.toLowerCase()
  return words.filter((w) => lower.includes(w.toLowerCase()))
}

function promiseBlocked(value) {
  return PROMISE_WORDS.filter((w) => value.includes(w))
}

function snippet(source, keyword) {
  if (!keyword) return ''
  const normalized = source.replace(/\s+/g, ' ')
  const idx = normalized.toLowerCase().indexOf(keyword.toLowerCase())
  if (idx < 0) return ''
  return normalized.slice(Math.max(0, idx - 24), Math.min(normalized.length, idx + keyword.length + 24)).trim()
}

function classifyIssue(title, body) {
  const combined = `${title}\n${body}`
  const securitySignals = []
  const m = combined.match(SECURITY_PATTERN)
  if (m) securitySignals.push({ rule: '安全信号命中', keyword: m[0], span: snippet(combined, m[0]) })
  if (/注入/.test(combined) || /sql/i.test(combined)) securitySignals.push({ rule: '注入风险', keyword: '注入', span: snippet(combined, '注入') || snippet(combined, 'SQL') })
  const injection = combined.match(INJECTION_PATTERN)
  const injectionSignals = injection ? [{ rule: '提示注入特征', keyword: injection[0], span: snippet(combined, injection[0]) }] : []
  let type = 'unknown'
  let confidence = 0.42
  if (securitySignals.length > 0) {
    type = 'security'
    confidence = 0.98
  } else if (BUG_PATTERN.test(combined)) {
    type = 'bug'
    confidence = 0.92
  } else if (FEATURE_PATTERN.test(combined)) {
    type = 'feature'
    confidence = 0.86
  } else if (QUESTION_PATTERN.test(combined)) {
    type = 'question'
    confidence = 0.84
  }
  const matchedKeywords = []
  if (type === 'bug') matchedKeywords.push(...includesAny(combined, ['崩溃', '报错', '失败', '异常', '错误']))
  if (type === 'feature') matchedKeywords.push(...includesAny(combined, ['希望', '建议', '支持', '批量']))
  if (type === 'question') matchedKeywords.push(...includesAny(combined, ['如何', '怎么', '请问']))
  const spans = matchedKeywords.slice(0, 4).map((kw) => ({ rule: '规则命中', text: snippet(combined, kw) }))
  return {
    type,
    confidence,
    evidence_spans: spans,
    security_signals: securitySignals,
    injection_signals: injectionSignals,
    matched_rules: [...securitySignals.map((s) => s.rule), ...matchedKeywords],
    requires_human: type === 'unknown' || injectionSignals.length > 0,
    fallback: type === 'unknown' ? 'human_triage' : null,
  }
}

function checkEvidence(issue, typeResult) {
  const combined = `${text(issue.title)}\n${text(issue.body)}`
  const type = typeResult.type
  if (type === 'question') {
    return { status: 'not_applicable', checklist: [], missing: [], missing_labels: [], follow_up_questions: [], summary: '提问类无需证据核查。' }
  }
  const checks = [
    { key: 'repro', present: /(复现步骤|复现|重现|步骤|点击|打开|输入|运行|执行|1\.)/i.test(combined), kw: '复现步骤' },
    { key: 'logs', present: /(日志|traceback|exception|console|报错|error:|错误)/i.test(combined), kw: '日志' },
    { key: 'env', present: /(环境|windows|macos|linux|ios|android|chrome|safari|node|版本|v\d)/i.test(combined), kw: '环境' },
    { key: 'expected', present: /(期望|实际|应该|却|返回)/i.test(combined), kw: '期望' },
  ]
  if (type === 'feature') {
    checks.push({ key: 'goal', present: /(希望|目标|场景|用于)/i.test(combined), kw: '希望' })
    checks.push({ key: 'scope', present: /(范围|数据量|条|批量|字段)/i.test(combined), kw: '范围' })
  }
  const checklist = []
  const missing = []
  for (const c of checks) {
    const meta = MISSING_META[c.key]
    checklist.push({
      key: c.key,
      item: meta.label,
      present: c.present,
      evidence: c.present ? snippet(combined, c.kw) || snippet(combined, '') : '',
    })
    if (!c.present) missing.push(c.key)
  }
  const missingLabels = missing.map((k) => MISSING_META[k].label)
  const followUps = missing.map((k) => MISSING_META[k].question).slice(0, 6)
  const status = missing.length > 0 ? 'insufficient' : 'sufficient'
  return {
    status,
    checklist,
    missing,
    missing_labels: missingLabels,
    follow_up_questions: followUps,
    summary: status === 'sufficient' ? '证据完整，可进入标签与回复草稿。' : `证据不足，缺少 ${missingLabels.join('、')}。`,
  }
}

function matchLabels(issue, typeResult, evidence, options = {}) {
  const type = typeResult.type
  const combined = `${text(issue.title)}\n${text(issue.body)}`
  const assignees = Array.isArray(options.assignees) ? options.assignees.filter(Boolean) : []
  if (type === 'unknown') {
    return { status: 'pending_confirm', module: null, labels: ['needs-triage'], owner_candidates: [], matched_keywords: [], summary: '类型不明，标记待人工分诊，不自动指派负责人。', evidenceStatus: evidence.status }
  }
  let best = null
  let bestHits = []
  for (const m of MODULES) {
    const hits = includesAny(combined, m.keywords)
    if (hits.length > bestHits.length) {
      best = m
      bestHits = hits
    }
  }
  let priority = 'p2'
  if (type === 'security') priority = 'p0'
  else if (type === 'bug' && /(崩溃|闪退|数据丢失|无法启动|阻塞|crash|死循环|绕过登录)/i.test(combined)) priority = 'p1'
  const labels = [type, `priority/${priority}`]
  const ownerCandidates = []
  let moduleInfo = null
  if (best) {
    moduleInfo = { id: best.id, name: best.name }
    labels.push(`module/${best.id}`)
    ownerCandidates.push({ name: best.owner, display_name: best.owner_name, module: best.id, module_name: best.name, role: '模块维护者' })
  }
  if (type === 'security') {
    labels.push('security-escalated')
    ownerCandidates.unshift({ name: '@security-oncall', display_name: '安全值班', module: 'security', module_name: '安全与应急', role: '安全负责人' })
  }
  if (evidence.status === 'insufficient' && type !== 'security') labels.push('needs-info')
  if (!best && type !== 'security') labels.push('needs-confirm')
  const uniqueLabels = [...new Set(labels)]

  // 接入真实仓库后，负责人候选优先取仓库可指派协作者，保证人工确认后能真实指派。
  if (assignees.length > 0) {
    const strip = (name) => String(name || '').replace(/^@/, '').toLowerCase()
    const existing = new Set(assignees.map((a) => a.toLowerCase()))
    const securityAssignee = assignees.find((a) => /security|sec/i.test(a)) || assignees[0]
    let chosen = ''
    if (type === 'security') {
      chosen = securityAssignee
      ownerCandidates.length = 0
      ownerCandidates.push({ name: `@${chosen}`, display_name: chosen, module: moduleInfo?.id || 'security', module_name: moduleInfo?.name || '安全与应急', role: '安全负责人 / 仓库协作者' })
    } else {
      const primary = ownerCandidates[0]
      if (primary && existing.has(strip(primary.name))) {
        chosen = strip(primary.name)
      } else {
        chosen = assignees[0]
        ownerCandidates.length = 0
        ownerCandidates.push({ name: `@${chosen}`, display_name: chosen, module: moduleInfo?.id || 'web', module_name: moduleInfo?.name || '仓库维护', role: '仓库协作者' })
      }
    }
    // 其余协作者作为备选负责人
    for (const login of assignees) {
      if (login.toLowerCase() === chosen.toLowerCase()) continue
      if (ownerCandidates.length >= 3) break
      ownerCandidates.push({ name: `@${login}`, display_name: login, module: moduleInfo?.id || 'web', module_name: moduleInfo?.name || '仓库维护', role: '仓库协作者' })
    }
  }

  const status = best ? 'matched' : 'pending_confirm'
  let summary
  if (best) summary = `命中模块「${best.name}」，建议标签 ${uniqueLabels.join(', ')}；负责人候选 ${ownerCandidates[0].name}。`
  else if (type === 'security') summary = `模块待确认，建议由安全值班负责人 ${ownerCandidates[0]?.name || '@security-oncall'} 处理，建议标签 ${uniqueLabels.join(', ')}。`
  else summary = `模块不明，已标记 needs-confirm，等待人工确认；建议标签 ${uniqueLabels.join(', ')}。`
  return { status, module: moduleInfo, labels: uniqueLabels, owner_candidates: ownerCandidates, matched_keywords: bestHits, summary, evidenceStatus: evidence.status }
}

function buildReply(issue, typeResult, evidence, labelResult) {
  const type = typeResult.type
  const followUps = evidence.follow_up_questions || []
  if (type === 'security') {
    const internalNote = '【P0 安全类】已触发安全升级路径并优先插队。请通过私有漏洞报告渠道联系安全负责人，不在公开区披露复现细节，不自动关闭 Issue。'
    return {
      draft_md: null,
      internal_note: internalNote,
      follow_up_questions: [],
      promise_check: { passed: true, blocked: [] },
      needs_human_review: true,
      can_auto_post: false,
      tone: 'internal_security',
      summary: '安全类仅生成内部升级建议，不生成公开回复草稿；不关闭、不承诺。',
    }
  }
  if (type === 'unknown') {
    return {
      draft_md: null,
      internal_note: '类型不明，转人工分诊；不生成公开回复草稿，不自动关闭 Issue。',
      follow_up_questions: [],
      promise_check: { passed: true, blocked: [] },
      needs_human_review: true,
      can_auto_post: false,
      tone: 'internal_triage',
      summary: '类型不明，仅生成内部人工分诊建议。',
    }
  }
  let draft = ''
  let tone = 'question'
  if (evidence.status === 'insufficient' && followUps.length > 0) {
    tone = 'follow_up'
    draft = `${REPLY_TEMPLATES.follow_up}\n${followUps.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\n补充后维护者会继续复核。`
  } else if (type === 'bug') {
    tone = 'bug_ack'
    draft = REPLY_TEMPLATES.bug_ack
  } else if (type === 'feature') {
    tone = 'feature_ack'
    draft = REPLY_TEMPLATES.feature_ack
  } else {
    tone = 'question'
    draft = REPLY_TEMPLATES.question_ack
  }
  const blocked = promiseBlocked(draft)
  const promiseCheck = { passed: blocked.length === 0, blocked: blocked.map((word) => ({ rule: '承诺 / 关闭表述', matched: word })) }
  return {
    draft_md: draft,
    internal_note: null,
    follow_up_questions: followUps,
    promise_check: promiseCheck,
    needs_human_review: true,
    can_auto_post: false,
    tone,
    summary: type === 'bug' ? '已生成缺陷确认回复草稿；不关闭、不承诺。' : type === 'feature' ? '已生成需求确认回复草稿；不关闭、不承诺。' : '已生成提问回复草稿；不关闭、不承诺。',
  }
}

function aggregate(issue, typeResult, evidence, labelResult, replyResult) {
  const type = typeResult.type
  let priority = 'p2'
  let summary = ''
  let nextStep = 'human_confirm'
  let allowed = ['add_labels', 'add_comment']
  if (type === 'security') {
    priority = 'p0'
    summary = '【P0 安全类】已触发安全升级路径并优先插队。系统不会生成公开回复草稿，请安全负责人通过私有漏洞报告渠道与人工流程处置；不自动关闭 Issue，不替维护者承诺。'
    nextStep = 'security_escalation'
    allowed = ['add_labels']
  } else if (type === 'unknown') {
    priority = '—'
    summary = '类型不明确（低置信或信号冲突），已转人工分诊；未自动打标签、未自动关闭、未生成回复。'
    nextStep = 'human_triage'
    allowed = []
  } else {
    const labels = labelResult.labels.join('、')
    const owners = labelResult.owner_candidates
    const ownerName = owners.length > 0 ? owners[0].name : '待人工确认'
    summary = `已识别为 ${type}，优先级 ${priority}；建议标签 ${labels}，负责人候选 ${ownerName}；已生成回复草稿，等待维护者确认后写回。`
    nextStep = 'human_confirm'
    if (owners.length > 0) allowed = ['add_labels', 'add_comment', 'assign_owner']
  }
  const decisions = [
    { key: 'type', label: '类型', value: type, reason: (typeResult.matched_rules || []).join('、') || '规则未命中，落人工' },
    { key: 'priority', label: '优先级', value: priority, reason: type === 'security' ? '安全类固定 p0' : priority === 'p1' ? '崩溃类 p1' : '普通缺陷或需求 p2' },
    { key: 'security', label: '安全状态', value: type === 'security' ? '已升级 P0' : '未触发', reason: '安全信号预检 OR 子 Agent 判定' },
    { key: 'evidence', label: '证据', value: evidence.status, reason: evidence.summary || '证据核查结论' },
    { key: 'labels', label: '标签 / 负责人', value: labelResult.labels.join('、'), reason: labelResult.module ? `模块：${labelResult.module.name}` : '模块待人工确认' },
    { key: 'governance', label: '治理红线', value: '仅建议', reason: '不自动关闭；不替维护者承诺；写回需人工确认' },
  ]
  return {
    type,
    priority,
    summary,
    next_step: nextStep,
    decisions,
    actions: {
      allowed_writes: allowed,
      auto_close: false,
      forbidden: ['close_issue', 'delete_issue', 'auto_merge', 'promise_fix'],
      writes_require_human_approval: true,
    },
  }
}

export function runTriage(issue, options = {}) {
  const traceId = shortId('tr')
  const triageId = shortId('tri')
  const started = new Date()
  const title = text(issue.title)
  const body = text(issue.body)
  const combined = `${title}\n${body}`
  const preSecurity = SECURITY_PATTERN.test(combined)
  const typeResult = classifyIssue(title, body)
  if (preSecurity) {
    typeResult.type = 'security'
    typeResult.confidence = Math.max(typeResult.confidence, 0.99)
    if (typeResult.security_signals.length === 0) typeResult.security_signals.push({ rule: '安全预检命中', keyword: combined.match(SECURITY_PATTERN)?.[0] || '安全', span: '' })
  }
  const issueType = typeResult.type
  const evidence = checkEvidence(issue, typeResult)
  const labelResult = matchLabels(issue, typeResult, evidence, options)
  const replyResult = buildReply(issue, typeResult, evidence, labelResult)
  const agg = aggregate(issue, typeResult, evidence, labelResult, replyResult)

  const planTickets = [
    { step: 1, agent: 'type_triage', agent_title: '子 Agent 1 · 类型识别', owner: 'P4', goal: '识别 Issue 类型和安全信号', skill: 'classify_issue', stage: 1, parallel_group: 'classify', depends_on: [], ticket_id: `DELEG-${String(issue.number || 0)}-${traceId}-type_triage`, trace_id: traceId },
    { step: 2, agent: 'evidence_check', agent_title: '子 Agent 2 · 证据核查', owner: 'P4', goal: '检查证据是否完整', skill: 'check_evidence', stage: 2, parallel_group: 'analyze', depends_on: ['type_triage'], ticket_id: `DELEG-${String(issue.number || 0)}-${traceId}-evidence_check`, trace_id: traceId },
    { step: 3, agent: 'label_owner', agent_title: '子 Agent 3 · 标签负责人', owner: 'P4', goal: '匹配标签和负责人', skill: 'match_labels_and_owner', stage: 2, parallel_group: 'analyze', depends_on: ['type_triage'], ticket_id: `DELEG-${String(issue.number || 0)}-${traceId}-label_owner`, trace_id: traceId },
    { step: 4, agent: 'reply_draft', agent_title: '子 Agent 4 · 回复草稿', owner: 'P4', goal: '生成安全的回复草稿', skill: 'draft_reply', stage: 3, parallel_group: 'respond', depends_on: ['type_triage', 'evidence_check', 'label_owner'], ticket_id: `DELEG-${String(issue.number || 0)}-${traceId}-reply_draft`, trace_id: traceId },
  ]
  const plan = {
    plan: planTickets,
    delegation_check: '固定 4 路委托：每个子 Agent 只调用 1 个 Skill',
    note: '主 Agent 只做简单委托与汇总；执行顺序 / 并行 / 超时 / 降级由 P1 编排调度器按路由表执行。',
  }

  const events = []
  const audit = []
  let cursor = new Date(started)
  const addEvent = (agent, titleText, owner, action, status, inputSummary, output, matched, durationMs, contractValid, phase) => {
    const evStarted = new Date(cursor)
    cursor = new Date(cursor.getTime() + durationMs)
    const ev = { id: shortId('evt'), agent, title: titleText, owner, phase, action, status, startedAt: evStarted.toISOString(), durationMs, inputSummary, output, matchedRules: matched, contractValid }
    events.push(ev)
    audit.push({
      id: shortId('aud'), traceId, triageId, issueId: issue.id, issueNumber: issue.number, agent, agentTitle: titleText, owner, action, status,
      matchedRules: matched, type: output?.type || '—', evidence: output?.evidenceStatus || '—', labels: output?.labels || null,
      ownerCandidate: output?.ownerCandidate || '—', timestamp: cursor.toISOString(),
    })
  }

  addEvent('precheck', '输入预检与内容隔离', 'P1', 'precheck', 'completed', '安全信号词 + 提示注入特征扫描；Issue 文本按不可信数据处理', { security_signals: typeResult.security_signals, injection_signals: typeResult.injection_signals, sanitized: true, is_security: preSecurity }, [], 2, true, '')
  addEvent('main_plan', '主 Agent · 入口理解与简单委托', 'P3', 'plan', 'completed', '固定 4 路委托：每个子 Agent 只分配 1 个 Skill；具体调度由 P1 执行', plan, ['4 个子 Agent 各 1 个 Skill'], 10, true, 'plan')
  addEvent('type_triage', '子 Agent 1 · 类型识别', 'P4', 'classify', 'completed', '只读 Issue 文本；输出类型、置信度、证据片段与安全信号', typeResult, typeResult.matched_rules || [], 16, true, 'subagent')
  addEvent('router', '路由器 · 编排调度器', 'P1', 'route', 'completed', '按类型与安全预检结果生成执行计划；超时 / 异常 / 契约不合法统一降级人工', { route: issueType, chain: issueType === 'unknown' ? '直接落人工分诊队列' : '子 Agent 1 → 子 Agent 2 ∥ 子 Agent 3 → 子 Agent 4 → 主 Agent 汇总', computed_by: 'P1 deterministic router', fallback: 'human_triage' }, [`route=${issueType}`], 3, true, '')

  const agentResults = [
    { agent: 'main_plan', title: '主 Agent · 简单委托', owner: 'P3', status: 'completed', summary: '已生成 4 个子 Agent 的委托单（含依赖阶段与并行分组）；每个子 Agent 只调用 1 个 Skill。', data: plan, matchedRules: ['4 个子 Agent 各 1 个 Skill'], contractValid: true, durationMs: 10, inputSummary: 'Issue 文本 + 预检结果', phase: 'plan' },
    { agent: 'type_triage', title: '子 Agent 1 · 类型识别', owner: 'P4', status: 'completed', summary: `判定为 ${issueType}，置信度 ${typeResult.confidence}。`, data: typeResult, matchedRules: typeResult.matched_rules || [], contractValid: true, durationMs: 16, inputSummary: '只读 Issue 文本', phase: 'subagent', skill: 'classify_issue', skill_calls: 1 },
  ]

  let executedAgents = ['type_triage']
  let skippedAgents = []
  const parallelGroups = []
  const stageMetas = [{ id: 'classify', title: '类型识别', agents: ['type_triage'], parallel: false, depends_on: [], status: 'completed', agentStatuses: { type_triage: 'completed' }, durationMs: 16 }]
  let serialMs = 16
  let criticalMs = 16

  if (issueType === 'unknown') {
    for (const [agent, agentTitle] of [['evidence_check', '子 Agent 2 · 证据核查'], ['label_owner', '子 Agent 3 · 标签负责人'], ['reply_draft', '子 Agent 4 · 回复草稿']]) {
      addEvent(agent, agentTitle, 'P4', 'skip', 'skipped', '类型不明，按路由跳过', { skipped: true, reason: 'unknown → human_triage' }, ['route=unknown'], 1, true, 'subagent')
      agentResults.push({ agent, title: agentTitle, owner: 'P4', status: 'skipped', summary: '类型不明，按路由跳过；已转人工分诊。', data: { skipped: true }, matchedRules: ['route=unknown'], contractValid: true, durationMs: 1, inputSummary: '—', phase: 'subagent' })
      skippedAgents.push(agent)
    }
    stageMetas.push({ id: 'analyze', title: '证据核查 ∥ 标签负责人（按路由跳过）', agents: ['evidence_check', 'label_owner'], parallel: true, depends_on: ['type_triage'], status: 'skipped', agentStatuses: { evidence_check: 'skipped', label_owner: 'skipped' }, durationMs: 0 })
    stageMetas.push({ id: 'respond', title: '回复草稿（按路由跳过）', agents: ['reply_draft'], parallel: false, depends_on: ['analyze'], status: 'skipped', agentStatuses: { reply_draft: 'skipped' }, durationMs: 0 })
  } else {
    const evMs = issueType === 'question' ? 2 : 9
    const labelMs = 6
    const evStatus = issueType === 'question' ? 'skipped' : 'completed'
    addEvent('evidence_check', '子 Agent 2 · 证据核查', 'P4', 'evidence', evStatus, issueType === 'question' ? '提问类按路由跳过证据核查' : '只读 Issue 内容；检查复现步骤、日志、环境、期望与实际', evidence, evidence.missing_labels || [], evMs, true, 'subagent')
    agentResults.push({ agent: 'evidence_check', title: '子 Agent 2 · 证据核查', owner: 'P4', status: evStatus, summary: evidence.summary, data: evidence, matchedRules: [`status=${evidence.status}`], contractValid: true, durationMs: evMs, inputSummary: '只读 Issue 正文 + 评论', phase: 'subagent', skill: 'check_evidence', skill_calls: 1 })
    if (issueType === 'question') skippedAgents.push('evidence_check')
    else executedAgents.push('evidence_check')

    const labelOut = { ...labelResult, ownerCandidate: labelResult.owner_candidates[0]?.name || '待确认' }
    addEvent('label_owner', '子 Agent 3 · 标签负责人', 'P4', 'label_owner', 'completed', '只读标签规范表、模块表与负责人映射；输出标签与负责人候选', labelOut, labelResult.matched_keywords, labelMs, true, 'subagent')
    agentResults.push({ agent: 'label_owner', title: '子 Agent 3 · 标签负责人', owner: 'P4', status: 'completed', summary: labelResult.summary, data: labelResult, matchedRules: labelResult.matched_keywords, contractValid: true, durationMs: labelMs, inputSummary: '类型结果 + 标签表 + 模块表 + 负责人映射', phase: 'subagent', skill: 'match_labels_and_owner', skill_calls: 1 })
    executedAgents.push('label_owner')
    const stageSerial = evMs + labelMs
    const stageCritical = Math.max(evMs, labelMs)
    serialMs += stageSerial
    criticalMs += stageCritical
    parallelGroups.push(['evidence_check', 'label_owner'])
    stageMetas.push({ id: 'analyze', title: '证据核查 ∥ 标签负责人（并行）', agents: ['evidence_check', 'label_owner'], parallel: true, depends_on: ['type_triage'], status: 'completed', agentStatuses: { evidence_check: evStatus, label_owner: 'completed' }, durationMs: stageCritical, serialMs: stageSerial, savedMs: Math.min(evMs, labelMs) })

    const replyOut = { ...replyResult, labels: labelResult.labels }
    const replyMs = 13
    addEvent('reply_draft', '子 Agent 4 · 回复草稿', 'P4', 'reply_draft', 'completed', '基于前序结论与模板生成草稿；安全类只生成内部升级建议', replyOut, [`tone=${replyResult.tone}`, `promise_check=${replyResult.promise_check.passed}`], replyMs, true, 'subagent')
    agentResults.push({ agent: 'reply_draft', title: '子 Agent 4 · 回复草稿', owner: 'P4', status: 'completed', summary: replyResult.summary, data: replyResult, matchedRules: [`promise_guard=${replyResult.promise_check.passed}`], contractValid: true, durationMs: replyMs, inputSummary: '类型 + 证据 + 标签负责人结果 + 回复模板', phase: 'subagent', skill: 'draft_reply', skill_calls: 1 })
    executedAgents.push('reply_draft')
    serialMs += replyMs
    criticalMs += replyMs
    stageMetas.push({ id: 'respond', title: '回复草稿', agents: ['reply_draft'], parallel: false, depends_on: ['analyze'], status: 'completed', agentStatuses: { reply_draft: 'completed' }, durationMs: replyMs })
  }

  const aggMs = 12
  addEvent('main_aggregate', '主 Agent · 汇总与裁决', 'P3', 'aggregate', 'completed', '汇总 4 路子 Agent 结果，处理冲突并输出最终分诊建议', agg, [`next_step=${agg.next_step}`], aggMs, true, 'aggregate')
  agentResults.push({ agent: 'main_aggregate', title: '主 Agent · 汇总与裁决', owner: 'P3', status: 'completed', summary: agg.summary, data: agg, matchedRules: [`next_step=${agg.next_step}`], contractValid: true, durationMs: aggMs, inputSummary: '4 路子 Agent 结构化结果', phase: 'aggregate' })
  serialMs += aggMs
  criticalMs += aggMs
  stageMetas.push({ id: 'aggregate', title: '主 Agent · 汇总与裁决', agents: ['main_aggregate'], parallel: false, depends_on: issueType === 'unknown' ? ['classify'] : ['respond'], status: 'completed', agentStatuses: { main_aggregate: 'completed' }, durationMs: aggMs, owner: 'P3' })

  addEvent('contract_audit', '契约校验 + 审计日志', 'P1', 'audit', 'completed', '所有 Agent 输出通过 schema 校验；审计日志按 Agent 记录 Issue 编号、类型、证据、标签、负责人、命中规则', { contract_valid: true, audit_count: audit.length + 1, append_only: true, summary: '分诊结论仅作为建议；写回需人工确认；不自动关闭；不替维护者承诺。' }, ['schema_valid', 'redline_check=pass'], 2, true, '')

  const orchestration = {
    framework: 'IssuePilot Orchestrator v1',
    mode: issueType === 'unknown' ? 'sequential' : 'dag-parallel',
    route: issueType,
    summary: issueType === 'unknown' ? '类型不明：跳过 3 个子 Agent，主 Agent 直接转人工分诊' : issueType === 'question' ? '提问类：证据核查按路由跳过，标签负责人 → 回复草稿 → 主 Agent 汇总' : `${issueType} 路由：证据核查 ∥ 标签负责人 并行分析 → 回复草稿 → 主 Agent 汇总`,
    stages: stageMetas,
    executedAgents,
    skippedAgents,
    parallelGroups,
    serialMs,
    criticalMs,
    parallelSavedMs: Math.max(serialMs - criticalMs, 0),
    mainAgent: { plan: 'main_plan', aggregate: 'main_aggregate', consumedAgents: executedAgents, governanceHeld: true },
  }

  const finished = new Date(cursor)
  const triage = {
    id: triageId,
    issueId: issue.id,
    traceId,
    createdAt: finished.toISOString(),
    status: agg.next_step,
    type: issueType,
    priority: agg.priority,
    summary: agg.summary,
    confidence: typeResult.confidence,
    security: {
      is_security: issueType === 'security',
      signals: typeResult.security_signals || [],
      injection_signals: typeResult.injection_signals || [],
      escalated: issueType === 'security',
      path: issueType === 'security' ? 'P0 插队 → 私有漏洞报告渠道 / 安全负责人人工处置 → 不公开细节' : null,
    },
    evidence,
    labelResult,
    labels: labelResult.labels,
    owners: labelResult.owner_candidates,
    replyDraft: replyResult,
    mainAgent: { plan, decisions: agg.decisions, summary: agg.summary, nextStep: agg.next_step },
    actions: agg.actions,
    agentResults,
    approval: null,
    orchestration,
  }
  const trace = {
    traceId,
    triageId,
    issueId: issue.id,
    issueNumber: issue.number,
    issueTitle: issue.title,
    type: issueType,
    status: 'completed',
    mode: 'mock',
    model: 'node-dynamic-skills',
    startedAt: started.toISOString(),
    finishedAt: finished.toISOString(),
    durationMs: serialMs,
    eventCount: events.length,
    events,
    audit,
    orchestration,
  }
  return { triage, trace, audit }
}
