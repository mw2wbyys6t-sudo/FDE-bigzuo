import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock3,
  Inbox,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserRound,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import type { StatsResponse } from '../types'
import {
  ErrorState,
  LabelChips,
  LoadingState,
  OwnerTag,
  PageHeader,
  PriorityBadge,
  SectionTitle,
  StatusBadge,
  TypeBadge,
} from '../components/ui'
import { formatDateTime, timeAgo } from '../utils'

export function Dashboard() {
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.stats()
      setStats(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !stats) return <LoadingState label="正在汇总今日分诊数据…" />
  if (error && !stats) return <ErrorState message={error} onRetry={load} />
  if (!stats) return null

  const { counts } = stats
  const totalTyped = stats.typeDistribution.reduce((sum, d) => sum + d.value, 0)

  const metrics = [
    {
      label: '待人工确认',
      value: counts.awaitingReview,
      hint: `其中安全升级 ${counts.security} 条`,
      icon: UserRound,
      tone: 'blue',
    },
    {
      label: '安全插队 P0',
      value: counts.security,
      hint: '已标记安全升级路径',
      icon: ShieldAlert,
      tone: 'red',
    },
    {
      label: '待分诊 / 待人工',
      value: counts.pending + counts.humanQueue,
      hint: `待分诊 ${counts.pending} · 待人工 ${counts.humanQueue}`,
      icon: Inbox,
      tone: 'amber',
    },
    {
      label: '平均分诊耗时',
      value: `${stats.avgTriageMs} ms`,
      hint: `已确认 ${counts.approved} 条 · 累计 ${counts.total} 条`,
      icon: Clock3,
      tone: 'green',
    },
  ]

  const toneMap: Record<string, { bg: string; text: string; border: string }> = {
    blue: { bg: 'var(--blue-soft)', text: 'var(--blue)', border: '#c9dafb' },
    red: { bg: 'var(--red-soft)', text: 'var(--red)', border: '#f0c9c4' },
    amber: { bg: 'var(--amber-soft)', text: 'var(--amber)', border: '#ecd9a3' },
    green: { bg: 'var(--green-soft)', text: 'var(--green)', border: '#c4e2d3' },
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="分诊总览"
        subtitle="维护者今天需要处理什么，一屏看清。安全 Issue 永远置顶，所有结论都只是建议，等待人工确认。"
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> 刷新
            </button>
            <Link to="/issues" className="btn btn-primary btn-sm">
              进入 Issue 工作台 <ArrowRight size={14} />
            </Link>
          </>
        }
      />

      {stats.llm?.mode === 'api' && !stats.llm.configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#f0c9c4] bg-[var(--red-soft)] p-4 animate-in">
          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[var(--red)] text-white">
            <AlertTriangle size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[13.5px] font-semibold text-[#7f1710]">未配置远端大模型 API</div>
            <div className="mt-0.5 text-[12px] leading-relaxed text-[#8a3a33]">
              请在本地 <code className="rounded bg-white/60 px-1 py-0.5">.env</code> 设置{' '}
              <code className="rounded bg-white/60 px-1 py-0.5">LLM_BASE_URL</code>、{' '}
              <code className="rounded bg-white/60 px-1 py-0.5">LLM_API_KEY</code>、{' '}
              <code className="rounded bg-white/60 px-1 py-0.5">LLM_MODEL</code> 后重启服务。大模型调用统一走远端 API，不在本地运行模型，
              也不会静默回退到规则替身；离线自动化测试请显式设置 <code className="rounded bg-white/60 px-1 py-0.5">ISSUEPILOT_MODE=mock</code>。
            </div>
          </div>
        </div>
      )}

      {stats.llm?.mode === 'mock' && (
        <div className="flex items-center gap-2 rounded-xl border border-[#ecd9a3] bg-[var(--amber-soft)] px-4 py-2.5 text-[12px] text-[#6f4b00]">
          <AlertTriangle size={14} />
          当前为 Mock 测试模式（确定性规则替身，仅用于自动化测试与离线演示）；正式运行请在 <code className="mx-0.5 rounded bg-white/60 px-1">.env</code> 配置远端大模型 API。
        </div>
      )}

      {counts.security > 0 && (
        <Link
          to="/security"
          className="group flex flex-col gap-3 rounded-2xl border border-[#f0c9c4] bg-[linear-gradient(110deg,#fdf0ee,#fff9f7)] p-4 transition hover:border-[var(--red)] sm:flex-row sm:items-center sm:justify-between animate-in"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-[var(--red)] text-white shadow-sm">
              <ShieldAlert size={18} />
            </div>
            <div>
              <div className="text-[14px] font-semibold text-[#7f1710]">
                有 {counts.security} 个安全 Issue 已优先升级至 P0
              </div>
              <div className="text-[12.5px] text-[#8a3a33]">
                安全类不生成公开回复草稿，不自动关闭；请安全负责人通过私有通道处置。
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--red)] group-hover:gap-2 transition-all">
            查看安全中心 <ArrowRight size={14} />
          </span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon
          const tone = toneMap[m.tone]
          return (
            <div key={m.label} className="card p-5 card-hover animate-in">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-medium text-[var(--muted)]">{m.label}</div>
                  <div className="font-display mt-1 text-[30px] font-bold leading-none text-[var(--ink)]">
                    {m.value}
                  </div>
                </div>
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ background: tone.bg, color: tone.text, border: `1px solid ${tone.border}` }}
                >
                  <Icon size={17} />
                </div>
              </div>
              <div className="mt-2.5 text-[11.5px] text-[var(--muted)]">{m.hint}</div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <SectionTitle title="Issue 类型分布" subtitle={`已分诊 ${totalTyped} 条`} />
          <div className="relative h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.typeDistribution.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={3}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {stats.typeDistribution
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.type} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e2dccd',
                    background: '#fffdf8',
                    fontSize: 12,
                    boxShadow: '0 10px 24px rgba(23,36,30,.08)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="font-display text-[26px] font-bold leading-none text-[var(--ink)]">{totalTyped}</div>
              <div className="mt-1 text-[11px] text-[var(--muted)]">已分诊</div>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
            {stats.typeDistribution.map((d) => (
              <div key={d.type} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="flex items-center gap-1.5 text-[#405046]">
                  <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                  {d.name}
                </span>
                <span className="font-semibold text-[var(--ink)]">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <SectionTitle
            title="近 7 天进件趋势"
            subtitle="累计进件与安全类数量；安全问题优先插队处理"
            action={
              <div className="flex items-center gap-3 text-[11.5px] text-[var(--muted)]">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--green)]" /> 全部进件</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--red)]" /> 安全类</span>
              </div>
            }
          />
          <div className="h-[238px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.trend} margin={{ top: 8, right: 10, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillAll" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0f6b4f" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0f6b4f" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="fillSec" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#b42318" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#b42318" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e9e3d5" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7b877f' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7b877f' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e2dccd',
                    background: '#fffdf8',
                    fontSize: 12,
                    boxShadow: '0 10px 24px rgba(23,36,30,.08)',
                  }}
                />
                <Area type="monotone" dataKey="issues" name="全部进件" stroke="#0f6b4f" strokeWidth={2} fill="url(#fillAll)" isAnimationActive={false} />
                <Area type="monotone" dataKey="security" name="安全类" stroke="#b42318" strokeWidth={2} fill="url(#fillSec)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <SectionTitle
            title="需要优先关注"
            subtitle="安全队列与待人工 Issue"
            action={
              <Link to="/issues" className="text-[12.5px] font-semibold text-[var(--green)] hover:underline">
                查看全部
              </Link>
            }
          />
          <div className="space-y-2.5">
            {[...stats.securityQueue, ...stats.humanQueue].length === 0 && (
              <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-4 py-8 text-center text-[12.5px] text-[var(--muted)]">
                {stats.llm?.mode === 'api' && !stats.llm.configured
                  ? '配置远端大模型 API 后，在 Issue 工作台点击「运行分诊」即可看到需要优先关注的队列。'
                  : '当前没有需要优先处理的安全 Issue 或待人工 Issue。'}
              </div>
            )}
            {[...stats.securityQueue, ...stats.humanQueue].slice(0, 5).map((issue) => (
              <Link
                key={issue.id}
                to={`/issues/${issue.id}`}
                className="group flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 py-3 transition hover:border-[var(--line-strong)] hover:bg-white"
              >
                <div
                  className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl text-[11px] font-bold ${
                    issue.triage?.type === 'security'
                      ? 'bg-[var(--red-soft)] text-[var(--red)]'
                      : 'bg-[var(--violet-soft)] text-[var(--violet)]'
                  }`}
                >
                  #{String(issue.number).slice(-2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[13.5px] font-semibold text-[var(--ink)] group-hover:text-[var(--green)]">
                      {issue.title}
                    </span>
                    {issue.triage?.type === 'security' && <PriorityBadge priority="p0" />}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--muted)]">
                    <span className="mono">#{issue.number}</span>
                    <span>·</span>
                    <span>{issue.author}</span>
                    <span>·</span>
                    <span>{timeAgo(issue.createdAt)}</span>
                    {issue.triage && <TypeBadge type={issue.triage.type} />}
                  </div>
                </div>
                <div className="hidden flex-none sm:block">
                  <StatusBadge status={issue.status} />
                </div>
                <ArrowRight size={15} className="flex-none text-[var(--muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--green)]" />
              </Link>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <SectionTitle
            title="Agent 健康状态"
            subtitle={
              stats.llm?.mode === 'mock'
                ? 'Mock 测试模式 · 仅用于离线测试'
                : stats.llm?.configured
                  ? '远程大模型 · 调用统一走远端 API'
                  : '远程大模型 · 等待配置 API'
            }
          />
          <div className="space-y-1">
            {stats.agentHealth.map((a) => (
              <div key={a.key} className="flex items-center gap-2.5 rounded-xl px-2 py-2.5 hover:bg-[var(--surface-2)]">
                <span className="h-2 w-2 flex-none rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,.12)]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium text-[var(--ink)]">{a.name}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {a.runs > 0 ? `${a.runs} 次运行 · 平均 ${a.avgMs} ms` : '尚未运行'}
                  </div>
                </div>
                <OwnerTag owner={a.owner} />
              </div>
            ))}
          </div>
          {stats.agentHealth.some((a) => a.avgMs > 0) && (
            <div className="mt-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] p-2.5">
              <div className="mb-1 flex items-center justify-between px-1 text-[10.5px] text-[var(--muted)]">
                <span>各 Agent 平均耗时（ms）</span>
                <span>远端模型耗时计入</span>
              </div>
              <div className="h-[168px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.agentHealth.map((a) => ({ ...a, shortName: a.name.replace(/^.*·\\s*/, '') }))}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9e3d5" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#7b877f' }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      width={90}
                      tick={{ fontSize: 10, fill: '#5f6c64' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value: number) => [`${value} ms`, '平均耗时']}
                      contentStyle={{
                        borderRadius: 12,
                        border: '1px solid #e2dccd',
                        background: '#fffdf8',
                        fontSize: 12,
                        boxShadow: '0 10px 24px rgba(23,36,30,.08)',
                      }}
                    />
                    <Bar dataKey="avgMs" fill="#0f6b4f" radius={[0, 4, 4, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <div className="mt-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] p-3 text-[11.5px] leading-relaxed text-[var(--muted)]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ink)]">
              <Sparkles size={13} className="text-[var(--green)]" /> 治理红线
            </div>
            只出分诊建议；写回需人工确认；不自动关闭 Issue；不替维护者承诺。
          </div>
        </div>
      </div>

      <div className="card p-5">
        <SectionTitle
          title="最近活动"
          subtitle="按 Agent 记录，可倒查分诊依据"
          action={
            <Link to="/traces" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--green)] hover:underline">
              <Activity size={13} /> 全部运行轨迹
            </Link>
          }
        />
        <div className="grid gap-2 md:grid-cols-2">
          {stats.recentActivity.length === 0 && (
            <div className="md:col-span-2 rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface-2)] px-4 py-6 text-center text-[12.5px] text-[var(--muted)]">
              还没有运行轨迹。运行一次分诊后，这里会按 Agent 记录分诊依据与活动。
            </div>
          )}
          {stats.recentActivity.slice(0, 8).map((item) => (
            <Link
              key={item.id}
              to={`/traces/${item.traceId}`}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-[var(--surface-2)]"
            >
              <div className="flex h-7 w-7 flex-none items-center justify-center rounded-lg bg-[var(--surface-2)] text-[10px] font-bold text-[var(--muted)]">
                #{String(item.issueNumber).slice(-2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] text-[var(--ink)]">
                  <span className="font-semibold">#{item.issueNumber}</span> · {item.agentTitle}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                  <OwnerTag owner={item.owner === 'human' ? 'human' : item.owner} />
                  <span>{formatDateTime(item.timestamp)}</span>
                </div>
              </div>
              <LabelChips labels={item.labels ?? []} max={1} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
