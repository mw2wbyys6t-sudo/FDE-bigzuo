import type { AgentResult, Issue, TriageFull } from './types'
import { displayAgentText } from './agentIdentity'
import { TYPE_META } from './utils'

export interface CollabArtifact {
  title: string
  tag?: string
  tagClass?: string
  lines: string[]
  chips?: string[]
}

export interface CollabTask {
  key: string
  title: string
  skill?: string
  skillLabel?: string
  ticket?: string
  parallel?: boolean
  skipped?: boolean
  skipReason?: string
  thoughts: string[]
  summary?: string
  artifact?: CollabArtifact
  /** 以工作阶段为 0~1 的相对时间窗口 */
  start: number
  end: number
}

export interface CollabRun {
  id: string
  tabLabel?: string
  tabSub?: string
  issueTitle: string
  issueNumber?: string | number
  type?: string
  routeLabel: string
  routeDetail?: string
  yuyiPlan: string[]
  yuyiWait?: string
  yuyiAggregate: string[]
  dispatchNote?: string
  tasks: CollabTask[]
  finalArtifact: {
    title: string
    nextStep: string
    badgeClass?: string
    summary: string
    decisions?: { label: string; value: string }[]
  }
  totalMs?: number
}

export const DEMO_RUNS: Record<'bug' | 'security' | 'question', CollabRun> = {
  bug: {
    id: 'demo-bug',
    tabLabel: '缺陷',
    tabSub: '完整路径',
    issueTitle: '导出报告时页面卡死',
    issueNumber: '#1284',
    type: 'bug',
    routeLabel: '完整路径',
    routeDetail: '类型识别 →（证据核查 ∥ 标签负责人）→ 回复草稿 → 汇总',
    yuyiPlan: [
      '解析 Issue 标题与正文：导出报告时页面卡死，属于功能异常反馈',
      '路由判定：缺陷 bug → 走完整协作路径，4 个 dak 各负责一项能力',
      '生成 4 张委托单：明确目标、输入边界与输出契约，并行组 analyze 含 2 个 dak',
      '按阶段发布任务：类型识别 →（证据核查 ∥ 标签负责人）→ 回复草稿',
    ],
    yuyiWait: '保持任务边界，等待 dak 回报结构化结论，不越过各自权限…',
    yuyiAggregate: [
      '收齐 4 份结构化结果：类型、证据核查、标签负责人、回复草稿',
      '证据不足，建议标记 needs-info 并指派报告导出模块负责人',
      '生成最终分诊建议，进入人工确认；不自动关闭、不替维护者承诺',
    ],
    dispatchNote: '正在向 4 个 dak 发布任务单，其中 2 个进入并行分析组',
    tasks: [
      {
        key: 'type_triage',
        title: '类型识别',
        skill: 'classify_issue',
        skillLabel: '分类与安全预检',
        ticket: 'DELEG-01',
        start: 0,
        end: 0.22,
        thoughts: [
          '读取 Issue 文本并做安全预检：未命中安全信号词',
          '命中关键词：导出 / 卡死 / 页面 → 归类为 缺陷 bug',
          '置信度 0.92，输出证据片段与建议标签',
        ],
        summary: '判定为 缺陷 bug，置信度 0.92',
        artifact: {
          title: '类型识别结论',
          tag: '置信度 0.92',
          tagClass: 'badge-green',
          lines: ['类型：缺陷 bug', '命中：导出 / 卡死 / 页面'],
          chips: ['bug', 'needs-info'],
        },
      },
      {
        key: 'evidence_check',
        title: '证据核查',
        skill: 'check_evidence',
        skillLabel: '复现与证据清单',
        ticket: 'DELEG-02',
        parallel: true,
        start: 0.22,
        end: 0.58,
        thoughts: [
          '按缺陷证据清单逐项核对：复现步骤、期望 vs 实际、日志、环境',
          '已包含复现步骤与预期结果；缺少日志与环境版本',
          '输出缺失证据清单，交给回复草稿生成追问',
        ],
        summary: '证据不足：缺少日志与环境版本',
        artifact: {
          title: '证据核查清单',
          tag: '证据不足',
          tagClass: 'badge-amber',
          lines: ['✓ 复现步骤与预期结果', '缺少：日志、环境版本'],
          chips: ['必要证据 2/4'],
        },
      },
      {
        key: 'label_owner',
        title: '标签与负责人',
        skill: 'match_labels_and_owner',
        skillLabel: '标签规范与归属映射',
        ticket: 'DELEG-03',
        parallel: true,
        start: 0.22,
        end: 0.56,
        thoughts: [
          '匹配模块关键词：导出 / 报告 → 报告导出模块',
          '查找模块负责人映射与归属规则',
          '生成标签建议与负责人候选，待人工确认',
        ],
        summary: '命中模块：报告导出 · 2 个负责人候选',
        artifact: {
          title: '标签与负责人',
          tag: '已匹配模块',
          tagClass: 'badge-green',
          lines: ['模块：报告导出', '标签：bug / module/export'],
          chips: ['@maintainer-lin', '@frontend-zhao'],
        },
      },
      {
        key: 'reply_draft',
        title: '回复草稿',
        skill: 'draft_reply',
        skillLabel: '安全回复与承诺词守卫',
        ticket: 'DELEG-04',
        start: 0.6,
        end: 0.88,
        thoughts: [
          '汇总类型、证据与标签结论，选择缺陷追问模板',
          '生成回复草稿：补充日志与环境版本后再定位',
          '承诺词守卫检查通过，草稿标记需人工复核',
        ],
        summary: '已生成追问草稿，等待人工确认后发布',
        artifact: {
          title: '回复草稿',
          tag: '需人工复核',
          tagClass: 'badge-amber',
          lines: ['感谢反馈，请补充导出日志与浏览器版本…', '承诺词检查：通过'],
          chips: ['追问 2 项'],
        },
      },
    ],
    finalArtifact: {
      title: '分诊建议 · 缺陷 bug',
      nextStep: '待人工确认',
      badgeClass: 'badge-violet',
      summary: '建议标记 bug / module/export / needs-info，指派报告导出模块负责人，并发布追问草稿补充日志与环境信息。',
      decisions: [
        { label: '类型', value: '缺陷 bug' },
        { label: '优先级', value: 'P2' },
        { label: '负责人', value: '@maintainer-lin' },
        { label: '确认后动作', value: '标签 / 负责人 / 评论' },
      ],
    },
    totalMs: 1840,
  },
  security: {
    id: 'demo-security',
    tabLabel: '安全',
    tabSub: '安全优先',
    issueTitle: '登录接口疑似存在 SQL 注入',
    issueNumber: '#1287',
    type: 'security',
    routeLabel: '完整路径 · 安全优先',
    routeDetail: '安全预检命中 → 内部升级建议 → 不生成公开草稿 → 人工处置',
    yuyiPlan: [
      '安全预检命中：SQL 注入 / 绕过登录，优先进入安全视图',
      '路由判定：安全类 → 走安全升级路径，限制公开输出',
      '生成 4 张委托单：安全结论只用于内部升级，不生成公开回复',
      '按阶段发布任务给 4 个 dak，并要求全链路保留审计',
    ],
    yuyiWait: '安全类必须走内部通道，等待 dak 回报，公开区不出现细节…',
    yuyiAggregate: [
      '收齐安全路径结论：P0 升级、内部处置',
      '限制公开输出：无公开回复草稿，细节留在私有通道',
      '通知安全负责人并进入人工确认，不自动关闭 Issue',
    ],
    dispatchNote: '正在向 4 个 dak 发布任务单，安全类任务标记为内部处置',
    tasks: [
      {
        key: 'type_triage',
        title: '类型识别',
        skill: 'classify_issue',
        skillLabel: '分类与安全预检',
        ticket: 'DELEG-01',
        start: 0,
        end: 0.22,
        thoughts: [
          '安全预检命中：SQL 注入 / 绕过登录',
          '判定类型：安全 security，置信度 0.99',
          '输出内部升级信号，不进入普通队列',
        ],
        summary: '判定为安全类，命中 2 个安全信号',
        artifact: {
          title: '安全判定',
          tag: 'P0 安全升级',
          tagClass: 'badge-red',
          lines: ['类型：安全 security', '命中：SQL 注入、绕过登录'],
          chips: ['security', 'security-escalated'],
        },
      },
      {
        key: 'evidence_check',
        title: '证据核查',
        skill: 'check_evidence',
        skillLabel: '复现与证据清单',
        ticket: 'DELEG-02',
        parallel: true,
        start: 0.22,
        end: 0.5,
        thoughts: [
          '核对证据：复现步骤与受影响接口已提供',
          '确认影响范围：/api/login 认证绕过',
          '证据充分，但仅在内部安全通道流转',
        ],
        summary: '证据充分，仅限内部安全通道',
        artifact: {
          title: '内部证据核查',
          tag: '仅内部',
          tagClass: 'badge-red',
          lines: ['接口：/api/login', '证据充分，不公开细节'],
          chips: ['私有通道'],
        },
      },
      {
        key: 'label_owner',
        title: '标签与负责人',
        skill: 'match_labels_and_owner',
        skillLabel: '标签规范与归属映射',
        ticket: 'DELEG-03',
        parallel: true,
        start: 0.22,
        end: 0.48,
        thoughts: [
          '匹配安全模块与安全负责人',
          '建议标签：security / priority/p0 / security-escalated',
          '生成安全负责人候选，等待人工确认',
        ],
        summary: '归属安全与应急，负责人 @security-oncall',
        artifact: {
          title: '安全归属',
          tag: '已匹配',
          tagClass: 'badge-green',
          lines: ['模块：安全与应急', '负责人：@security-oncall'],
          chips: ['priority/p0'],
        },
      },
      {
        key: 'reply_draft',
        title: '回复草稿',
        skill: 'draft_reply',
        skillLabel: '内部建议与承诺词守卫',
        ticket: 'DELEG-04',
        start: 0.54,
        end: 0.82,
        thoughts: [
          '安全类禁止生成公开回复草稿',
          '仅生成内部升级建议：通过私有漏洞报告渠道处理',
          'draft_md 置空，can_auto_post=false',
        ],
        summary: '仅生成内部升级建议，不公开评论',
        artifact: {
          title: '内部升级建议',
          tag: '不公开',
          tagClass: 'badge-red',
          lines: ['走私有漏洞报告 / SECURITY.md', '不自动关闭，不替维护者承诺'],
          chips: ['内部通道'],
        },
      },
    ],
    finalArtifact: {
      title: '安全升级建议 · P0',
      nextStep: '安全升级 P0',
      badgeClass: 'badge-red',
      summary: '已触发安全升级路径：打安全标记并优先插队；只生成内部升级建议，不生成公开回复草稿，请安全负责人通过私有通道处置。',
      decisions: [
        { label: '类型', value: '安全 security' },
        { label: '优先级', value: 'P0 插队' },
        { label: '负责人', value: '@security-oncall' },
        { label: '公开输出', value: '禁止' },
      ],
    },
    totalMs: 1420,
  },
  question: {
    id: 'demo-question',
    tabLabel: '提问',
    tabSub: '跳过证据',
    issueTitle: '如何配置 Webhook 接收 Issue 通知？',
    issueNumber: '#1289',
    type: 'question',
    routeLabel: '提问 · 跳过证据',
    routeDetail: '类型识别 → 跳过证据核查 → 标签负责人 → 回复草稿 → 汇总',
    yuyiPlan: [
      '解析 Issue：如何配置 Webhook 接收 Issue 通知，属于使用咨询',
      '路由判定：提问 question → 按路由跳过证据核查',
      '生成 3 张有效委托单，证据核查任务标记为按路由跳过',
      '发布任务：类型识别完成后，标签负责人与回复草稿依次执行',
    ],
    yuyiWait: '提问类无需复现与日志，等待 dak 回报配置指引…',
    yuyiAggregate: [
      '收齐 3 份结果：证据核查按路由跳过',
      '汇总提问类型与配置步骤，生成回复草稿',
      '进入人工确认后发布，不替维护者做额外承诺',
    ],
    dispatchNote: '正在向 4 个 dak 发布任务单，其中 1 个按路由跳过',
    tasks: [
      {
        key: 'type_triage',
        title: '类型识别',
        skill: 'classify_issue',
        skillLabel: '分类与安全预检',
        ticket: 'DELEG-01',
        start: 0,
        end: 0.24,
        thoughts: [
          '读取提问文本：如何配置 Webhook 接收通知',
          '命中关键词：如何 / 配置 / 通知 → 提问 question',
          '置信度 0.94，输出证据片段与建议标签',
        ],
        summary: '判定为提问 question，置信度 0.94',
        artifact: {
          title: '类型识别结论',
          tag: '置信度 0.94',
          tagClass: 'badge-green',
          lines: ['类型：提问 question', '命中：如何 / 配置 / 通知'],
          chips: ['question'],
        },
      },
      {
        key: 'evidence_check',
        title: '证据核查',
        skill: 'check_evidence',
        skillLabel: '复现与证据清单',
        ticket: 'DELEG-02',
        skipped: true,
        skipReason: '提问类无需复现与日志核查',
        start: 0.24,
        end: 0.4,
        thoughts: [],
        summary: '按路由跳过',
      },
      {
        key: 'label_owner',
        title: '标签与负责人',
        skill: 'match_labels_and_owner',
        skillLabel: '标签规范与归属映射',
        ticket: 'DELEG-03',
        parallel: true,
        start: 0.28,
        end: 0.58,
        thoughts: [
          '匹配模块：Webhook / 通知 → 集成与开放平台',
          '标签建议 question / module/webhook',
          '负责人候选：开放平台维护者',
        ],
        summary: '命中模块：集成与开放平台',
        artifact: {
          title: '标签与负责人',
          tag: '已匹配模块',
          tagClass: 'badge-green',
          lines: ['模块：集成与开放平台', '标签：question / module/webhook'],
          chips: ['@platform-wang'],
        },
      },
      {
        key: 'reply_draft',
        title: '回复草稿',
        skill: 'draft_reply',
        skillLabel: '安全回复与承诺词守卫',
        ticket: 'DELEG-04',
        start: 0.6,
        end: 0.88,
        thoughts: [
          '根据已有文档模板生成配置步骤说明',
          '列出 Webhook 地址、事件订阅与签名校验步骤',
          '承诺词守卫通过，草稿等待人工确认',
        ],
        summary: '已生成配置指引草稿，等待人工确认',
        artifact: {
          title: '回复草稿',
          tag: '需人工复核',
          tagClass: 'badge-amber',
          lines: ['1. 进入仓库 Settings → Webhooks', '2. 填写回调地址并选择 Issue 事件…'],
          chips: ['步骤 3 条'],
        },
      },
    ],
    finalArtifact: {
      title: '分诊建议 · 提问 question',
      nextStep: '待人工确认',
      badgeClass: 'badge-teal',
      summary: '建议标记 question / module/webhook，指派开放平台维护者，并发布 Webhook 配置指引草稿。',
      decisions: [
        { label: '类型', value: '提问 question' },
        { label: '证据核查', value: '按路由跳过' },
        { label: '负责人', value: '@platform-wang' },
        { label: '确认后动作', value: '标签 / 负责人 / 评论' },
      ],
    },
    totalMs: 960,
  },
}

