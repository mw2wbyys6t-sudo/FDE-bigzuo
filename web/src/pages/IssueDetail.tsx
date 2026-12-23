import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  FileText,
  GitBranch,
  LoaderCircle,
  Lock,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag,
  UserRound,
  X,
  XCircle,
} from 'lucide-react'
import { api } from '../api'
import type { AgentResult, Issue, TriageFull } from '../types'
import {
  ErrorState,
  LabelChips,
  LoadingState,
  OwnerChips,
  OwnerTag,
  PriorityBadge,
  StatusBadge,
  TypeBadge,
} from '../components/ui'
import { formatDateTime, labelBadgeClass, prettyJson, timeAgo } from '../utils'

const SUBAGENT_META: Record<string, { index: string; icon: typeof Bot; tone: string }> = {
  type_triage: { index: '01', icon: Tag, tone: 'violet' },
  evidence_check: { index: '02', icon: FileText, tone: 'teal' },
  label_owner: { index: '03', icon: UserRound, tone: 'teal' },
  reply_draft: { index: '04', icon: MessageSquareText, tone: 'teal' },
}

const ACTION_LABELS: Record<string, { label: string; desc: string }> = {
  add_labels: { label: '应用建议标签', desc: '把建议标签写入 Issue（模拟）' },
  add_comment: { label: '发布回复草稿', desc: '确认后发布回复草稿（模拟）；安全类禁止公开回复' },

  assign_owner: { label: '分配负责人候选', desc: '指派给首位负责人候选（模拟）' },
}

function agentByKey(agentResults: AgentResult[] | undefined, key: string) {
  return agentResults?.find((a) => a.agent === key)
}

