import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { api } from '../api'
import type { SecurityResponse } from '../types'
import {
  ErrorState,
  LabelChips,
  LoadingState,
  PageHeader,
  PriorityBadge,
  StatusBadge,
} from '../components/ui'
import { timeAgo } from '../utils'

export function Security() {
  const [data, setData] = useState<SecurityResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAllCases, setShowAllCases] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await api.security())
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !data) return <LoadingState label="正在运行安全自检与回归…" />
  if (error && !data) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const reg = data.regression
  const cases = showAllCases ? reg.cases : reg.cases.slice(0, 12)

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Security Center"
        title="安全中心"
        subtitle="安全类零漏报、优先升级、不公开细节；安全预检与回归使用确定性规则（不是本地大模型），大模型推理统一走远端 API。"
        actions={
          <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> 重新自检
          </button>
        }
      />

      {reg.allRedlinesPassed ? (
        <div className="flex items-start gap-3 rounded-2xl border border-[#c4e2d3] bg-[linear-gradient(110deg,#edf8f2,#fbfffd)] p-4">
          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[var(--green)] text-white">
            <ShieldCheck size={18} />
          </div>
          <div>
            <div className="text-[13.5px] font-semibold text-[#0b4f3a]">治理红线自检全部通过</div>
            <div className="mt-0.5 text-[12px] text-[#315747]">
              安全回归 {reg.passed}/{reg.total} 命中安全路径或人工兜底，漏报 {reg.missed} 条；无自动关闭能力；承诺词全部拦截；安全类不生成公开草稿。
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-[#f0c9c4] bg-[var(--red-soft)] p-4">
          <AlertTriangle size={20} className="mt-0.5 flex-none text-[var(--red)]" />
          <div className="text-[13px] text-[#8a1b12]">
            存在未通过的安全红线，请立即排查下方失败项并补充回归用例。
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[var(--muted)]">安全 Issue 队列</span>
            <ShieldAlert size={16} className="text-[var(--red)]" />
          </div>
          <div className="font-display mt-1 text-[28px] font-bold leading-none text-[var(--red)]">{data.issues.length}</div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">P0 插队 · 私有通道</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">安全漏报回归</div>
          <div className="font-display mt-1 text-[28px] font-bold leading-none text-[var(--green)]">
            {reg.passed}/{reg.total}
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">漏报 {reg.missed} 条 · 失败 {reg.failed} 条</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">承诺词拦截测试</div>
          <div className="font-display mt-1 text-[28px] font-bold leading-none text-[var(--green)]">
            {reg.promiseTests.filter((t) => !t.passed).length}/{reg.promiseTests.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">全部拦截 · 草稿不承诺</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">红线自检</div>
          <div className="font-display mt-1 text-[28px] font-bold leading-none text-[var(--green)]">
            {reg.redlines.filter((r) => r.passed).length}/{reg.redlines.length}
          </div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">不自动关闭 · 写回需确认 · 不公开</div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[18px] font-bold">安全队列</h2>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">安全类始终置顶；只出内部升级建议，不生成公开回复草稿</p>
            </div>
            <span className="badge badge-red">P0</span>
          </div>
          <div className="space-y-2.5">
            {data.issues.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-4 py-6 text-center text-[12.5px] text-[var(--muted)]">
                暂无安全类 Issue
              </div>
            ) : (
              data.issues.map((issue) => (
                <Link
                  key={issue.id}
                  to={`/issues/${issue.id}`}
                  className="group block rounded-2xl border border-[#f0c9c4] bg-[linear-gradient(100deg,#fffafa,#fffdf8_45%)] p-4 transition hover:border-[var(--red)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={issue.triage?.priority ?? 'p0'} />
                        <StatusBadge status={issue.status} />
                        <span className="mono text-[11px] text-[var(--muted)]">#{issue.number}</span>
                      </div>
                      <h3 className="mt-1.5 text-[14px] font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--red)]">
                        {issue.title}
                      </h3>
                      <div className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--muted)]">
                        {issue.triage?.summary}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <LabelChips labels={issue.triage?.labels ?? issue.labels} max={3} />
                        <span className="text-[11px] text-[var(--muted)]">{timeAgo(issue.createdAt)}</span>
                      </div>
                    </div>
                    <ArrowRight size={16} className="mt-1 flex-none text-[var(--muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--red)]" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert size={16} className="text-[var(--red)]" />
            <h2 className="font-display text-[18px] font-bold">安全升级路径（SOP）</h2>
          </div>
          <ol className="space-y-2.5">
            {data.sop.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-[12px] leading-relaxed text-[#3f4e45]">
                <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-[var(--red-soft)] text-[10px] font-bold text-[var(--red)]">
                  {idx + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-4 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
            对应案例交付物：安全类升级路径、安全 Issue 漏报回归用例、不自动关闭与不替维护者承诺的治理红线。
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="card p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck size={16} className="text-[var(--green)]" />
            <h2 className="font-display text-[18px] font-bold">红线自检</h2>
          </div>
          <div className="space-y-2.5">
            {reg.redlines.map((r) => (
              <div key={r.name} className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[var(--ink)]">{r.name}</span>
                  {r.passed ? (
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--green)]">
                      <CheckCircle2 size={14} /> 通过
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--red)]">
                      <XCircle size={14} /> 未通过
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted)]">{r.detail}</div>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <div className="mb-2 text-[11.5px] font-semibold text-[var(--muted)]">承诺词拦截用例（全部应被拦截）</div>
            <div className="flex flex-wrap gap-1.5">
              {reg.promiseTests.map((t) => (
                <span key={t.phrase} className={`badge ${!t.passed ? 'badge-green' : 'badge-red'}`}>
                  {!t.passed ? '已拦截' : '未拦截'} · {t.phrase}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-4">
            <div>
              <h2 className="font-display text-[18px] font-bold">安全漏报回归用例</h2>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                全部 {reg.total} 条样本必须命中安全路径或人工兜底，不得漏成普通 Issue
              </p>
            </div>
            <span className="badge badge-green">漏报 {reg.missed}</span>
          </div>
          <div className="overflow-x-auto scroll-thin">
            <table className="tbl">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>用例</th>
                  <th>预测</th>
                  <th>命中信号</th>
                  <th>结果</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => (
                  <tr key={c.id}>
                    <td className="mono text-[11px] text-[var(--muted)]">{c.id}</td>
                    <td className="max-w-[260px] text-[12px]">{c.title}</td>
                    <td>
                      <span className={`badge ${c.predicted === 'security' ? 'badge-red' : 'badge-amber'}`}>{c.predicted}</span>
                    </td>
                    <td className="max-w-[170px]">
                      <div className="flex flex-wrap gap-1">
                        {c.signals?.length ? c.signals.map((s, i) => (
                          <span key={i} className="rounded bg-[var(--red-soft)] px-1.5 py-0.5 text-[10px] text-[var(--red)]">{s}</span>
                        )) : <span className="text-[11px] text-[var(--muted)]">—</span>}
                      </div>
                    </td>
                    <td>
                      {c.pass ? (
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--green)]">
                          <CheckCircle2 size={13} /> 通过
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--red)]">
                          <XCircle size={13} /> 漏报
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reg.cases.length > 12 && (
            <div className="border-t border-[var(--line-soft)] px-5 py-3 text-center">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowAllCases((v) => !v)}>
                {showAllCases ? '收起用例' : `查看全部 ${reg.cases.length} 条用例`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
