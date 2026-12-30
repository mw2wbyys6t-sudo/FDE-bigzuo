// 智能体身份与专属图标：主智能体 Yuyi，子智能体 dak。
export const MAIN_AGENT_NAME = 'Yuyi'
export const SUB_AGENT_NAME = 'dak'
export const MAIN_AGENT_ICON = '/agents/yuyi.png'
export const SUB_AGENT_ICON = '/agents/dak.png'

export const AGENT_KEY_LABELS: Record<string, string> = {
  precheck: '输入预检',
  main_plan: `${MAIN_AGENT_NAME} · 规划`,
  main_aggregate: `${MAIN_AGENT_NAME} · 汇总`,
  type_triage: `${SUB_AGENT_NAME} · 类型识别`,
  evidence_check: `${SUB_AGENT_NAME} · 证据核查`,
  label_owner: `${SUB_AGENT_NAME} · 标签负责人`,
  reply_draft: `${SUB_AGENT_NAME} · 回复草稿`,
  router: '智能编排',
  contract_audit: '契约审计',
  classify: '类型识别阶段',
  analyze: '分析阶段',
  respond: '回复阶段',
  aggregate: '汇总阶段',
}

export function agentLabel(key: string): string {
  return AGENT_KEY_LABELS[key] || displayAgentText(key)
}

export function displayAgentText(input?: string | null): string {
  if (!input) return ''
  return String(input)
    .replace(/主\s*Agent/g, MAIN_AGENT_NAME)
    .replace(/子\s*Agent\s*\d+\s*[·•]\s*/g, `${SUB_AGENT_NAME} · `)
    .replace(/子\s*Agent\s*\d+\s*/g, `${SUB_AGENT_NAME} · `)
    .replace(/子\s*Agent/g, SUB_AGENT_NAME)
    .replace(/编排底座/g, '智能编排')
}

export function isMainAgent(keyOrTitle?: string): boolean {
  const value = String(keyOrTitle || '')
  return /^(main_plan|main_aggregate|main_agent)$/i.test(value) || /^(Yuyi|主\s*Agent)/i.test(value)
}

export function agentIcon(keyOrTitle?: string): string {
  return isMainAgent(keyOrTitle) ? MAIN_AGENT_ICON : SUB_AGENT_ICON
}
