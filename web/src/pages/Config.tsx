import { useCallback, useEffect, useState } from 'react'
import {
  BookOpen,
  Bot,
  CheckCircle2,
  GitBranch,
  RefreshCw,
  Send,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react'
import { api } from '../api'
import type { ConfigResponse } from '../types'
import {
  ErrorState,
  LabelChips,
  LoadingState,
  OwnerTag,
  PageHeader,
} from '../components/ui'
import { labelBadgeClass } from '../utils'

type TabKey = 'framework' | 'labels' | 'modules' | 'routes' | 'types' | 'templates'

export function ConfigPage() {
  const [config, setConfig] = useState<ConfigResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<TabKey>('framework')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setConfig(await api.config())
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading && !config) return <LoadingState label="正在读取规则与数据…" />
  if (error && !config) return <ErrorState message={error} onRetry={load} />
  if (!config) return null

  const tabs: { key: TabKey; label: string; icon: typeof Tag; count: number }[] = [
    { key: 'framework', label: 'Harness 框架', icon: Bot, count: (config.framework?.agents.length ?? 0) + (config.framework?.skills.length ?? 0) },
    { key: 'labels', label: '标签规范表', icon: Tag, count: config.labels.length },
    { key: 'modules', label: '模块与负责人', icon: Users, count: config.modules.length },
    { key: 'routes', label: '路由表', icon: GitBranch, count: config.routeTable.length },
    { key: 'types', label: '类型识别规则', icon: ShieldCheck, count: config.typeRules.length },
    { key: 'templates', label: '回复与追问模板', icon: BookOpen, count: config.replyTemplates.length },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Rules & Data"
        title="规则与数据"
        subtitle="分类规则、标签表、模块与负责人映射、路由表与回复模板的只读展示；原型阶段由 P1/P3/P4 维护，变更走申请流程。"
        actions={
          <>
            <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>
              <RefreshCw size={13} /> 刷新
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setNotice('已记录变更申请（演示）：请在 PR / Issue 中说明变更原因，由对应 Owner 评审后生效。')
                setTimeout(() => setNotice(''), 5000)
              }}
            >
              <Send size={13} /> 申请变更
            </button>
          </>
        }
      />

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#c4e2d3] bg-[var(--green-soft)] px-4 py-3 text-[12.5px] text-[#0b4f3a]">
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">标签规范表</div>
          <div className="font-display mt-1 text-[26px] font-bold leading-none">{config.labels.length}</div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">类型 / 优先级 / 状态 / 模块</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">模块与负责人映射</div>
          <div className="font-display mt-1 text-[26px] font-bold leading-none">{config.modules.length}</div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">模块不明 → 标待确认</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">安全信号词</div>
          <div className="font-display mt-1 text-[26px] font-bold leading-none">{config.securitySignals.length}</div>
          <div className="mt-1 text-[11px] text-[var(--muted)]">确定性预检 OR 子 Agent 判定</div>
        </div>
        <div className="card p-4">
          <div className="text-[11.5px] text-[var(--muted)]">治理红线</div>
          <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--red)]">
            <ShieldCheck size={15} /> 只出建议
          </div>
          <div className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
            不自动关闭 · 写回需人工确认 · 不替维护者承诺
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-1 border-b border-[var(--line)] bg-[var(--surface-2)] px-3 py-2.5">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.key
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-medium transition ${
                  active ? 'bg-white text-[var(--green)] shadow-sm border border-[var(--line)]' : 'text-[#536158] hover:bg-white/60'
                }`}
              >
                <Icon size={14} />
                {t.label}
                <span className="rounded-full bg-[#f0ece2] px-1.5 text-[10px] font-semibold text-[var(--muted)]">
                  {t.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="p-5">
          {tab === 'framework' && config.framework && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#dacdf6] bg-[linear-gradient(110deg,#f6f2fd,#fffdf8)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--violet-soft)] text-[var(--violet)]">
                        <Bot size={17} />
                      </span>
                      <div>
                        <h3 className="font-display text-[18px] font-bold text-[var(--ink)]">{config.framework.name}</h3>
                        <p className="text-[12px] text-[var(--muted)]">{config.framework.description}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {config.llm && (
                      <span className={`badge ${config.llm.mode === 'mock' ? 'badge-amber' : config.llm.configured ? 'badge-green' : 'badge-red'}`}>
                        {config.llm.mode === 'mock' ? 'Mock 测试模式' : config.llm.configured ? `远端模型 · ${config.llm.model}` : '未配置模型 API'}
                      </span>
                    )}
                    <span className="badge badge-violet">5 个 Agent · 7 个 Skill</span>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-[12px] text-[#3f4e45] md:grid-cols-2">
                  <div className="rounded-xl border border-[var(--line-soft)] bg-white/70 px-3 py-2.5">
                    <span className="font-semibold text-[var(--ink)]">编排层：</span>
                    {config.framework.orchestration}
                  </div>
                  <div className="rounded-xl border border-[var(--line-soft)] bg-white/70 px-3 py-2.5">
                    <span className="font-semibold text-[var(--ink)]">模型层：</span>
                    {config.framework.modelLayer}
                  </div>
                </div>
              </div>

              {config.harness && (
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="badge badge-green">Harness 运行时</span>
                        <h3 className="font-display text-[16px] font-bold text-[var(--ink)]">{config.harness.name}</h3>
                      </div>
                      <p className="mt-1 max-w-3xl text-[12px] leading-relaxed text-[var(--muted)]">{config.harness.description}</p>
                    </div>
                    <span className="badge badge-gray mono">max_steps={config.harness.maxSteps}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {config.harness.loop.map((s, i) => (
                      <span key={s} className="inline-flex items-center gap-1.5">
                        <span className="rounded-lg border border-[var(--line)] bg-white px-2 py-1 text-[11px] font-medium text-[#3f4e45]">{s}</span>
                        {i < config.harness!.loop.length - 1 && <span className="text-[11px] text-[var(--muted)]">→</span>}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 grid gap-2 text-[11.5px] leading-relaxed md:grid-cols-3">
                    <div className="rounded-xl border border-[var(--line-soft)] bg-white/80 px-3 py-2.5">
                      <span className="font-semibold text-[var(--ink)]">Skill 策略：</span>{config.harness.skillsPolicy}
                    </div>
                    <div className="rounded-xl border border-[var(--line-soft)] bg-white/80 px-3 py-2.5">
                      <span className="font-semibold text-[var(--ink)]">失败升级：</span>{config.harness.failure}
                    </div>
                    <div className="rounded-xl border border-[var(--line-soft)] bg-white/80 px-3 py-2.5">
                      <span className="font-semibold text-[var(--ink)]">模型层：</span>{config.harness.modelLayer}
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {config.harness.components.map((c) => (
                      <div key={c.name} className="rounded-xl border border-[var(--line-soft)] bg-white/80 px-3 py-2">
                        <div className="text-[11.5px] font-semibold text-[var(--ink)]">{c.name}</div>
                        <div className="mt-0.5 text-[10.5px] leading-relaxed text-[var(--muted)]">{c.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-semibold text-[var(--ink)]">Agent 注册表（主 Agent 1 个 + 子 Agent 4 个）</h4>
                  <span className="text-[11.5px] text-[var(--muted)]">统一入口：结构化 JSON 输入 → 远端模型 JSON 输出 → 契约校验 → 失败转人工</span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {config.framework.agents.map((agent) => (
                    <div key={agent.key} className="card-soft p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[13.5px] font-semibold text-[var(--ink)]">{agent.name}</h3>
                            <OwnerTag owner={agent.owner} />
                          </div>
                          <div className="mt-1 text-[12px] text-[var(--muted)]">{agent.role}</div>
                        </div>
                        <span className="badge badge-gray mono text-[10px]">{agent.phases.join(' + ')}</span>
                      </div>
                      <div className="mt-2.5 space-y-1.5 text-[11.5px] leading-relaxed">
                        <div><span className="font-semibold text-[var(--muted)]">输入：</span>{agent.input}</div>
                        <div><span className="font-semibold text-[var(--muted)]">输出：</span>{agent.output}</div>
                        <div><span className="font-semibold text-[var(--muted)]">模型：</span>{agent.model}</div>
                        <div><span className="font-semibold text-[var(--muted)]">失败：</span><span className="text-[var(--amber)]">{agent.fallback}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-[13px] font-semibold text-[var(--ink)]">Skill 清单（3 个底座 + 4 个工具包）</h4>
                <div className="overflow-x-auto scroll-thin">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Skill</th>
                        <th>Owner</th>
                        <th>类型</th>
                        <th>输入 → 输出</th>
                        <th>职责</th>
                      </tr>
                    </thead>
                    <tbody>
                      {config.framework.skills.map((skill) => (
                        <tr key={skill.name}>
                          <td className="text-[12.5px] font-semibold">{skill.name}</td>
                          <td><OwnerTag owner={skill.owner} /></td>
                          <td className="text-[12px] text-[var(--muted)]">{skill.type}</td>
                          <td className="text-[12px]">{skill.input} → {skill.output}</td>
                          <td className="max-w-md text-[12px] text-[var(--muted)]">{skill.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'labels' && (
            <div className="overflow-x-auto scroll-thin">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>标签名</th>
                    <th>分组</th>
                    <th>说明</th>
                    <th>色彩</th>
                  </tr>
                </thead>
                <tbody>
                  {config.labels.map((l) => (
                    <tr key={l.name}>
                      <td>
                        <span className={`badge ${labelBadgeClass(l.name)} mono`}>{l.name}</span>
                      </td>
                      <td className="text-[12px] text-[var(--muted)]">
                        {l.group === 'type' ? '类型' : l.group === 'priority' ? '优先级' : l.group === 'status' ? '状态' : '模块'}
                      </td>
                      <td className="max-w-md text-[12px] text-[#3f4e45]">{l.description}</td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                          <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: l.color }} />
                          {l.color}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'modules' && (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-2">
                {config.modules.map((m) => (
                  <div key={m.id} className="card-soft p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[14px] font-semibold text-[var(--ink)]">{m.name}</h3>
                          <span className="badge badge-green mono">module/{m.id}</span>
                        </div>
                        <div className="mt-1.5 text-[12px] text-[var(--muted)]">
                          负责人：<span className="font-medium text-[var(--ink)]">{m.owner_name}</span>{' '}
                          <span className="mono">{m.owner}</span> · 备份 <span className="mono">{m.backup}</span>
                        </div>
                      </div>
                      <Users size={16} className="flex-none text-[var(--green)]" />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.keywords.map((k) => (
                        <span key={k} className="rounded bg-[#f1ede2] px-1.5 py-0.5 text-[10.5px] text-[#4d5b52]">
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <h4 className="mb-2 text-[12.5px] font-semibold text-[var(--muted)]">负责人映射表（Owner 数据）</h4>
                <div className="overflow-x-auto scroll-thin">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>模块</th>
                        <th>负责人</th>
                        <th>账号</th>
                        <th>备份</th>
                        <th>负责范围</th>
                      </tr>
                    </thead>
                    <tbody>
                      {config.owners.map((o) => (
                        <tr key={o.module}>
                          <td className="text-[12px] font-medium">{o.module_name}</td>
                          <td className="text-[12px]">{o.name}</td>
                          <td className="mono text-[11.5px]">{o.owner}</td>
                          <td className="mono text-[11.5px] text-[var(--muted)]">{o.backup}</td>
                          <td className="text-[12px] text-[var(--muted)]">{o.scope}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'routes' && (
            <div className="overflow-x-auto scroll-thin">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>类型</th>
                    <th>优先级</th>
                    <th>路由链路</th>
                    <th>失败 / 兜底</th>
                  </tr>
                </thead>
                <tbody>
                  {config.routeTable.map((r) => (
                    <tr key={r.type}>
                      <td>
                        <span className={`badge ${r.type === 'security' ? 'badge-red' : r.type === 'unknown' ? 'badge-amber' : 'badge-green'}`}>
                          {r.type}
                        </span>
                      </td>
                      <td className="text-[12px] font-semibold">{r.priority}</td>
                      <td className="max-w-lg text-[12px] leading-relaxed text-[#3f4e45]">{r.chain}</td>
                      <td className="text-[12px] text-[var(--muted)]">{r.fallback}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'types' && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                {config.typeRules.map((r) => (
                  <div key={r.type} className="card-soft p-4">
                    <div className="flex items-center gap-2">
                      <span className={`badge ${r.type === 'security' ? 'badge-red' : r.type === 'unknown' ? 'badge-amber' : 'badge-green'}`}>
                        {r.type}
                      </span>
                      <span className="text-[13.5px] font-semibold">{r.name}</span>
                    </div>
                    <p className="mt-2 text-[12.5px] text-[#3f4e45]">{r.rule}</p>
                    <p className="mt-1 text-[11.5px] text-[var(--muted)]">兜底：{r.fallback}</p>
                  </div>
                ))}
              </div>
              <div>
                <h4 className="mb-2 text-[12.5px] font-semibold text-[var(--muted)]">安全信号词 / 规则（确定性预检，任一命中即安全路径）</h4>
                <div className="flex flex-wrap gap-1.5">
                  {config.securitySignals.map((s) => (
                    <span key={s} className="badge badge-red">{s}</span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'templates' && (
            <div className="grid gap-3 md:grid-cols-2">
              {config.replyTemplates.map((tpl) => (
                <div key={tpl.name} className="card-soft p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13.5px] font-semibold text-[var(--ink)]">{tpl.name}</h3>
                    {tpl.name === '安全内部升级' && <span className="badge badge-red">不公开</span>}
                  </div>
                  <div className="mt-1 text-[11.5px] text-[var(--muted)]">适用：{tpl.when}</div>
                  <pre className="mt-2.5 whitespace-pre-wrap break-words rounded-xl border border-[var(--line-soft)] bg-white px-3 py-2.5 font-sans text-[12px] leading-relaxed text-[#3f4e45]">
{tpl.template}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex h-8 w-8 flex-none items-center justify-center rounded-xl bg-[var(--amber-soft)] text-[var(--amber)]">
            <ShieldCheck size={16} />
          </div>
          <div className="min-w-0 flex-1 text-[12px] leading-relaxed text-[var(--muted)]">
            <span className="font-semibold text-[var(--ink)]">数据所有权：</span>
            P1 维护安全信号词与白名单；P3 维护主 Agent 汇总模板与裁决规则；P4 维护分类规则、证据规则、标签 / 模块 / 负责人表与回复模板；
            P2 负责前端展示与后端接口完善。页面只读，任何修改都需要走变更申请与 Owner 评审。
          </div>
        </div>
      </div>
    </div>
  )
}
