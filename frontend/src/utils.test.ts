import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cn,
  formatDateTime,
  isSecurityStatus,
  labelBadgeClass,
  prettyJson,
  priorityBadge,
  statusBadgeClass,
  statusLabel,
  STATUS_META,
  timeAgo,
  TYPE_META,
} from './utils'

describe('cn', () => {
  it('joins truthy class names with spaces', () => {
    expect(cn('a', 'b')).toBe('a b')
  })

  it('filters out false, null, undefined and empty strings', () => {
    expect(cn('a', false, null, undefined, '', 'b')).toBe('a b')
  })

  it('returns an empty string when no truthy values are given', () => {
    expect(cn(false, null, undefined, '')).toBe('')
  })
})

describe('formatDateTime', () => {
  it('returns a dash for missing or invalid input', () => {
    expect(formatDateTime()).toBe('—')
    expect(formatDateTime('')).toBe('—')
    expect(formatDateTime('not-a-date')).toBe('—')
  })

  it('formats as MM-DD HH:mm with zero-padded values', () => {
    const local = new Date(2026, 0, 2, 3, 4, 5)
    expect(formatDateTime(local.toISOString())).toBe('01-02 03:04')
  })

  it('pads month, day, hour and minute to two digits', () => {
    const local = new Date(2026, 10, 25, 14, 7, 0)
    expect(formatDateTime(local.toISOString())).toBe('11-25 14:07')
  })
})

describe('timeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 30, 12, 0, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns a dash for missing or invalid timestamps', () => {
    expect(timeAgo()).toBe('—')
    expect(timeAgo('')).toBe('—')
    expect(timeAgo('bad-date')).toBe('—')
  })

  it('returns 刚刚 for less than one minute', () => {
    expect(timeAgo(new Date(2026, 11, 30, 11, 59, 30).toISOString())).toBe('刚刚')
  })

  it('clamps future timestamps to 刚刚', () => {
    expect(timeAgo(new Date(2026, 11, 30, 12, 5, 0).toISOString())).toBe('刚刚')
  })

  it('formats minutes, hours and days', () => {
    expect(timeAgo(new Date(2026, 11, 30, 11, 55, 0).toISOString())).toBe('5 分钟前')
    expect(timeAgo(new Date(2026, 11, 30, 9, 50, 0).toISOString())).toBe('2 小时前')
    expect(timeAgo(new Date(2026, 11, 27, 11, 0, 0).toISOString())).toBe('3 天前')
  })

  it('falls back to absolute date time after 30 days', () => {
    const old = new Date(2026, 10, 1, 8, 30, 0)
    expect(timeAgo(old.toISOString())).toBe('11-01 08:30')
  })
})

describe('TYPE_META and STATUS_META', () => {
  it('contains all issue types', () => {
    expect(Object.keys(TYPE_META).sort()).toEqual(['bug', 'feature', 'question', 'security', 'unknown'])
    expect(TYPE_META.bug.label).toBe('缺陷 bug')
    expect(TYPE_META.security.badge).toBe('badge-red')
  })

  it('contains all issue statuses', () => {
    expect(Object.keys(STATUS_META).sort()).toEqual(['approved', 'human_queue', 'pending', 'security_escalated', 'triaged'])
  })
})

describe('priorityBadge', () => {
  it('maps known priorities to badge classes', () => {
    expect(priorityBadge('p0')).toBe('badge-red')
    expect(priorityBadge('p1')).toBe('badge-orange')
    expect(priorityBadge('p2')).toBe('badge-gray')
  })

  it('falls back to badge-gray for unknown or missing priority', () => {
    expect(priorityBadge('p9')).toBe('badge-gray')
    expect(priorityBadge()).toBe('badge-gray')
  })
})

describe('labelBadgeClass', () => {
  it('maps security related labels to badge-red', () => {
    expect(labelBadgeClass('security')).toBe('badge-red')
    expect(labelBadgeClass('security-escalated')).toBe('badge-red')
    expect(labelBadgeClass('priority/p0')).toBe('badge-red')
  })

  it('maps bug and p1 labels to badge-orange', () => {
    expect(labelBadgeClass('bug')).toBe('badge-orange')
    expect(labelBadgeClass('priority/p1')).toBe('badge-orange')
  })

  it('maps the remaining known labels', () => {
    expect(labelBadgeClass('feature')).toBe('badge-blue')
    expect(labelBadgeClass('question')).toBe('badge-teal')
    expect(labelBadgeClass('needs-info')).toBe('badge-amber')
    expect(labelBadgeClass('needs-confirm')).toBe('badge-amber')
    expect(labelBadgeClass('needs-triage')).toBe('badge-violet')
    expect(labelBadgeClass('module/api')).toBe('badge-green')
    expect(labelBadgeClass('priority/p2')).toBe('badge-gray')
  })

  it('falls back to badge-gray for unknown labels', () => {
    expect(labelBadgeClass('something-else')).toBe('badge-gray')
    expect(labelBadgeClass('')).toBe('badge-gray')
  })
})

describe('statusLabel and statusBadgeClass', () => {
  it('returns mapped labels and badges', () => {
    expect(statusLabel('pending')).toBe('待分诊')
    expect(statusLabel('approved')).toBe('已确认')
    expect(statusBadgeClass('security_escalated')).toBe('badge-red')
  })

  it('returns original/fallback for unknown statuses', () => {
    expect(statusLabel('custom')).toBe('custom')
    expect(statusBadgeClass('custom')).toBe('badge-gray')
  })
})

describe('isSecurityStatus', () => {
  it('is true only for security_escalated', () => {
    expect(isSecurityStatus('security_escalated')).toBe(true)
    expect(isSecurityStatus('pending')).toBe(false)
    expect(isSecurityStatus('')).toBe(false)
  })
})

describe('prettyJson', () => {
  it('pretty prints JSON with two-space indentation', () => {
    expect(prettyJson({ a: 1, b: [2, 3] })).toBe('{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}')
  })

  it('falls back to String(value) when serialization fails', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(prettyJson(circular)).toBe('[object Object]')
  })

  it('serializes bigint failures via fallback', () => {
    expect(prettyJson(BigInt(10))).toBe('10')
  })
})
