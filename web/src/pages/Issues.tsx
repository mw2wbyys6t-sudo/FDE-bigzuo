import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronDown,
  LoaderCircle,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react'
import { api } from '../api'
import type { Issue } from '../types'
import {
  EmptyState,
  ErrorState,
  LabelChips,
  LoadingState,
  OwnerChips,
  PageHeader,
  PriorityBadge,
  StatusBadge,
  TypeBadge,
} from '../components/ui'
import { formatDateTime, timeAgo } from '../utils'

const TYPE_FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'security', label: '安全' },
  { value: 'bug', label: '缺陷' },
  { value: 'feature', label: '需求' },
  { value: 'question', label: '提问' },
  { value: 'unknown', label: '待人工' },
]

const STATUS_OPTIONS = [
  { value: 'all', label: '全部状态' },
  { value: 'pending', label: '待分诊' },
  { value: 'triaged', label: '待人工确认' },
  { value: 'security_escalated', label: '安全升级 P0' },
  { value: 'human_queue', label: '待人工' },
  { value: 'approved', label: '已确认' },
]

export function Issues() {
  const navigate = useNavigate()
  const [items, setItems] = useState<Issue[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [status, setStatus] = useState('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newBody, setNewBody] = useState('')
  const [newAuthor, setNewAuthor] = useState('demo-user')
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.issues({ q, type, status })
      setItems(data.items)
      setTotal(data.total)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [q, type, status])

  useEffect(() => {
    load()
  }, [load])

  const handleTriage = async (issue: Issue) => {
    setBusyId(issue.id)
    setActionError('')
    try {
      await api.triage(issue.id)
      navigate(`/issues/${issue.id}`)
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '分诊失败')
    } finally {
      setBusyId(null)
    }
  }

  const handleCreate = async () => {
    setFormError('')
    if (newTitle.trim().length < 2 || newBody.trim().length < 2) {
      setFormError('请填写标题与正文（至少 2 个字）')
      return
    }
    setCreating(true)
    try {
      const res = await api.createIssue({ title: newTitle.trim(), body: newBody.trim(), author: newAuthor.trim() || 'demo-user' })
      setShowNew(false)
      setNewTitle('')
      setNewBody('')
      setNewAuthor('demo-user')
      await load()
      navigate(`/issues/${res.issue.id}`)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : '创建失败')
    } finally {
      setCreating(false)
    }
  }

  const resetFilters = () => {
    setQ('')
    setType('all')
    setStatus('all')
  }

  const hasFilter = q !== '' || type !== 'all' || status !== 'all'
  const securityCount = items.filter((i) => i.triage?.type === 'security').length

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Issue Workbench"
        title="Issue 工作台"
        subtitle="安全类始终置顶；每条结论都只是建议，写回由维护者人工确认。点击任意 Issue 查看分诊依据与 4 个子 Agent 结果。"
        actions={
          <button className="btn btn-primary btn-sm" onClick={() => setShowNew(true)}>
            <Plus size={14} /> 新建模拟 Issue
          </button>
        }
      />

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#f0c9c4] bg-[var(--red-soft)] px-4 py-3 text-[12.5px] text-[#8a1b12]">
          <ShieldAlert size={16} className="mt-0.5 flex-none" />
          <div className="flex-1">
            <div className="font-semibold">分诊未完成</div>
            <div className="mt-0.5 leading-relaxed">{actionError}</div>
          </div>
          <button onClick={() => setActionError('')} className="opacity-60 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              className="input pl-9"
              placeholder="搜索标题、正文、编号或提交者…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setType(f.value)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                  type === f.value
                    ? 'border-[var(--green)] bg-[var(--green)] text-white'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[#4f5e54] hover:border-[var(--line-strong)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              className="select appearance-none pr-8 text-[12.5px]"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--muted)]">
          <div className="flex items-center gap-2">
            <span>共 {total} 条</span>
            {securityCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--red-soft)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--red)]">
                <ShieldAlert size={12} /> {securityCount} 条安全置顶
              </span>
            )}
          </div>
          {hasFilter && (
            <button className="inline-flex items-center gap-1 text-[var(--green)] hover:underline" onClick={resetFilters}>
              <X size={12} /> 清除筛选
            </button>
          )}
        </div>
      </div>

      {loading && items.length === 0 ? (
        <LoadingState label="正在读取 Issue 队列…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState title="没有匹配的 Issue" description="换一个关键词或清除筛选条件；也可以点击右上角「新建模拟 Issue」体验分诊流程。" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((issue) => {
            const t = issue.triage
            const isSecurity = t?.type === 'security'
            return (
              <div
                key={issue.id}
                onClick={() => navigate(`/issues/${issue.id}`)}
                className={`group card card-hover relative cursor-pointer overflow-hidden p-4 pl-5 ${
                  isSecurity ? 'border-[#f0c9c4] bg-[linear-gradient(100deg,#fffafa,#fffdf8_38%)]' : ''
                }`}
              >
                {isSecurity && <div className="absolute inset-y-0 left-0 w-[4px] bg-[var(--red)]" />}
                <div className="flex flex-col gap-3 md:flex-row md:items-start">
                  <div
                    className={`hidden h-11 w-11 flex-none flex-col items-center justify-center rounded-2xl border text-[11px] font-bold sm:flex ${
                      isSecurity
                        ? 'border-[#f0c9c4] bg-[var(--red-soft)] text-[var(--red)]'
                        : 'border-[var(--line)] bg-[var(--surface-2)] text-[var(--muted)]'
                    }`}
                  >
                    <span className="leading-none">#{issue.number}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isSecurity && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--red)] px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-white">
                          <ShieldAlert size={11} /> P0 安全置顶
                        </span>
                      )}
                      <h3 className="text-[15px] font-semibold leading-snug text-[var(--ink)] transition group-hover:text-[var(--green)]">
                        {issue.title}
                      </h3>
                      <TypeBadge type={t?.type} />
                      <PriorityBadge priority={t?.priority} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 max-w-3xl text-[12.5px] leading-relaxed text-[var(--muted)]">
                      {issue.body.replace(/\n/g, ' ')}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11.5px] text-[var(--muted)]">
                      <span className="mono">#{issue.number}</span>
                      <span>·</span>
                      <span>{issue.author}</span>
                      <span>·</span>
                      <span>{timeAgo(issue.createdAt)}</span>
                      {t && (
                        <>
                          <span>·</span>
                          <span>{t.confidence ? `置信度 ${t.confidence}` : ''}</span>
                        </>
                      )}
                      {issue.owner && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-[var(--green)]">负责人 {issue.owner}</span>
                        </>
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <LabelChips labels={issue.labels.length ? issue.labels : t?.labels ?? []} max={4} />
                      {t && t.evidence.status === 'insufficient' && t.type !== 'security' && (
                        <span className="text-[11px] text-[var(--amber)]">
                          缺：{t.evidence.missing_labels?.join('、') || '证据'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-none flex-row items-center justify-between gap-2 md:flex-col md:items-end">
                    <StatusBadge status={issue.status} />
                    <div className="flex items-center gap-2">
                      {issue.status === 'pending' ? (
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={busyId === issue.id}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleTriage(issue)
                          }}
                        >
                          {busyId === issue.id ? <LoaderCircle size={13} className="animate-spin" /> : <Sparkles size={13} />}
                          运行分诊
                        </button>
                      ) : (
                        <span className="hidden text-[11.5px] text-[var(--muted)] md:inline">
                          {t?.owners?.[0]?.name ?? '待确认负责人'}
                        </span>
                      )}
                      <ArrowRight
                        size={16}
                        className="text-[var(--muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--green)]"
                      />
                    </div>
                  </div>
                </div>
                {isSecurity && t?.security.path && (
                  <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-[var(--red-soft)]/70 px-2.5 py-1.5 text-[11px] text-[#8a3a33]">
                    <ShieldAlert size={12} />
                    升级路径：{t.security.path}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1a14]/45 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-xl overflow-hidden p-0 animate-in">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
              <div>
                <h3 className="font-display text-[19px] font-bold">新建模拟 Issue</h3>
                <p className="text-[12px] text-[var(--muted)]">用于演示分诊流程，不会写入真实 GitHub 仓库</p>
              </div>
              <button className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-2)]" onClick={() => setShowNew(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="space-y-3.5 px-5 py-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#3f4e45]">标题</label>
                <input
                  className="input"
                  placeholder="例如：导出报告时页面卡死"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#3f4e45]">正文</label>
                <textarea
                  className="textarea min-h-[120px]"
                  placeholder="描述现象、复现步骤、环境信息…（可试试安全类或提示注入文本）"
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#3f4e45]">提交者</label>
                <input className="input" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} />
              </div>
              {formError && <div className="rounded-lg bg-[var(--red-soft)] px-3 py-2 text-[12px] text-[var(--red)]">{formError}</div>}
              <div className="flex justify-end gap-2 pt-1">
                <button className="btn btn-ghost btn-sm" onClick={() => setShowNew(false)}>
                  取消
                </button>
                <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={creating}>
                  {creating ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}
                  创建并进入详情
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
