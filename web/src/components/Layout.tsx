import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import {
  GitBranch,
  Inbox,
  LayoutDashboard,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { cn } from '../utils'

const NAV_ITEMS = [
  { to: '/', label: '总览', icon: LayoutDashboard, end: true },
  { to: '/issues', label: 'Issue 工作台', icon: Inbox, end: false },
  { to: '/traces', label: '运行轨迹', icon: GitBranch, end: false },
  { to: '/config', label: '规则与数据', icon: SlidersHorizontal, end: false },
  { to: '/security', label: '安全中心', icon: ShieldAlert, end: false },
]

export function Layout({ children }: { children?: ReactNode }) {
  return (
    <div className="min-h-screen">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col overflow-y-auto bg-[var(--green-deep)] px-4 py-5 text-white lg:flex scroll-thin">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#d7f2e3] text-[var(--green-deep)] shadow-inner">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 7.5h14M5 12h9M5 16.5h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="18.5" cy="15.5" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M18.5 14.2v1.4l.9.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <div className="font-display text-[20px] font-bold leading-none tracking-wide">IssuePilot</div>
            <div className="mt-1 text-[10.5px] tracking-[0.16em] text-emerald-100/55 uppercase">Open Source Triage</div>
          </div>
        </div>

        <div className="mb-2 px-3 text-[10.5px] font-semibold tracking-[0.16em] text-emerald-100/45 uppercase">工作台</div>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn('sidebar-link', isActive && 'active')}
              >
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.to === '/security' && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#ff9b8f] shadow-[0_0_0_3px_rgba(255,155,143,0.16)]" />
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="mt-auto space-y-3 pt-8">
          <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-emerald-50">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
              </span>
              Mock 演示模式
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-emerald-100/60">
              无需真实 API Key，主 Agent / 4 个子 Agent 与安全回归全部离线可跑。
            </p>
          </div>
          <div className="px-2 text-[11px] leading-relaxed text-emerald-100/45">
            <div className="flex items-center justify-between">
              <span>编排底座 / 安全</span>
              <span className="text-emerald-100/75">P1</span>
            </div>
            <div className="flex items-center justify-between">
              <span>设计 / 前端 / 后端完善</span>
              <span className="text-emerald-100/75">P2</span>
            </div>
            <div className="flex items-center justify-between">
              <span>主 Agent / 4 子 Agent</span>
              <span className="text-emerald-100/75">P3 · P4</span>
            </div>
            <div className="flex items-center justify-between">
              <span>测试 / 修复</span>
              <span className="text-emerald-100/75">P5</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[#f7f4ec]/90 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--green-deep)] text-[#d7f2e3]">
              <Sparkles size={16} />
            </div>
            <div>
              <div className="font-display text-[17px] font-bold leading-none">IssuePilot</div>
              <div className="text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">Triage Workbench</div>
            </div>
          </div>
          <span className="badge badge-green">Mock 模式</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-3 pb-2.5 scroll-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn('mobile-nav-link', isActive && 'active')}
              >
                <Icon size={14} />
                {item.label}
              </NavLink>
            )
          })}
        </div>
      </header>

      <main className="min-h-screen lg:pl-[248px]">
        <div className="mx-auto max-w-[1240px] px-4 py-6 md:px-7 md:py-8 lg:px-9">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  )
}