export function IssueDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [issue, setIssue] = useState<Issue | null>(null)
  const [triage, setTriage] = useState<TriageFull | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'triage' | 'approve' | 'reject' | ''>('')
  const [note, setNote] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.issue(id)
      setIssue(data.issue)
      setTriage(data.triage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!triage) {
      setSelected([])
      return
    }
    setSelected(triage.actions.allowed_writes)
  }, [triage?.id, triage?.status])

  const security = triage?.security?.is_security ?? false
  const approved = issue?.status === 'approved'
  const allowedWrites = useMemo(() => triage?.actions.allowed_writes ?? [], [triage])

  const toggleAction = (action: string) => {
    setSelected((prev) => (prev.includes(action) ? prev.filter((a) => a !== action) : [...prev, action]))
  }

  const handleTriage = async () => {
    if (!issue) return
    setBusy('triage')
    setNotice(null)
    try {
      const data = await api.triage(issue.id)
      setIssue(data.issue)
      setTriage(data.triage)
      setNotice({ type: 'success', text: '已完成分诊：主 Agent 与 4 个子 Agent 的结果已更新，等待人工确认。' })
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : '分诊失败' })
    } finally {
      setBusy('')
    }
  }

  const handleApprove = async () => {
    if (!issue) return
    if (selected.length === 0) {
      setNotice({ type: 'error', text: '至少选择一项白名单写回动作。' })
      return
    }
    setBusy('approve')
    setNotice(null)
    try {
      const data = await api.approve(issue.id, selected, note)
      setIssue(data.issue)
      setTriage(data.triage)
      setNote('')
      setNotice({ type: 'success', text: data.message })
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : '确认失败' })
    } finally {
      setBusy('')
    }
  }

  const handleReject = async () => {
    if (!issue) return
    setBusy('reject')
    setNotice(null)
    try {
      const data = await api.reject(issue.id, note || '维护者打回人工复核')
      setIssue(data.issue)
      if (data.triage) setTriage(data.triage)
      setNote('')
      setNotice({ type: 'success', text: data.message })
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : '打回失败' })
    } finally {
      setBusy('')
    }
  }

  const copyDraft = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setNotice({ type: 'error', text: '当前环境不支持剪贴板，请手动选择复制。' })
    }
  }

  if (loading) return <LoadingState label="正在读取 Issue 与分诊结果…" />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!issue) return <ErrorState message="Issue 不存在" />

  const t = triage
  const typeAgent = agentByKey(t?.agentResults, 'type_triage')
  const evidenceAgent = agentByKey(t?.agentResults, 'evidence_check')
  const labelAgent = agentByKey(t?.agentResults, 'label_owner')
  const replyAgent = agentByKey(t?.agentResults, 'reply_draft')
  const plan = t?.mainAgent?.plan as { plan?: { step: number; agent: string; owner: string; goal: string }[] } | undefined

  return (
    <div className="space-y-5">
      <div className="animate-in">
        <Link to="/issues" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--muted)] hover:text-[var(--green)]">
          <ArrowLeft size={14} /> 返回 Issue 工作台
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="badge badge-gray mono">#{issue.number}</span>
              <TypeBadge type={t?.type} />
              <PriorityBadge priority={t?.priority} />
              <StatusBadge status={issue.status} />
            </div>
            <h1 className="font-display break-words text-[26px] font-bold leading-tight text-[var(--ink)] md:text-[30px]">
              {issue.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--muted)]">
              <span>{issue.author}</span>
              <span>·</span>
              <span>{issue.repo}</span>
              <span>·</span>
              <span>{timeAgo(issue.createdAt)}</span>
              <span>·</span>
              <span>创建于 {formatDateTime(issue.createdAt)}</span>
              {issue.owner && (
                <>
                  <span>·</span>
                  <span className="font-medium text-[var(--green)]">负责人 {issue.owner}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
              <RefreshCw size={13} /> 刷新
            </button>
            <button className="btn btn-ghost btn-sm" onClick={handleTriage} disabled={busy === 'triage'}>
              {busy === 'triage' ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />}
              {t ? '重新分诊' : '运行分诊'}
            </button>
            {issue.traceId && (
              <Link to={`/traces/${issue.traceId}`} className="btn btn-primary btn-sm">
                <GitBranch size={13} /> 查看运行轨迹
              </Link>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] ${
            notice.type === 'success'
              ? 'border-[#c4e2d3] bg-[var(--green-soft)] text-[#0b4f3a]'
              : 'border-[#f0c9c4] bg-[var(--red-soft)] text-[#8a1b12]'
          }`}
        >
          {notice.type === 'success' ? <CheckCircle2 size={16} className="mt-0.5 flex-none" /> : <AlertTriangle size={16} className="mt-0.5 flex-none" />}
          <span className="flex-1">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px]">
        <div className="min-w-0 space-y-5">
          {/* Issue 原文 */}
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-[var(--green)]" />
                <h2 className="font-display text-[17px] font-bold">Issue 原文</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#ecd9a3] bg-[var(--amber-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--amber)]">
                <Lock size={11} /> 不可信输入 · 已隔离处理
              </span>
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 py-3.5 font-sans text-[13.5px] leading-relaxed text-[#2f3f36]">{issue.body}</pre>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] text-[var(--muted)]">当前已应用标签：</span>
                <LabelChips labels={issue.labels} />
              </div>
              {issue.appliedActions.length > 0 && (
                <span className="text-[11px] text-[var(--muted)]">已应用动作：{issue.appliedActions.join(' / ')}</span>
              )}
            </div>
          </section>

          {!t && (
            <section className="card flex flex-col items-center justify-center gap-3 p-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--green-soft)] text-[var(--green)]">
                <Sparkles size={22} />
              </div>
              <div>
                <h2 className="font-display text-[19px] font-bold">这条 Issue 还没有分诊</h2>
                <p className="mt-1 max-w-md text-[13px] text-[var(--muted)]">
                  点击「运行分诊」后，主 Agent 会生成委托规划，P1 编排器调用 4 个子 Agent，最后由主 Agent 汇总为建议；所有写回都需要你确认。
                </p>
              </div>
              <button className="btn btn-primary" onClick={handleTriage} disabled={busy === 'triage'}>
                {busy === 'triage' ? <LoaderCircle size={15} className="animate-spin" /> : <Sparkles size={15} />}
                运行分诊
              </button>
            </section>
          )}

          {t && (
            <>
              {/* 主 Agent 汇总 */}
              <section className="card overflow-hidden border-[#dacdf6] p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--violet-soft)] text-[var(--violet)]">
                      <Bot size={17} />
                    </div>
                    <div>
                      <h2 className="font-display text-[17px] font-bold leading-tight">主 Agent · 汇总与裁决</h2>
                      <div className="text-[11px] text-[var(--muted)]">P3 · 负责入口理解、委托规划、汇总裁决与最终建议；不执行调度</div>
                    </div>
                  </div>
                  <span className="badge badge-violet">next: {t.mainAgent?.nextStep ?? t.status}</span>
                </div>
                <div className="rounded-xl bg-[linear-gradient(110deg,#f6f2fd,#fffdf8)] p-4 text-[13.5px] leading-relaxed text-[#2d2440]">
                  {t.summary}
                </div>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {t.mainAgent?.decisions?.map((d) => (
                    <div key={d.key} className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-semibold text-[var(--muted)]">{d.label}</span>
                        <span className="text-[12px] font-semibold text-[var(--ink)]">{d.value}</span>
                      </div>
                      <div className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted)]">{d.reason}</div>
                    </div>
                  ))}
                </div>
                {plan?.plan && (
                  <details className="mt-4 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                    <summary className="cursor-pointer text-[12px] font-semibold text-[#4a405f]">
                      查看委托规划（{plan.plan.length} 步，交由 P1 编排调度器执行）
                    </summary>
                    <div className="mt-3 space-y-2">
                      {plan.plan.map((p) => (
                        <div key={p.step} className="flex items-start gap-2.5 text-[12px]">
                          <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-[var(--violet-soft)] text-[10px] font-bold text-[var(--violet)]">
                            {p.step}
                          </span>
                          <div>
                            <span className="font-semibold text-[var(--ink)]">{p.agent}</span>
                            <span className="ml-1.5 text-[var(--muted)]">· {p.goal}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </section>

              {/* 4 个子 Agent */}
              <section className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[19px] font-bold">4 个子 Agent 结果</h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">
                      P4 设计与实现 · 每个子 Agent 只读自己的边界，各自输出结构化结论
                    </p>
                  </div>
                  <Link to={`/traces/${t.traceId}`} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--green)] hover:underline">
                    查看完整轨迹 <ChevronRight size={13} />
                  </Link>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {/* 子 Agent 1 类型识别 */}
                  <SubAgentCard
                    agent={typeAgent}
                    meta={SUBAGENT_META.type_triage}
                    fallbackTitle="子 Agent 1 · 类型识别"
                    fallbackSummary="未执行"
                  >
                    {typeAgent && typeAgent.status === 'completed' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <TypeBadge type={typeAgent.data.type} />
                          <span className="pill">置信度 {typeAgent.data.confidence}</span>
                          {typeAgent.data.fallback && <span className="badge badge-amber">兜底：{typeAgent.data.fallback}</span>}
                          {typeAgent.data.requires_human && <span className="badge badge-amber">需人工确认</span>}
                        </div>
                        {typeAgent.data.evidence_spans?.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-[var(--muted)]">判定依据片段</div>
                            {typeAgent.data.evidence_spans.map((s: any, idx: number) => (
                              <div key={idx} className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 py-2 text-[11.5px] leading-relaxed text-[#3d4d43]">
                                <span className="mr-1.5 rounded bg-[var(--violet-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--violet)]">
                                  {s.rule}
                                </span>
                                {s.text || '—'}
                              </div>
                            ))}
                          </div>
                        )}
                        {typeAgent.data.security_signals?.length > 0 && (
                          <div className="rounded-xl border border-[#f0c9c4] bg-[var(--red-soft)] px-3 py-2.5">
                            <div className="mb-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--red)]">
                              <ShieldAlert size={13} /> 安全信号（任一命中即安全路径）
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {typeAgent.data.security_signals.map((s: any, idx: number) => (
                                <span key={idx} className="badge badge-red">
                                  {s.rule} · {s.keyword}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </SubAgentCard>

                  {/* 子 Agent 2 证据核查 */}
                  <SubAgentCard
                    agent={evidenceAgent}
                    meta={SUBAGENT_META.evidence_check}
                    fallbackTitle="子 Agent 2 · 证据核查"
                    fallbackSummary="未执行"
                  >
                    {evidenceAgent && evidenceAgent.status === 'completed' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`badge ${
                              evidenceAgent.data.status === 'sufficient'
                                ? 'badge-green'
                                : evidenceAgent.data.status === 'not_applicable'
                                  ? 'badge-gray'
                                  : 'badge-amber'
                            }`}
                          >
                            {evidenceAgent.data.status === 'sufficient'
                              ? '证据充分'
                              : evidenceAgent.data.status === 'not_applicable'
                                ? '不适用'
                                : '证据不足'}
                          </span>
                          {evidenceAgent.data.missing_labels?.length > 0 && (
                            <span className="text-[11.5px] text-[var(--amber)]">
                              缺少：{evidenceAgent.data.missing_labels.join('、')}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          {evidenceAgent.data.checklist?.map((c: any) => (
                            <div key={c.key} className="flex items-start gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 py-2 text-[12px]">
                              {c.present ? (
                                <Check size={14} className="mt-0.5 flex-none text-[var(--green)]" />
                              ) : (
                                <X size={14} className="mt-0.5 flex-none text-[var(--amber)]" />
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-[var(--ink)]">{c.item}</div>
                                {c.evidence && <div className="mt-0.5 line-clamp-2 text-[11px] text-[var(--muted)]">{c.evidence}</div>}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {evidenceAgent && evidenceAgent.status === 'skipped' && (
                      <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-3 py-3 text-[12px] text-[var(--muted)]">
                        按路由跳过证据核查（提问类无需复现与日志）。
                      </div>
                    )}
                  </SubAgentCard>

                  {/* 子 Agent 3 标签负责人 */}
                  <SubAgentCard
                    agent={labelAgent}
                    meta={SUBAGENT_META.label_owner}
                    fallbackTitle="子 Agent 3 · 标签负责人"
                    fallbackSummary="未执行"
                  >
                    {labelAgent && labelAgent.status === 'completed' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge ${labelAgent.data.status === 'matched' ? 'badge-green' : 'badge-amber'}`}>
                            {labelAgent.data.status === 'matched' ? '已匹配模块' : '待人工确认'}
                          </span>
                          {labelAgent.data.module && <span className="pill">{labelAgent.data.module.name}</span>}
                        </div>
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold text-[var(--muted)]">建议标签</div>
                          <LabelChips labels={labelAgent.data.labels ?? []} />
                        </div>
                        <div>
                          <div className="mb-1.5 text-[11px] font-semibold text-[var(--muted)]">负责人候选</div>
                          <OwnerChips owners={labelAgent.data.owner_candidates ?? []} />
                        </div>
                        {labelAgent.data.matched_keywords?.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                            命中关键词：
                            {labelAgent.data.matched_keywords.map((k: string) => (
                              <span key={k} className="rounded bg-[#f1ede2] px-1.5 py-0.5 text-[10.5px]">{k}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {labelAgent && labelAgent.status === 'skipped' && (
                      <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-3 py-3 text-[12px] text-[var(--muted)]">
                        类型不明，按路由跳过标签匹配，已转人工分诊。
                      </div>
                    )}
                  </SubAgentCard>

                  {/* 子 Agent 4 回复草稿 */}
                  <SubAgentCard
                    agent={replyAgent}
                    meta={SUBAGENT_META.reply_draft}
                    fallbackTitle="子 Agent 4 · 回复草稿"
                    fallbackSummary="未执行"
                  >
                    {replyAgent && replyAgent.status === 'completed' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {replyAgent.data.tone === 'internal_security' && (
                            <span className="badge badge-red">
                              <ShieldAlert size={12} /> 安全内部升级 · 不公开
                            </span>
                          )}
                          {replyAgent.data.draft_md && (
                            <span className="badge badge-gray">回复草稿</span>
                          )}
                          <span className="badge badge-amber">需人工复核</span>
                          <span className={`badge ${replyAgent.data.promise_check?.passed ? 'badge-green' : 'badge-red'}`}>
                            承诺词检查 {replyAgent.data.promise_check?.passed ? '通过' : '拦截'}
                          </span>
                        </div>

                        {replyAgent.data.internal_note && (
                          <div className="rounded-xl border border-[#f0c9c4] bg-[var(--red-soft)] px-3 py-3 text-[12px] leading-relaxed text-[#7c1a12]">
                            {replyAgent.data.internal_note}
                          </div>
                        )}

                        {replyAgent.data.draft_md && (
                          <div className="relative">
                            <pre className="whitespace-pre-wrap break-words rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3 pr-10 font-sans text-[12.5px] leading-relaxed text-[#2f3f36]">{replyAgent.data.draft_md}</pre>
                            <button
                              className="absolute right-2 top-2 rounded-lg border border-[var(--line)] bg-white p-1.5 text-[var(--muted)] hover:text-[var(--green)]"
                              onClick={() => copyDraft(replyAgent.data.draft_md)}
                              title="复制回复草稿"
                            >
                              {copied ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                          </div>
                        )}

                        {replyAgent.data.follow_up_questions?.length > 0 && (
                          <div>
                            <div className="mb-1.5 text-[11px] font-semibold text-[var(--muted)]">追问项（证据不足时生成）</div>
                            <ul className="space-y-1">
                              {replyAgent.data.follow_up_questions.map((q: string) => (
                                <li key={q} className="flex items-start gap-1.5 text-[12px] text-[#3d4d43]">
                                  <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-[var(--amber)]" />
                                  {q}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="text-[11px] text-[var(--muted)]">
                          can_auto_post: false · 不自动关闭 · 不替维护者承诺
                        </div>
                      </div>
                    )}
                    {replyAgent && replyAgent.status === 'skipped' && (
                      <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-3 py-3 text-[12px] text-[var(--muted)]">
                        类型不明，不生成回复草稿，转人工分诊。
                      </div>
                    )}
                  </SubAgentCard>
                </div>
              </section>

              {/* 审计摘要 */}
              <section className="card p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[var(--green)]" />
                    <h2 className="font-display text-[17px] font-bold">分诊依据与治理红线</h2>
                  </div>
                  <Link to={`/traces/${t.traceId}`} className="text-[12px] font-semibold text-[var(--green)] hover:underline">
                    完整审计轨迹 →
                  </Link>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[var(--muted)]">自动关闭</div>
                    <div className="mt-1 font-semibold text-[var(--green)]">不存在此能力</div>
                    <div className="mt-0.5 text-[11px] text-[var(--muted)]">动作白名单仅 {t.actions.allowed_writes.join(' / ') || '空'}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[var(--muted)]">写回确认</div>
                    <div className="mt-1 font-semibold text-[var(--ink)]">必须人工确认</div>
                    <div className="mt-0.5 text-[11px] text-[var(--muted)]">未确认前只展示建议，不写回</div>
                  </div>
                  <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                    <div className="text-[11px] font-semibold text-[var(--muted)]">维护者承诺</div>
                    <div className="mt-1 font-semibold text-[var(--ink)]">草稿不承诺</div>
                    <div className="mt-0.5 text-[11px] text-[var(--muted)]">承诺词拦截：{t.replyDraft?.promise_check?.passed ? '通过' : '已拦截'}</div>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* 右侧人工确认 */}
        <aside className="xl:sticky xl:top-6 xl:self-start">
          <div className="card overflow-hidden">
            <div className="border-b border-[var(--line)] bg-[var(--surface-2)] px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--green-deep)] text-[#d7f2e3]">
                  <UserRound size={16} />
                </div>
                <div>
                  <h2 className="font-display text-[17px] font-bold leading-tight">人工确认</h2>
                  <div className="text-[11px] text-[var(--muted)]">维护者决定是否写回；系统只出建议</div>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {!t && (
                <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-3.5 py-4 text-center text-[12.5px] text-[var(--muted)]">
                  运行分诊后，这里会出现人工确认选项。
                </div>
              )}

              {t && approved && t.approval && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#c4e2d3] bg-[var(--green-soft)] px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--green)]">
                      <CheckCircle2 size={15} /> 已由维护者确认
                    </div>
                    <div className="mt-1 text-[11.5px] text-[#315747]">
                      {formatDateTime(t.approval.approvedAt)} · {t.approval.confirmedBy}
                    </div>
                  </div>
                  <div className="space-y-2 text-[12px]">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[var(--muted)]">应用动作</span>
                      <span className="text-right font-medium text-[var(--ink)]">{t.approval.actions.join(' / ')}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[var(--muted)]">应用标签</span>
                      <div className="text-right">
                        <LabelChips labels={t.approval.appliedLabels} />
                      </div>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[var(--muted)]">指派负责人</span>
                      <span className="font-medium text-[var(--ink)]">{t.approval.appliedOwner ?? '—'}</span>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[var(--muted)]">公开回复</span>
                      <span className="font-medium text-[var(--ink)]">{t.approval.commentPosted ? '已发布（模拟）' : '未发布'}</span>
                    </div>
                    {t.approval.note && (
                      <div className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-[11.5px] text-[var(--muted)]">
                        备注：{t.approval.note}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
                    <span className="font-semibold text-[var(--green)]">未执行 any close 动作。</span> 系统没有关闭 Issue 的能力；安全类不允许公开回复。
                  </div>
                </div>
              )}

              {t && !approved && (
                <>
                  {security && (
                    <div className="rounded-xl border border-[#f0c9c4] bg-[var(--red-soft)] px-3.5 py-3">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--red)]">
                        <ShieldAlert size={15} /> 安全升级 P0 · 仅内部处理
                      </div>
                      <div className="mt-1.5 text-[11.5px] leading-relaxed text-[#8a3a33]">
                        {t.security.path || '安全类插队，走私有漏洞报告与安全负责人人工处置。'}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {t.security.signals?.slice(0, 3).map((s, idx) => (
                          <span key={idx} className="badge badge-red">{s.rule}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {t.type === 'unknown' ? (
                    <div className="rounded-xl border border-[#dacdf6] bg-[var(--violet-soft)] px-3.5 py-3 text-[12px] leading-relaxed text-[#4a2a8a]">
                      类型不明，已转人工分诊。未自动打标签、未生成回复、未关闭 Issue；你可以补充规则后重新分诊，或打回人工处理。
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="mb-2 text-[11.5px] font-semibold text-[var(--muted)]">选择写回动作（白名单）</div>
                        <div className="space-y-2">
                          {t.actions.allowed_writes.map((action) => {
                            const meta = ACTION_LABELS[action] ?? { label: action, desc: '' }
                            const checked = selected.includes(action)
                            return (
                              <label
                                key={action}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                                  checked
                                    ? 'border-[var(--green)] bg-[var(--green-soft)]/55'
                                    : 'border-[var(--line)] bg-[var(--surface-2)]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  className="mt-1 accent-[var(--green)]"
                                  checked={checked}
                                  onChange={() => toggleAction(action)}
                                />
                                <div>
                                  <div className="text-[12px] font-semibold text-[var(--ink)]">{meta.label}</div>
                                  <div className="text-[11px] leading-relaxed text-[var(--muted)]">{meta.desc}</div>
                                </div>
                              </label>
                            )
                          })}
                        </div>
                        {!allowedWrites.includes('add_comment') && (
                          <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-[var(--red-soft)] px-2.5 py-1.5 text-[11px] text-[#8a3a33]">
                            <Lock size={12} /> 安全类禁止公开回复；仅允许标签与负责人写回。
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="mb-1.5 block text-[11.5px] font-semibold text-[var(--muted)]">
                          确认备注（可选）
                        </label>
                        <textarea
                          className="textarea min-h-[68px] text-[12.5px]"
                          placeholder="例如：已复核，按建议分派；或说明打回原因…"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                        />
                      </div>

                      <div className="flex flex-col gap-2">
                        <button className="btn btn-primary w-full" onClick={handleApprove} disabled={busy !== ''}>
                          {busy === 'approve' ? <LoaderCircle size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                          确认应用（模拟写回）
                        </button>
                        <button className="btn btn-ghost w-full" onClick={handleReject} disabled={busy !== ''}>
                          {busy === 'reject' ? <LoaderCircle size={14} className="animate-spin" /> : <XCircle size={14} />}
                          打回人工
                        </button>
                      </div>
                    </>
                  )}

                  {t.type === 'unknown' && (
                    <button className="btn btn-ghost w-full" onClick={handleReject} disabled={busy !== ''}>
                      <XCircle size={14} /> 打回人工
                    </button>
                  )}

                  <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-[11px] leading-relaxed text-[var(--muted)]">
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                      <ShieldCheck size={12} className="text-[var(--green)]" /> 治理红线
                    </div>
                    未确认前不会写回；不自动关闭 Issue；不替维护者承诺；回复草稿默认需人工复核。
                  </div>
                </>
              )}

              {issue.traceId && (
                <Link
                  to={`/traces/${issue.traceId}`}
                  className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-[12px] font-medium text-[var(--ink)] transition hover:border-[var(--green)] hover:text-[var(--green)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 size={13} /> 查看完整审计轨迹
                  </span>
                  <ChevronRight size={14} />
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

function SubAgentCard({
  agent,
  meta,
  fallbackTitle,
  fallbackSummary,
  children,
}: {
  agent?: AgentResult
  meta: { index: string; icon: typeof Bot; tone: string }
  fallbackTitle: string
  fallbackSummary: string
  children: ReactNode
}) {
  const Icon = meta.icon
  const title = agent?.title ?? fallbackTitle
  const status = agent?.status ?? 'skipped'
  const summary = agent?.summary ?? fallbackSummary
  const tone = meta.tone === 'violet' ? 'violet' : 'teal'
  const iconStyle =
    tone === 'violet'
      ? 'bg-[var(--violet-soft)] text-[var(--violet)]'
      : 'bg-[var(--teal-soft)] text-[var(--teal)]'
  return (
    <div className="card flex flex-col p-5">
      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl ${iconStyle}`}>
            <Icon size={16} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold tracking-wider text-[var(--muted)]">{meta.index}</span>
              <h3 className="text-[13.5px] font-semibold leading-tight text-[var(--ink)]">{title}</h3>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
              <OwnerTag owner={agent?.owner ?? 'P4'} />
              <span>{agent ? `${agent.durationMs} ms` : '—'}</span>
            </div>
          </div>
        </div>
        <span className={`badge ${status === 'completed' ? 'badge-green' : 'badge-gray'}`}>
          {status === 'completed' ? '已完成' : '已跳过'}
        </span>
      </div>
      <p className="mb-3 text-[12px] leading-relaxed text-[var(--muted)]">{summary}</p>
      <div className="flex-1">{children}</div>
      {agent && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2.5 text-[10.5px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 size={11} className="text-[var(--green)]" /> 契约校验通过
          </span>
          <span className="truncate">规则：{agent.matchedRules?.slice(0, 2).join(' / ') || '—'}</span>
        </div>
      )}
    </div>
  )
}