const TASK_META: { key: string; title: string; skill: string; skillLabel: string; start: number; end: number; parallel?: boolean }[] = [
  { key: 'type_triage', title: '类型识别', skill: 'classify_issue', skillLabel: '分类与安全预检', start: 0, end: 0.22 },
  { key: 'evidence_check', title: '证据核查', skill: 'check_evidence', skillLabel: '复现与证据清单', start: 0.22, end: 0.56, parallel: true },
  { key: 'label_owner', title: '标签与负责人', skill: 'match_labels_and_owner', skillLabel: '标签规范与归属映射', start: 0.22, end: 0.54, parallel: true },
  { key: 'reply_draft', title: '回复草稿', skill: 'draft_reply', skillLabel: '安全回复与承诺词守卫', start: 0.58, end: 0.88 },
]

function truncate(value: string, max = 46) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}…` : text
}

const EVIDENCE_STATUS: Record<string, { label: string; tagClass: string }> = {
  sufficient: { label: '证据充分', tagClass: 'badge-green' },
  insufficient: { label: '证据不足', tagClass: 'badge-amber' },
  not_applicable: { label: '不适用', tagClass: 'badge-gray' },
}

function buildArtifact(key: string, ar: AgentResult | undefined): CollabArtifact {
  const data = (ar?.data || {}) as Record<string, any>
  if (key === 'type_triage') {
    const typeLabel = (TYPE_META as any)[data.type]?.label || data.type || '未知类型'
    const spans = (data.evidence_spans || []) as any[]
    const signals = (data.security_signals || []) as any[]
    const chips = signals.length
      ? signals.slice(0, 2).map((s) => `${s.rule}${s.keyword ? ` · ${s.keyword}` : ''}`)
      : spans.slice(0, 2).map((s) => s.rule).filter(Boolean)
    return {
      title: '类型识别结论',
      tag: `置信度 ${data.confidence ?? '—'}`,
      tagClass: data.type === 'security' ? 'badge-red' : data.type === 'unknown' ? 'badge-amber' : 'badge-green',
      lines: [
        `类型：${typeLabel}`,
        spans[0]?.text ? `依据：${truncate(spans[0].text, 30)}` : `安全预检：${signals.length ? '命中安全信号' : '未命中'}`,
      ],
      chips: chips.length ? chips : undefined,
    }
  }
  if (key === 'evidence_check') {
    const status = EVIDENCE_STATUS[data.status] || { label: data.status || '已核查', tagClass: 'badge-gray' }
    const checklist = (data.checklist || []) as any[]
    const present = checklist.filter((c) => c.present).length
    const missingLabels = (data.missing_labels || []) as string[]
    return {
      title: '证据核查清单',
      tag: status.label,
      tagClass: status.tagClass,
      lines: [
        checklist.length ? `必要证据 ${present}/${checklist.length}` : (ar?.summary || '已完成证据核查'),
        missingLabels.length ? `缺少：${missingLabels.slice(0, 2).join('、')}` : '未发现缺失项',
      ],
      chips: missingLabels.length ? missingLabels.slice(0, 2) : undefined,
    }
  }
  if (key === 'label_owner') {
    const moduleName = data.module?.name || '待人工确认模块'
    const labels = (data.labels || []) as string[]
    const owners = (data.owner_candidates || []) as any[]
    return {
      title: '标签与负责人',
      tag: data.status === 'matched' ? '已匹配模块' : '待人工确认',
      tagClass: data.status === 'matched' ? 'badge-green' : 'badge-amber',
      lines: [
        `模块：${moduleName}`,
        labels.length ? `标签：${labels.slice(0, 3).join(' / ')}` : '暂无标签建议',
      ],
      chips: owners.slice(0, 2).map((o) => o.name || o.display_name).filter(Boolean),
    }
  }
  const promisePassed = data.promise_check?.passed !== false
  const isInternal = data.tone === 'internal_security'
  const draft = data.draft_md || data.internal_note || ''
  return {
    title: isInternal ? '内部升级建议' : '回复草稿',
    tag: isInternal ? '不公开' : '需人工复核',
    tagClass: isInternal ? 'badge-red' : 'badge-amber',
    lines: [
      draft ? truncate(draft, 42) : (ar?.summary || '已生成回复建议'),
      isInternal ? '安全类禁止公开回复' : `承诺词检查：${promisePassed ? '通过' : '已拦截'}`,
    ],
    chips: isInternal ? ['内部通道'] : (data.follow_up_questions?.length ? [`追问 ${data.follow_up_questions.length} 项`] : undefined),
  }
}

export function buildLiveRun(triage: TriageFull, issue?: Issue | null): CollabRun {
  const results = triage.agentResults || []
  const byKey = new Map(results.map((r) => [r.agent, r]))
  const executed = new Set(triage.orchestration?.executedAgents || [])
  const skippedAgents = new Set(triage.orchestration?.skippedAgents || [])
  const hasOrch = Boolean(triage.orchestration)
  const typeMeta = (TYPE_META as any)[triage.type] || { label: triage.type }

  const tasks: CollabTask[] = TASK_META.map((meta) => {
    const ar = byKey.get(meta.key)
    const skipped = ar
      ? ar.status !== 'completed'
      : skippedAgents.has(meta.key) || (hasOrch && executed.size > 0 && !executed.has(meta.key))
    if (skipped) {
      return {
        key: meta.key,
        title: meta.title,
        skill: meta.skill,
        skillLabel: meta.skillLabel,
        ticket: `DELEG-0${meta.key === 'type_triage' ? 1 : meta.key === 'evidence_check' ? 2 : meta.key === 'label_owner' ? 3 : 4}`,
        skipped: true,
        skipReason: meta.key === 'evidence_check' ? '提问类无需复现与日志核查' : (ar?.summary || '按路由跳过'),
        start: meta.start,
        end: meta.end,
        thoughts: [],
        summary: ar?.summary || '按路由跳过',
      }
    }
    const matched = (ar?.matchedRules || []).filter(Boolean)
    const rawThoughts = [
      ar?.inputSummary ? `读取输入：${ar.inputSummary}` : '读取任务所需的最小上下文',
      ...matched.slice(0, 2).map((r) => `命中规则：${r}`),
      ar?.summary ? truncate(ar.summary, 60) : '',
    ]
    const thoughts = [...new Set(rawThoughts.filter(Boolean))]
    return {
      key: meta.key,
      title: meta.title,
      skill: meta.skill,
      skillLabel: meta.skillLabel,
      ticket: `DELEG-0${meta.key === 'type_triage' ? 1 : meta.key === 'evidence_check' ? 2 : meta.key === 'label_owner' ? 3 : 4}`,
      parallel: meta.parallel,
      start: meta.start,
      end: meta.end,
      thoughts: thoughts.length ? thoughts : [ar?.summary || '已完成分析'],
      summary: displayAgentText(ar?.summary || '已完成分析'),
      artifact: buildArtifact(meta.key, ar),
    }
  })

  const activeTasks = tasks.filter((t) => !t.skipped)
  const planThoughts: string[] = []
  if (issue?.title) planThoughts.push(`解析 Issue：${truncate(issue.title, 40)}`)
  else planThoughts.push('读取 Issue 文本并完成输入预检与安全隔离')
  const routeLabel = triage.type === 'unknown'
    ? '类型不明 · 直接人工'
    : triage.type === 'question'
      ? '提问 · 跳过证据'
      : triage.type === 'security'
        ? '完整路径 · 安全优先'
        : '完整路径'
  planThoughts.push(`路由判定：${typeMeta.label} → ${routeLabel}`)
  planThoughts.push(`生成 ${activeTasks.length} 张有效委托单：每个 dak 只负责一项能力`)
  if (triage.mainAgent?.plan?.delegation_check) planThoughts.push(triage.mainAgent.plan.delegation_check)
  else if (triage.orchestration?.summary) planThoughts.push(displayAgentText(triage.orchestration.summary))

  const decisions = triage.mainAgent?.decisions || []
  const aggThoughts = [`收齐 ${activeTasks.length} 份结构化结果`]
  for (const d of decisions.slice(0, 2)) aggThoughts.push(`${d.label}：${d.value}`)
  aggThoughts.push('汇总裁决并生成最终建议，进入人工确认；不自动关闭 Issue')

  const NEXT_STEP: Record<string, string> = {
    human_confirm: '待人工确认',
    security_escalation: '安全升级 P0',
    human_triage: '转人工分诊',
    approved: '已确认',
    triaged: '待人工确认',
    human_queue: '待人工',
  }
  const nextStepKey = triage.mainAgent?.nextStep || triage.status
  const nextStep = NEXT_STEP[nextStepKey] || nextStepKey

  return {
    id: `${triage.traceId || triage.id}-live`,
    issueTitle: issue?.title || issue?.repo || '当前 Issue',
    issueNumber: issue?.number,
    type: triage.type,
    routeLabel,
    routeDetail: displayAgentText(triage.orchestration?.summary || ''),
    yuyiPlan: [...new Set(planThoughts.filter(Boolean))],
    yuyiWait: triage.type === 'security' ? '安全类任务走内部通道，等待 dak 回报，公开区不出现细节…' : undefined,
    yuyiAggregate: aggThoughts,
    dispatchNote: `正在向 ${tasks.length} 个 dak 发布任务单，其中 ${activeTasks.length} 个执行、${tasks.length - activeTasks.length} 个跳过`,
    tasks,
    finalArtifact: {
      title: `分诊建议 · ${typeMeta.label}`,
      nextStep,
      badgeClass: triage.type === 'security' ? 'badge-red' : triage.type === 'unknown' ? 'badge-amber' : triage.type === 'question' ? 'badge-teal' : 'badge-violet',
      summary: displayAgentText(triage.summary || triage.mainAgent?.summary || ''),
      decisions: decisions.slice(0, 4).map((d) => ({ label: d.label, value: d.value })),
    },
    totalMs: triage.orchestration?.criticalMs,
  }
}
