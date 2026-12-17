import type { ReactNode } from 'react'
import { AlertCircle, Inbox, LoaderCircle, RefreshCw } from 'lucide-react'
import type { IssueType, OwnerCandidate } from '../types'
import {
  TYPE_META,
  labelBadgeClass,
  priorityBadge,
  statusBadgeClass,
  statusLabel,
} from '../utils'

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between animate-in">
      <div>
        {eyebrow && (
          <div className="mb-1.5 text-[11px] font-semibold tracking-[0.18em] text-[var(--green)] uppercase">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-[30px] font-bold leading-tight text-[var(--ink)] md:text-[34px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13.5px] text-[var(--muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function TypeBadge({ type }: { type: IssueType | null | undefined }) {
  if (!type) return <span className="badge badge-gray">未分诊</span>
  const meta = TYPE_META[type] ?? { label: type, badge: 'badge-gray' }
  return <span className={`badge ${meta.badge}`}>{meta.label}</span>
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusBadgeClass(status)}`}>{statusLabel(status)}</span>
}

export function PriorityBadge({ priority }: { priority?: string | null }) {
  if (!priority || priority === '—') return null
  return <span className={`badge ${priorityBadge(priority)} uppercase`}>{priority}</span>
}

export function LabelChips({ labels, max }: { labels: string[]; max?: number }) {
  if (!labels?.length) return <span className="text-xs text-[var(--muted)]">—</span>
  const shown = max ? labels.slice(0, max) : labels
  const rest = max ? labels.length - shown.length : 0
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((label) => (
        <span key={label} className={`badge ${labelBadgeClass(label)}`}>
          {label}
        </span>
      ))}
      {rest > 0 && <span className="badge badge-gray">+{rest}</span>}
    </div>
  )
}

export function OwnerChips({ owners }: { owners: OwnerCandidate[] }) {
  if (!owners?.length) return <span className="text-xs text-[var(--muted)]">待人工确认</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {owners.map((o) => (
        <span key={`${o.name}-${o.role}`} className="pill">
          <span className="font-semibold text-[var(--ink)]">{o.display_name}</span>
          <span className="mono text-[11px]">{o.name}</span>
          {o.role === '安全负责人' && <span className="text-[10px] text-[var(--red)]">安全</span>}
        </span>
      ))}
    </div>
  )
}

export function LoadingState({ label = '正在加载…' }: { label?: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-[var(--muted)]">
      <LoaderCircle size={22} className="animate-spin text-[var(--green)]" />
      <span className="text-[13px]">{label}</span>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex min-h-[200px] flex-col items-center justify-center gap-3 p-8 text-center">
      <AlertCircle size={24} className="text-[var(--red)]" />
      <div>
        <div className="font-semibold text-[var(--ink)]">加载失败</div>
        <div className="mt-1 text-[13px] text-[var(--muted)]">{message}</div>
      </div>
      {onRetry && (
        <button className="btn btn-ghost btn-sm" onClick={onRetry}>
          <RefreshCw size={13} /> 重试
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center text-[var(--muted)]">
      <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--green-soft)] text-[var(--green)]">
        <Inbox size={20} />
      </div>
      <div className="font-semibold text-[var(--ink)]">{title}</div>
      {description && <div className="max-w-md text-[13px]">{description}</div>}
    </div>
  )
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-[19px] font-bold text-[var(--ink)]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function OwnerTag({ owner }: { owner: string }) {
  const color =
    owner === 'P1'
      ? 'badge-green'
      : owner === 'P2'
        ? 'badge-blue'
        : owner === 'P3'
          ? 'badge-violet'
          : owner === 'P4'
            ? 'badge-teal'
            : owner === 'P5'
              ? 'badge-orange'
              : 'badge-gray'
  return <span className={`badge ${color}`}>{owner}</span>
}
