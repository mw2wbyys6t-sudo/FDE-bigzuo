import type { AgentResult, Issue, TraceFull, TriageFull } from './types'
import { displayAgentText } from './agentIdentity'
import { formatDateTime, statusLabel, TYPE_META } from './utils'

type AnyRecord = Record<string, any>

function typeLabel(type?: string) {
  return (TYPE_META as AnyRecord)[String(type || '')]?.label || type || '—'
}

function safeName(value: string) {
  return String(value || 'issue').replace(/[\\/:*?"<>|#\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
}

function formatMs(ms?: number) {
  if (ms === undefined || ms === null || Number.isNaN(Number(ms))) return '—'
  return `${ms} ms`
}

function decisionLines(triage: TriageFull) {
  const decisions = triage.mainAgent?.decisions || []
  if (!decisions.length) return []
  return decisions.map((d) => `| ${d.label} | ${d.value} | ${d.reason || '—'} |`)
}

function agentSectionMarkdown(ar: AgentResult, idx: number) {
  const lines: string[] = []
  lines.push(`### ${idx + 1}. ${displayAgentText(ar.title || ar.agent)}`)
  lines.push(`- 状态：${ar.status === 'completed' ? '已完成' : ar.status === 'skipped' ? '按路由跳过' : ar.status}`)
  lines.push(`- 耗时：${formatMs(ar.durationMs)}`)
  if (ar.summary) lines.push(`- 结论：${displayAgentText(ar.summary)}`)
  if (ar.matchedRules?.length) lines.push(`- 命中规则：${ar.matchedRules.join('、')}`)
  const data = (ar.data || {}) as AnyRecord
  if (ar.agent === 'type_triage') {
    lines.push(`- 类型：${typeLabel(data.type)}；置信度：${data.confidence ?? '—'}`)
    const spans = (data.evidence_spans || []) as AnyRecord[]
    if (spans.length) lines.push(`- 证据片段：${spans.map((s) => `「${s.text || ''}」(${s.rule || '依据'})`).join('；')}`)
    const sigs = (data.security_signals || []) as AnyRecord[]
    if (sigs.length) lines.push(`- 安全信号：${sigs.map((s) => `${s.rule || '信号'}${s.keyword ? ` / ${s.keyword}` : ''}`).join('；')}`)
  } else if (ar.agent === 'evidence_check') {
    lines.push(`- 证据结论：${data.status || '—'}`)
    const checklist = (data.checklist || []) as AnyRecord[]
    for (const c of checklist) {
      lines.push(`  - ${c.present ? '✓' : '✗'} ${c.item || c.key}${c.evidence ? `：${c.evidence}` : ''}`)
    }
    if (data.missing_labels?.length) lines.push(`- 缺少：${data.missing_labels.join('、')}`)
  } else if (ar.agent === 'label_owner') {
    if (data.module?.name) lines.push(`- 命中模块：${data.module.name}`)
    if (data.labels?.length) lines.push(`- 建议标签：${data.labels.join('、')}`)
    if (data.owner_candidates?.length) {
      lines.push(`- 负责人候选：${data.owner_candidates.map((o: AnyRecord) => `${o.display_name || o.name}${o.name ? ` (${o.name})` : ''}`).join('、')}`)
    }
  } else if (ar.agent === 'reply_draft') {
    lines.push(`- 语气：${data.tone || '—'}；承诺词检查：${data.promise_check?.passed ? '通过' : '已拦截'}`)
    if (data.internal_note) lines.push(`- 内部建议：${data.internal_note}`)
    if (data.draft_md) {
      lines.push('- 回复草稿：')
      lines.push('```markdown')
      lines.push(String(data.draft_md))
      lines.push('```')
    }
    if (data.follow_up_questions?.length) {
      lines.push(`- 追问项：${data.follow_up_questions.map((q: string) => `\n  - ${q}`).join('')}`)
    }
  }
  lines.push('')
  return lines.join('\n')
}

export function buildMarkdownReport(issue: Issue, triage: TriageFull, trace?: TraceFull | null) {
  const lines: string[] = []
  lines.push(`# IssuePilot 分诊报告`)
  lines.push('')
  lines.push(`- 生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`)
  lines.push(`- Issue：${issue.repo || 'local'} #${issue.number} · ${issue.title}`)
  lines.push(`- 提交者：${issue.author || '—'}`)
  lines.push(`- 创建时间：${formatDateTime(issue.createdAt)}`)
  lines.push(`- 类型：${typeLabel(triage.type)}；优先级：${(triage.priority || '—').toUpperCase()}；状态：${statusLabel(issue.status)}`)
  lines.push(`- 当前阶段：${triage.mainAgent?.nextStep || triage.status || '—'}`)
  lines.push(`- 模型：${trace?.model || triage.llm?.model || '规则兜底'}${trace?.llm?.calls ? `（${trace.llm.calls} 次调用）` : ''}`)
  lines.push('')
  lines.push('## 一、Yuyi 汇总裁决')
  lines.push('')
  lines.push(displayAgentText(triage.summary || ''))
  lines.push('')
  const decisionTable = decisionLines(triage)
  if (decisionTable.length) {
    lines.push('| 决策项 | 结论 | 依据 |')
    lines.push('| --- | --- | --- |')
    lines.push(...decisionTable)
    lines.push('')
  }
  lines.push('## 二、Issue 原文')
  lines.push('')
  lines.push('```text')
  lines.push(issue.body || '')
  lines.push('```')
  lines.push('')
  lines.push('## 三、dak 协作结果')
  lines.push('')
  const results = (triage.agentResults || []).filter((r) => ['type_triage', 'evidence_check', 'label_owner', 'reply_draft'].includes(r.agent))
  if (results.length) {
    results.forEach((ar, idx) => lines.push(agentSectionMarkdown(ar, idx)))
  } else {
    lines.push('暂无 dak 详细结果。')
    lines.push('')
  }
  if (triage.orchestration) {
    lines.push('## 四、编排与性能')
    lines.push('')
    lines.push(`- 路由：${triage.orchestration.route || '—'}；模式：${triage.orchestration.mode || '—'}`)
    lines.push(`- 说明：${displayAgentText(triage.orchestration.summary || '')}`)
    lines.push(`- 关键路径耗时：${formatMs(triage.orchestration.criticalMs)}；串行等价耗时：${formatMs(triage.orchestration.serialMs)}；并行节省：${formatMs(triage.orchestration.parallelSavedMs)}`)
    lines.push(`- 已执行：${(triage.orchestration.executedAgents || []).join('、') || '—'}；跳过：${(triage.orchestration.skippedAgents || []).join('、') || '无'}`)
    lines.push('')
  }
  lines.push('## 五、治理红线与人工确认')
  lines.push('')
  lines.push(`- 自动关闭：${triage.actions?.auto_close ? '开启' : '分诊流程无自动关闭能力；关闭需维护者人工确认'}`)
  lines.push(`- 写回确认：${triage.actions?.writes_require_human_approval ? '必须人工确认' : '未要求'}`)
  lines.push(`- 白名单动作：${(triage.actions?.allowed_writes || []).join('、') || '空'}`)
  lines.push(`- 人工确认状态：${triage.approval ? `已确认（${triage.approval.confirmedBy}）` : '待人工确认'}`)
  if (triage.approval) {
    lines.push(`- 已应用标签：${(triage.approval.appliedLabels || []).join('、') || '无'}；负责人：${triage.approval.appliedOwner || '无'}；公开回复：${triage.approval.commentPosted ? '已发布' : '未发布'}`)
  }
  lines.push('')
  if (trace?.events?.length) {
    lines.push('## 六、运行轨迹与审计')
    lines.push('')
    lines.push('| 时间 | Agent | 动作 | 状态 | 耗时 | 说明 |')
    lines.push('| --- | --- | --- | --- | --- | --- |')
    for (const ev of trace.events) {
      lines.push(`| ${formatDateTime(ev.startedAt)} | ${displayAgentText(ev.title || ev.agent)} | ${ev.action || '—'} | ${ev.status || '—'} | ${formatMs(ev.durationMs)} | ${String(ev.inputSummary || '').replace(/\|/g, '\\|')} |`)
    }
    lines.push('')
  }
  lines.push('---')
  lines.push('')
  lines.push('本报告由 IssuePilot（Yuyi × dak）生成，所有结论仅作为建议，真实写回必须由维护者人工确认；不自动关闭 Issue，不替维护者承诺。')
  return lines.join('\n')
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadMarkdownReport(issue: Issue, triage: TriageFull, trace?: TraceFull | null) {
  const md = buildMarkdownReport(issue, triage, trace)
  downloadTextFile(`IssuePilot-report-${safeName(String(issue.number))}-${safeName(issue.title)}.md`, md)
}

export function downloadJsonReport(issue: Issue, triage: TriageFull, trace?: TraceFull | null) {
  const payload = {
    generatedAt: new Date().toISOString(),
    generator: 'IssuePilot · Yuyi × dak',
    issue,
    triage,
    trace: trace || null,
  }
  downloadTextFile(`IssuePilot-report-${safeName(String(issue.number))}-${safeName(issue.title)}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
}

function escapeHtml(value: unknown) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function multilineHtml(value: unknown) {
  return escapeHtml(value).replace(/\n/g, '<br/>')
}

function buildReportHtml(issue: Issue, triage: TriageFull, trace?: TraceFull | null) {
  const decisions = triage.mainAgent?.decisions || []
  const results = (triage.agentResults || []).filter((r) => ['type_triage', 'evidence_check', 'label_owner', 'reply_draft'].includes(r.agent))
  const agentCards = results.map((ar, idx) => {
    const data = (ar.data || {}) as AnyRecord
    const rows: string[] = []
    rows.push(`<div class="ipr-kv"><span>状态</span><b>${escapeHtml(ar.status === 'completed' ? '已完成' : ar.status === 'skipped' ? '按路由跳过' : ar.status)}</b></div>`)
    rows.push(`<div class="ipr-kv"><span>耗时</span><b>${escapeHtml(formatMs(ar.durationMs))}</b></div>`)
    if (ar.summary) rows.push(`<div class="ipr-line">${escapeHtml(displayAgentText(ar.summary))}</div>`)
    if (ar.matchedRules?.length) rows.push(`<div class="ipr-meta">命中规则：${escapeHtml(ar.matchedRules.join('、'))}</div>`)
    if (ar.agent === 'type_triage') {
      rows.push(`<div class="ipr-line"><b>类型：</b>${escapeHtml(typeLabel(data.type))} · 置信度 ${escapeHtml(data.confidence ?? '—')}</div>`)
      const sigs = (data.security_signals || []) as AnyRecord[]
      if (sigs.length) rows.push(`<div class="ipr-line"><b>安全信号：</b>${escapeHtml(sigs.map((s) => `${s.rule || '信号'}${s.keyword ? ` / ${s.keyword}` : ''}`).join('；'))}</div>`)
    } else if (ar.agent === 'evidence_check') {
      rows.push(`<div class="ipr-line"><b>证据结论：</b>${escapeHtml(data.status || '—')}${data.missing_labels?.length ? `（缺少 ${escapeHtml(data.missing_labels.join('、'))}）` : ''}</div>`)
    } else if (ar.agent === 'label_owner') {
      if (data.module?.name) rows.push(`<div class="ipr-line"><b>模块：</b>${escapeHtml(data.module.name)}</div>`)
      if (data.labels?.length) rows.push(`<div class="ipr-line"><b>标签：</b>${escapeHtml(data.labels.join('、'))}</div>`)
      if (data.owner_candidates?.length) rows.push(`<div class="ipr-line"><b>负责人候选：</b>${escapeHtml(data.owner_candidates.map((o: AnyRecord) => o.display_name || o.name).join('、'))}</div>`)
    } else if (ar.agent === 'reply_draft') {
      if (data.internal_note) rows.push(`<div class="ipr-note danger">${escapeHtml(data.internal_note)}</div>`)
      if (data.draft_md) rows.push(`<div class="ipr-note">${multilineHtml(data.draft_md)}</div>`)
      if (data.follow_up_questions?.length) rows.push(`<div class="ipr-meta">追问项：${escapeHtml(data.follow_up_questions.join('；'))}</div>`)
    }
    return `<div class="ipr-agent"><div class="ipr-agent-head"><span class="ipr-index">0${idx + 1}</span><b>${escapeHtml(displayAgentText(ar.title || ar.agent))}</b></div>${rows.join('')}</div>`
  }).join('')

  const eventsRows = (trace?.events || []).map((ev) => `<tr><td>${escapeHtml(formatDateTime(ev.startedAt))}</td><td>${escapeHtml(displayAgentText(ev.title || ev.agent))}</td><td>${escapeHtml(ev.action || '—')}</td><td>${escapeHtml(ev.status || '—')}</td><td>${escapeHtml(formatMs(ev.durationMs))}</td><td>${escapeHtml(ev.inputSummary || '')}</td></tr>`).join('')

  return `
  <style>
    .ipr-root { width: 794px; padding: 52px 54px 46px; background: #fff; color: #17241e; font-family: "PingFang SC","Noto Sans SC","Microsoft YaHei",Arial,sans-serif; font-size: 12px; line-height: 1.7; box-sizing: border-box; }
    .ipr-root * { box-sizing: border-box; }
    .ipr-top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f6b4f; padding-bottom: 16px; margin-bottom: 20px; }
    .ipr-brand { display: flex; align-items: center; gap: 10px; }
    .ipr-logo { width: 42px; height: 42px; border-radius: 12px; background: linear-gradient(135deg,#12805d,#0b4636); color: #f0d795; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; }
    .ipr-title { font-size: 24px; font-weight: 800; font-family: Georgia,"Songti SC",serif; letter-spacing: .5px; }
    .ipr-sub { font-size: 10.5px; color: #5a675f; margin-top: 2px; }
    .ipr-stamp { text-align: right; font-size: 10.5px; color: #5a675f; line-height: 1.65; }
    .ipr-stamp b { color: #0f6b4f; font-size: 12px; }
    .ipr-issue { background: linear-gradient(120deg,#f3faf6,#fffdf8); border: 1px solid #d8e8df; border-radius: 12px; padding: 14px 16px; margin-bottom: 18px; }
    .ipr-issue h2 { margin: 0 0 6px; font-size: 17px; font-weight: 800; }
    .ipr-issue-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 10.5px; color: #5a675f; }
    .ipr-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
    .ipr-badge { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; background: #e7f4ee; color: #0f6b4f; border: 1px solid #c4e2d3; }
    .ipr-badge.red { background: #fdf0ee; color: #b42318; border-color: #f0c9c4; }
    .ipr-badge.amber { background: #fff7e0; color: #9a6700; border-color: #ecd9a3; }
    .ipr-badge.violet { background: #f1ecfb; color: #6d28d9; border-color: #dacdf6; }
    .ipr-section { margin-top: 20px; }
    .ipr-section h3 { margin: 0 0 9px; font-size: 14.5px; font-weight: 800; color: #14201a; border-left: 3px solid #c8a24a; padding-left: 8px; }
    .ipr-summary { border-radius: 11px; background: linear-gradient(110deg,#f6f2fd,#fffdf8); border: 1px solid #e3dbf5; padding: 13px 15px; font-size: 12.5px; line-height: 1.8; color: #2d2440; }
    .ipr-table { width: 100%; border-collapse: collapse; margin-top: 9px; font-size: 11px; }
    .ipr-table th { background: #f6f2e8; color: #5a675f; text-align: left; padding: 7px 8px; border: 1px solid #e3ddcf; font-weight: 700; }
    .ipr-table td { padding: 7px 8px; border: 1px solid #ece7db; vertical-align: top; line-height: 1.6; }
    .ipr-agents { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .ipr-agent { border: 1px solid #e3ddcf; border-radius: 11px; padding: 11px 12px; background: #fffefb; break-inside: avoid; }
    .ipr-agent-head { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; font-size: 12px; }
    .ipr-index { width: 20px; height: 20px; border-radius: 6px; background: linear-gradient(135deg,#e7f4ee,#f6edd8); color: #0b4a37; font-size: 9px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
    .ipr-kv { display: flex; justify-content: space-between; font-size: 10.5px; color: #5a675f; margin-top: 2px; }
    .ipr-kv b { color: #17241e; }
    .ipr-line { font-size: 11px; margin-top: 4px; line-height: 1.65; }
    .ipr-meta { font-size: 10px; color: #5a675f; margin-top: 4px; line-height: 1.6; }
    .ipr-note { margin-top: 6px; padding: 8px 9px; border-radius: 8px; background: #faf7ef; border: 1px solid #ece7db; font-size: 10.5px; line-height: 1.65; white-space: normal; }
    .ipr-note.danger { background: #fdf0ee; border-color: #f0c9c4; color: #8a1b12; }
    .ipr-kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 9px; }
    .ipr-kpi { border: 1px solid #e3ddcf; border-radius: 10px; padding: 9px 10px; background: #fbf8f1; }
    .ipr-kpi span { display: block; font-size: 9.5px; color: #5a675f; }
    .ipr-kpi b { display: block; font-size: 14px; margin-top: 2px; color: #14201a; }
    .ipr-foot { margin-top: 24px; padding-top: 11px; border-top: 1px dashed #d8cfba; font-size: 10px; color: #5a675f; line-height: 1.7; text-align: center; }
  </style>
  <div class="ipr-root">
    <div class="ipr-top">
      <div class="ipr-brand">
        <div class="ipr-logo">IP</div>
        <div>
          <div class="ipr-title">IssuePilot 分诊报告</div>
          <div class="ipr-sub">Yuyi × dak 多智能体协作 · 治理红线与人工确认</div>
        </div>
      </div>
      <div class="ipr-stamp">
        <b>${escapeHtml(issue.repo || 'local')} #${escapeHtml(issue.number)}</b><br/>
        生成时间：${escapeHtml(new Date().toLocaleString('zh-CN', { hour12: false }))}<br/>
        模型：${escapeHtml(trace?.model || triage.llm?.model || '规则兜底')}
      </div>
    </div>

    <div class="ipr-issue">
      <h2>${escapeHtml(issue.title)}</h2>
      <div class="ipr-issue-meta">
        <span>提交者：${escapeHtml(issue.author || '—')}</span>
        <span>创建于：${escapeHtml(formatDateTime(issue.createdAt))}</span>
        <span>仓库：${escapeHtml(issue.repo || 'local')}</span>
      </div>
      <div class="ipr-badges">
        <span class="ipr-badge ${triage.type === 'security' ? 'red' : triage.type === 'question' ? '' : ''}">${escapeHtml(typeLabel(triage.type))}</span>
        <span class="ipr-badge amber">优先级 ${escapeHtml((triage.priority || '—').toUpperCase())}</span>
        <span class="ipr-badge violet">${escapeHtml(triage.mainAgent?.nextStep || statusLabel(issue.status))}</span>
        <span class="ipr-badge">${triage.approval ? '已人工确认' : '等待人工确认'}</span>
      </div>
    </div>

    <div class="ipr-section">
      <h3>一、Yuyi 汇总裁决</h3>
      <div class="ipr-summary">${escapeHtml(displayAgentText(triage.summary || ''))}</div>
      ${decisions.length ? `<table class="ipr-table"><thead><tr><th style="width:18%">决策项</th><th style="width:28%">结论</th><th>依据</th></tr></thead><tbody>${decisions.map((d) => `<tr><td>${escapeHtml(d.label)}</td><td><b>${escapeHtml(d.value)}</b></td><td>${escapeHtml(d.reason || '—')}</td></tr>`).join('')}</tbody></table>` : ''}
    </div>

    <div class="ipr-section">
      <h3>二、Issue 原文</h3>
      <div class="ipr-note" style="background:#fbf9f3">${multilineHtml(issue.body || '')}</div>
    </div>

    <div class="ipr-section">
      <h3>三、dak 协作结果</h3>
      <div class="ipr-agents">${agentCards || '<div class="ipr-meta">暂无 dak 详细结果。</div>'}</div>
    </div>

    ${triage.orchestration ? `
    <div class="ipr-section">
      <h3>四、编排与性能</h3>
      <div class="ipr-meta">${escapeHtml(displayAgentText(triage.orchestration.summary || ''))}</div>
      <div class="ipr-kpi-row">
        <div class="ipr-kpi"><span>关键路径耗时</span><b>${escapeHtml(formatMs(triage.orchestration.criticalMs))}</b></div>
        <div class="ipr-kpi"><span>串行等价耗时</span><b>${escapeHtml(formatMs(triage.orchestration.serialMs))}</b></div>
        <div class="ipr-kpi"><span>并行节省</span><b>${escapeHtml(formatMs(triage.orchestration.parallelSavedMs))}</b></div>
      </div>
    </div>` : ''}

    <div class="ipr-section">
      <h3>五、治理红线与人工确认</h3>
      <table class="ipr-table">
        <tbody>
          <tr><th style="width:24%">自动关闭</th><td>分诊流程不自动关闭 Issue；关闭与合并只能在维护台人工确认后执行（安全类永不自动关闭）</td></tr>
          <tr><th>写回确认</th><td>所有真实写回必须由维护者人工确认</td></tr>
          <tr><th>白名单动作</th><td>${escapeHtml((triage.actions?.allowed_writes || []).join('、') || '空')}</td></tr>
          <tr><th>人工确认状态</th><td>${triage.approval ? `已确认（${escapeHtml(triage.approval.confirmedBy)}）` : '待人工确认'}</td></tr>
          ${triage.approval ? `<tr><th>已执行写回</th><td>标签：${escapeHtml((triage.approval.appliedLabels || []).join('、') || '无')}；负责人：${escapeHtml(triage.approval.appliedOwner || '无')}；公开回复：${triage.approval.commentPosted ? '已发布' : '未发布'}</td></tr>` : ''}
        </tbody>
      </table>
    </div>

    ${eventsRows ? `
    <div class="ipr-section">
      <h3>六、运行轨迹与审计</h3>
      <table class="ipr-table">
        <thead><tr><th style="width:14%">时间</th><th style="width:19%">Agent</th><th style="width:10%">动作</th><th style="width:9%">状态</th><th style="width:9%">耗时</th><th>说明</th></tr></thead>
        <tbody>${eventsRows}</tbody>
      </table>
    </div>` : ''}

    <div class="ipr-foot">
      本报告由 IssuePilot（Yuyi × dak）生成，所有结论仅作为建议，真实写回必须由维护者人工确认；不自动关闭 Issue，不替维护者承诺。
    </div>
  </div>`
}

export async function downloadPdfReport(issue: Issue, triage: TriageFull, trace?: TraceFull | null) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')])
  const wrapper = document.createElement('div')
  wrapper.style.position = 'fixed'
  wrapper.style.left = '-10000px'
  wrapper.style.top = '0'
  wrapper.style.width = '794px'
  wrapper.style.zIndex = '-1'
  wrapper.innerHTML = buildReportHtml(issue, triage, trace)
  document.body.appendChild(wrapper)
  try {
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)))
    const target = wrapper.querySelector<HTMLElement>('.ipr-root') || wrapper
    const canvas = await html2canvas(target, {
      scale: Math.min(2, Math.max(1.5, window.devicePixelRatio || 1.5)),
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    })
    const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const imgWidth = pageWidth
    const imgHeight = (canvas.height * imgWidth) / canvas.width
    const imageData = canvas.toDataURL('image/jpeg', 0.92)
    let heightLeft = imgHeight
    let position = 0
    pdf.addImage(imageData, 'JPEG', 0, position, imgWidth, imgHeight)
    heightLeft -= pageHeight
    while (heightLeft > 0.5) {
      position = heightLeft - imgHeight
      pdf.addPage()
      pdf.addImage(imageData, 'JPEG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight
    }
    pdf.save(`IssuePilot-report-${safeName(String(issue.number))}-${safeName(issue.title)}.pdf`)
  } finally {
    wrapper.remove()
  }
}
