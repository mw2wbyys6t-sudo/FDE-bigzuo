import type { OrchestrationStage } from './types'

// 首页 / 规则页使用的编排流程总览（与后端 Orchestrator v1 的路由阶段图保持一致）。
export const ORCHESTRATION_OVERVIEW_STAGES: OrchestrationStage[] = [
  { id: 'precheck', title: '输入预检与隔离', agents: ['precheck'], parallel: false, owner: 'P1', status: 'completed', depends_on: [] },
  { id: 'classify', title: '类型识别', agents: ['type_triage'], parallel: false, owner: 'P4', status: 'completed', depends_on: ['precheck'] },
  { id: 'analyze', title: '分析与标签', agents: ['evidence_check', 'label_owner'], parallel: true, owner: 'P4', status: 'completed', depends_on: ['classify'] },
  { id: 'respond', title: '回复草稿', agents: ['reply_draft'], parallel: false, owner: 'P4', status: 'completed', depends_on: ['analyze'] },
  { id: 'aggregate', title: '汇总与裁决', agents: ['main_aggregate'], parallel: false, owner: 'P3', status: 'completed', depends_on: ['respond'] },
]

export const ORCHESTRATION_ROUTE_NOTES: { route: string; label: string; desc: string }[] = [
  { route: 'bug / security / feature', label: '完整路径', desc: '主 Agent 委托 → 类型识别 →（证据核查 ∥ 标签负责人）→ 回复草稿 → 主 Agent 汇总' },
  { route: 'question', label: '跳过证据', desc: '证据核查按路由标记跳过，标签负责人 → 回复草稿 → 主 Agent 汇总' },
  { route: 'unknown', label: '直接人工', desc: '跳过 3 个子 Agent，主 Agent 直接转人工分诊，不编造结论' },
]
