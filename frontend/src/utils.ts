import type { IssueStatus, IssueType } from './types'

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

export function formatDateTime(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const mi = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${mi}`
}

export function timeAgo(iso?: string) {
  if (!iso) return '—'
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return '—'
  const diff = Math.max(0, Date.now() - t)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return `${mins} 分钟前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`
  return formatDateTime(iso)
}

export const TYPE_META: Record<IssueType, { label: string; badge: string; dot: string }> = {
  bug: { label: '缺陷 bug', badge: 'badge-orange', dot: 'bg-orange-600' },
  feature: { label: '需求 feature', badge: 'badge-blue', dot: 'bg-blue-600' },
  question: { label: '提问 question', badge: 'badge-teal', dot: 'bg-teal-600' },
  security: { label: '安全 security', badge: 'badge-red', dot: 'bg-red-700' },
  unknown: { label: '待人工 unknown', badge: 'badge-amber', dot: 'bg-amber-600' },
}

export const STATUS_META: Record<string, { label: string; badge: string }> = {
  pending: { label: '待分诊', badge: 'badge-gray' },
  triaged: { label: '待人工确认', badge: 'badge-blue' },
  approved: { label: '已确认', badge: 'badge-green' },
  human_queue: { label: '待人工', badge: 'badge-violet' },
  security_escalated: { label: '安全升级 P0', badge: 'badge-red' },
}

export function priorityBadge(priority?: string) {
  if (priority === 'p0') return 'badge-red'
  if (priority === 'p1') return 'badge-orange'
  if (priority === 'p2') return 'badge-gray'
  return 'badge-gray'
}

export function labelBadgeClass(label: string) {
  if (label === 'security' || label === 'security-escalated' || label === 'priority/p0') return 'badge-red'
  if (label === 'priority/p1' || label === 'bug') return 'badge-orange'
  if (label === 'feature') return 'badge-blue'
  if (label === 'question') return 'badge-teal'
  if (label === 'needs-info' || label === 'needs-confirm') return 'badge-amber'
  if (label === 'needs-triage') return 'badge-violet'
  if (label.startsWith('module/')) return 'badge-green'
  if (label === 'priority/p2') return 'badge-gray'
  return 'badge-gray'
}

export function statusLabel(status: string) {
  return STATUS_META[status]?.label ?? status
}

export function statusBadgeClass(status: string) {
  return STATUS_META[status]?.badge ?? 'badge-gray'
}

export function isSecurityStatus(status: IssueStatus | string) {
  return status === 'security_escalated'
}

export function prettyJson(value: unknown) {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}
