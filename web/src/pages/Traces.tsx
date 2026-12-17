import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Clock3, GitBranch, RefreshCw, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import type { TraceSummary } from '../types'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OwnerTag,
  PageHeader,
  TypeBadge,
} from '../components/ui'
import { formatDateTime, statusBadgeClass, statusLabel } from '../utils'

export function Traces() {
  const [items, setItems] = useState<TraceSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.traces()
      setItems(data.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading && items.length === 0) return <LoadingState label="正在读取运行轨迹…" />
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />

  const avg = items.length ? Math.round(items.reduce((s, i) => s + i.durationMs, 0) / items.length) : 0
  const totalEvents = items.reduce((s, i) => s + i.eventCount, 0)

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Audit & Traces"
        title="运行轨迹与审计"
        subtitle="按 Agent 记录输入、输出、决定与命中规则；支持事后倒查是哪个边界出了问题。"
        actions={
          <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--green-soft)] text-[var(--green)]">
            <GitBranch size={18} />
          </div>
          <div>
            <div className="font-display text-[24px] font-bold leading-none">{items.length}</div>
            <div className="mt-1 text-[11.5px] text-[var(--muted)]">累计分诊轨迹</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--blue-soft)] text-[var(--blue)]">
            <Activity size={18} />
          </div>
          <div>
            <div className="font-display text-[24px] font-bold leading-none">{totalEvents}</div>
            <div className="mt-1 text-[11.5px] text-[var(--muted)]">审计事件总数</div>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--violet-soft)] text-[var(--violet)]">
            <Clock3 size={18} />
          </div>
          <div>
            <div className="font-display text-[24px] font-bold leading-none">{avg} ms</div>
            <div className="mt-1 text-[11.5px] text-[var(--muted)]">平均单次分诊耗时</div>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <EmptyState title="还没有运行轨迹" description="在 Issue 详情页运行一次分诊，就会生成按 Agent 记录的完整轨迹。" />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto scroll-thin">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Trace ID</th>
                  <th>Issue</th>
                  <th>类型</th>
                  <th>Issue 状态</th>
                  <th>事件</th>
                  <th>耗时</th>
                  <th>时间</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.traceId} className="cursor-pointer">
                    <td>
                      <Link to={`/traces/${t.traceId}`} className="mono text-[12px] font-semibold text-[var(--green)] hover:underline">
                        {t.traceId}
                      </Link>
                    </td>
                    <td className="max-w-[300px]">
                      <Link to={`/traces/${t.traceId}`} className="block">
                        <div className="flex items-center gap-1.5">
                          <span className="mono text-[11.5px] text-[var(--muted)]">#{t.issueNumber}</span>
                          <span className="truncate text-[12.5px] font-medium text-[var(--ink)]">{t.issueTitle}</span>
                        </div>
                      </Link>
                    </td>
                    <td><TypeBadge type={t.type as any} /></td>
                    <td><span className={`badge ${statusBadgeClass(t.issueStatus)}`}>{statusLabel(t.issueStatus)}</span></td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-[12px] text-[#3d4d43]">
                        <ShieldCheck size={12} className="text-[var(--green)]" /> {t.eventCount}
                      </span>
                    </td>
                    <td className="mono text-[12px]">{t.durationMs} ms</td>
                    <td className="whitespace-nowrap text-[12px] text-[var(--muted)]">{formatDateTime(t.startedAt)}</td>
                    <td>
                      <Link to={`/traces/${t.traceId}`} className="inline-flex items-center text-[var(--muted)] hover:text-[var(--green)]">
                        <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
