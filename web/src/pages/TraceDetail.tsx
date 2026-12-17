import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Code2,
  FileText,
  GitBranch,
  ShieldCheck,
} from 'lucide-react'
import { api } from '../api'
import type { Issue, TraceFull } from '../types'
import {
  ErrorState,
  LoadingState,
  OwnerTag,
  PageHeader,
  StatusBadge,
  TypeBadge,
} from '../components/ui'
import { formatDateTime, prettyJson } from '../utils'

const OWNER_DOT: Record<string, string> = {
  P1: 'bg-[var(--green)]',
  P2: 'bg-[var(--blue)]',
  P3: 'bg-[var(--violet)]',
  P4: 'bg-[var(--teal)]',
  P5: 'bg-[var(--orange)]',
}

export function TraceDetail() {
  const { traceId = '' } = useParams()
  const [trace, setTrace] = useState<TraceFull | null>(null)
  const [issue, setIssue] = useState<Issue | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openEvent, setOpenEvent] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.trace(traceId)
      setTrace(data.trace)
      setIssue(data.issue)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [traceId])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <LoadingState label="正在读取审计轨迹…" />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!trace) return <ErrorState message="Trace 不存在" />

  return (
    <div className="space-y-5">
      <div className="animate-in">
        <Link to="/traces" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--muted)] hover:text-[var(--green)]">
          <ArrowLeft size={14} /> 返回运行轨迹
        </Link>
        <PageHeader
          eyebrow="Trace Detail"
          title="运行轨迹详情"
          subtitle={`Trace ${trace.traceId} · 按 Agent 记录输入摘要、输出、命中规则与契约校验结果`}
          actions={
            <>
              {issue && (
                <Link to={`/issues/${issue.id}`} className="btn btn-primary btn-sm">
                  <FileText size={13} /> 打开 Issue #{issue.number}
                </Link>
              )}
            </>
          }
        />
      </div>

      <div className="card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-gray mono">#{trace.issueNumber}</span>
              <TypeBadge type={trace.type as any} />
              {issue && <StatusBadge status={issue.status} />}
              <span className="badge badge-green">
                <CheckCircle2 size={12} /> 轨迹完成
              </span>
            </div>
            <h2 className="font-display mt-2 truncate text-[20px] font-bold">{trace.issueTitle}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[var(--muted)]">
              <span className="mono">{trace.traceId}</span>
              <span>·</span>
              <span>开始 {formatDateTime(trace.startedAt)}</span>
              <span>·</span>
              <span>耗时 {trace.durationMs} ms</span>
              <span>·</span>
              <span>{trace.eventCount} 个事件</span>
            </div>
          </div>
          <div className="grid flex-none grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2">
              <div className="font-display text-[19px] font-bold leading-none">{trace.durationMs}</div>
              <div className="mt-1 text-[10.5px] text-[var(--muted)]">耗时 ms</div>
            </div>
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2">
              <div className="font-display text-[19px] font-bold leading-none">{trace.eventCount}</div>
              <div className="mt-1 text-[10.5px] text-[var(--muted)]">事件数</div>
            </div>
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2">
              <div className="font-display text-[19px] font-bold leading-none">{trace.audit.length}</div>
              <div className="mt-1 text-[10.5px] text-[var(--muted)]">审计记录</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <GitBranch size={16} className="text-[var(--green)]" />
            <h3 className="font-display text-[17px] font-bold">执行时间线</h3>
            <span className="ml-auto text-[11.5px] text-[var(--muted)]">点击「输出 JSON」查看结构化字段</span>
          </div>

          <div className="relative space-y-3 pl-6">
            <div className="absolute bottom-2 left-[9px] top-2 w-px bg-[var(--line)]" />
            {trace.events.map((ev) => {
              const isSkipped = ev.status === 'skipped'
              const isOpen = openEvent === ev.id
              return (
                <div key={ev.id} className="relative">
                  <span
                    className={`absolute -left-6 top-4 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-[var(--surface)] ${
                      isSkipped ? 'bg-[#c9c2b2]' : OWNER_DOT[ev.owner] ?? 'bg-[var(--green)]'
                    }`}
                  />
                  <div className={`rounded-2xl border px-4 py-3.5 ${isSkipped ? 'border-dashed border-[var(--line)] bg-[var(--surface-2)]' : 'border-[var(--line)] bg-white'}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--ink)]">{ev.title}</span>
                        <OwnerTag owner={ev.owner} />
                        <span className={`badge ${isSkipped ? 'badge-gray' : 'badge-green'}`}>
                          {isSkipped ? '已跳过' : '已完成'}
                        </span>
                        {ev.contractValid && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--green)]">
                            <ShieldCheck size={12} /> 契约通过
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                        <Clock3 size={12} /> {ev.durationMs} ms
                      </span>
                    </div>
                    <div className="mt-1.5 text-[12px] leading-relaxed text-[var(--muted)]">{ev.inputSummary}</div>
                    {ev.matchedRules?.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] text-[var(--muted)]">命中规则 / 信号：</span>
                        {ev.matchedRules.slice(0, 6).map((r) => (
                          <span key={r} className="rounded bg-[#f1ede2] px-1.5 py-0.5 text-[10.5px] text-[#4d5b52]">
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                    {ev.output?._harness?.steps?.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] text-[var(--muted)]">
                          Harness 步骤（{ev.output._harness.framework} · {ev.output._harness.step_count} 步 · {ev.output._harness.duration_ms} ms）：
                        </span>
                        {ev.output._harness.steps.map((s: any, idx: number) => (
                          <span
                            key={idx}
                            title={s.detail}
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              s.status === 'failed'
                                ? 'bg-[var(--red-soft)] text-[var(--red)]'
                                : s.kind === 'model'
                                  ? 'bg-[var(--violet-soft)] text-[var(--violet)]'
                                  : s.kind === 'guardrail' || s.kind === 'validate'
                                    ? 'bg-[var(--green-soft)] text-[var(--green)]'
                                    : 'bg-[#f1ede2] text-[#4d5b52]'
                            }`}
                          >
                            {s.kind}:{s.name}
                          </span>
                        ))}
                      </div>
                    )}
                    <button
                      onClick={() => setOpenEvent(isOpen ? null : ev.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--green)] hover:underline"
                    >
                      <Code2 size={13} /> {isOpen ? '收起输出 JSON' : '查看输出 JSON'}
                    </button>
                    {isOpen && (
                      <pre className="code-block mt-2 max-h-[340px] overflow-auto scroll-thin">{prettyJson(ev.output)}</pre>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={16} className="text-[var(--green)]" />
              <h3 className="font-display text-[16px] font-bold">关键信息</h3>
            </div>
            <div className="space-y-2.5 text-[12px]">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">Issue</span>
                <span className="mono font-medium">#{trace.issueNumber}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">类型</span>
                <TypeBadge type={trace.type as any} />
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">开始时间</span>
                <span className="font-medium">{formatDateTime(trace.startedAt)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">Trace ID</span>
                <span className="mono text-[11px]">{trace.traceId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)]">Triage ID</span>
                <span className="mono text-[11px]">{trace.triageId}</span>
              </div>
              {trace.mode && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)]">运行模式</span>
                  <span className="font-medium">
                    {trace.mode === 'mock' ? 'Mock 测试模式' : '远端大模型'}
                    {trace.model ? ` · ${trace.model}` : ''}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-4 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
              审计日志 append-only：记录每个 Agent 的输入摘要、输出、决定与命中规则，支持倒查是哪个边界出了问题。
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <FileText size={16} className="text-[var(--green)]" />
              <h3 className="font-display text-[16px] font-bold">审计记录（按 Agent）</h3>
            </div>
            <div className="max-h-[460px] space-y-2 overflow-auto scroll-thin pr-1">
              {trace.audit.map((a) => (
                <div key={a.id} className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-[11.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink)]">{a.agentTitle}</span>
                    <OwnerTag owner={a.owner} />
                  </div>
                  <div className="mt-1 text-[var(--muted)]">
                    {a.action} · {a.type} · {a.evidence}
                  </div>
                  {a.labels?.length > 0 && (
                    <div className="mt-1 text-[10.5px] text-[var(--muted)]">标签：{a.labels.join('、')}</div>
                  )}
                  {a.ownerCandidate && a.ownerCandidate !== '—' && (
                    <div className="mt-0.5 text-[10.5px] text-[var(--muted)]">负责人候选：{a.ownerCandidate}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
