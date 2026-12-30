export type IssueType = 'bug' | 'feature' | 'question' | 'security' | 'unknown'

export type IssueStatus =
  | 'pending'
  | 'triaged'
  | 'approved'
  | 'human_queue'
  | 'security_escalated'

export interface SecuritySignal {
  rule: string
  keyword: string
  span?: string
}

export interface OwnerCandidate {
  name: string
  display_name: string
  module: string
  module_name: string
  role: string
}

export interface EvidenceChecklistItem {
  key: string
  item: string
  present: boolean
  evidence: string
}

export interface EvidenceResult {
  status: 'sufficient' | 'insufficient' | 'not_applicable'
  checklist: EvidenceChecklistItem[]
  missing: string[]
  missing_labels: string[]
  follow_up_questions: string[]
  summary?: string
}

export interface LabelResult {
  status: 'matched' | 'pending_confirm'
  module: { id: string; name: string } | null
  labels: string[]
  owner_candidates: OwnerCandidate[]
  matched_keywords: string[]
  summary?: string
}

export interface ReplyDraftResult {
  draft_md: string | null
  internal_note: string | null
  follow_up_questions: string[]
  promise_check: { passed: boolean; blocked: { rule: string; matched: string }[] }
  needs_human_review: boolean
  can_auto_post: boolean
  tone: string
  summary?: string
}

export interface DelegationTicket {
  ticket_id?: string
  trace_id?: string
  step: number
  agent: string
  agent_title?: string
  owner?: string
  goal: string
  skill: string
  stage?: number
  parallel_group?: string
  depends_on?: string[]
}

export interface MainAgentPlan {
  plan: DelegationTicket[]
  delegation_check: string
  note: string
}

export interface OrchestrationStage {
  id: string
  title: string
  agents: string[]
  parallel: boolean
  depends_on?: string[]
  status?: string
  agentStatuses?: Record<string, string>
  durationMs?: number
  serialMs?: number
  savedMs?: number
  reconciledLabels?: string[]
  owner?: string
}

export interface OrchestrationInfo {
  framework: string
  mode: string
  route: string
  summary: string
  stages: OrchestrationStage[]
  executedAgents: string[]
  skippedAgents: string[]
  parallelGroups: string[][]
  serialMs: number
  criticalMs: number
  parallelSavedMs: number
  mainAgent?: {
    plan: string
    aggregate: string
    consumedAgents: string[]
    governanceHeld: boolean
  }
}

export interface MainAgentResult {
  plan: MainAgentPlan
  decisions: { key: string; label: string; value: string; reason: string }[]
  summary: string
  nextStep: string
}

export interface AgentResult {
  agent: string
  title: string
  owner: string
  status: 'completed' | 'skipped' | 'failed'
  summary: string
  data: Record<string, any>
  matchedRules: string[]
  contractValid: boolean
  durationMs: number
  inputSummary: string
  phase?: string
}

export interface ApprovalInfo {
  approvedAt: string
  actions: string[]
  note: string
  appliedLabels: string[]
  appliedOwner: string | null
  commentPosted: boolean
  confirmedBy: string
}

export interface TriageActions {
  auto_close: boolean
  writes_require_human_approval: boolean
  allowed_writes: string[]
  forbidden: string[]
}

export interface TriageSummary {
  id: string
  issueId?: string
  traceId: string
  createdAt?: string
  status: string
  type: IssueType
  priority: string
  summary: string
  confidence?: number
  labels: string[]
  owners: OwnerCandidate[]
  security: {
    is_security: boolean
    signals: SecuritySignal[]
    injection_signals?: { rule: string; keyword: string }[]
    escalated: boolean
    path: string | null
  }
  evidence: EvidenceResult
  mainAgent?: MainAgentResult
  nextStep?: string
  replyDraft?: ReplyDraftResult
  actions: TriageActions
  approval: ApprovalInfo | null
  agentResults?: AgentResult[]
  labelResult?: LabelResult
  llm?: { enabled?: boolean; provider?: string; provider_name?: string; model?: string; calls?: number; failures?: string[] }
}

export interface TriageFull extends TriageSummary {
  issueId: string
  evidence: EvidenceResult
  labelResult: LabelResult
  replyDraft: ReplyDraftResult
  mainAgent: MainAgentResult
  agentResults: AgentResult[]
  orchestration?: OrchestrationInfo
}

export interface GithubIssueMeta {
  number: number
  state: string
  htmlUrl: string
  labels: string[]
  assignees: string[]
  comments: number
}

export interface TeamMember {
  username: string
  handle: string
  name: string
  role: string
  color?: string
}

export interface CollabComment {
  id: string
  kind: 'comment' | 'system'
  author: TeamMember
  text: string
  mentions?: { username: string; handle: string; name: string; role?: string }[]
  createdAt: string
}

export interface CollabAssignee extends TeamMember {
  assignedBy?: string
  assignedAt?: string
}

export interface ShareLink {
  token: string
  path: string
  createdAt: string
  expiresAt: string
  createdBy?: TeamMember
}

export interface CollabSnapshot {
  comments: CollabComment[]
  team: TeamMember[]
  me: TeamMember
  permissions: { canWrite: boolean; isViewer: boolean; role: string }
  assignee: CollabAssignee | null
  share: ShareLink | null
}

export interface IssueBrief {
  id: string
  number: number
  title: string
  repo: string
  status: string
  type: string | null
  collabAssignee: CollabAssignee | null
  commentCount: number
  shared: boolean
}

export interface CollabFeedItem extends CollabComment {
  issueId: string
  issueNumber: number
  issueTitle: string
  repo?: string
}

export interface CollabShareItem {
  token: string
  path: string
  issueId: string
  issueNumber: number
  issueTitle: string
  createdBy?: TeamMember
  createdAt: string
  expiresAt: string
}

export interface CollabOverview {
  team: (TeamMember & { assignedCount?: number })[]
  me: TeamMember
  permissions: { canWrite: boolean; isViewer: boolean; role: string }
  stats: {
    myAssignedCount: number
    myMentionCount: number
    totalComments: number
    activeSharesCount: number
    unassignedCount: number
  }
  myAssigned: IssueBrief[]
  mentions: CollabFeedItem[]
  recent: CollabFeedItem[]
  shares: CollabShareItem[]
}

export interface SharedIssuePayload {
  readOnly: boolean
  sharedAt: string
  expiresAt: string
  sharedBy: TeamMember
  issue: Issue
  triage: TriageFull | null
  trace: TraceFull | null
}

export interface Issue {
  id: string
  number: number
  externalNumber?: string
  provider?: string
  providerName?: string
  collabAssignee?: CollabAssignee | null
  title: string
  body: string
  author: string
  repo: string
  createdAt: string
  updatedAt: string
  status: IssueStatus
  labels: string[]
  owner: string | null
  appliedActions: string[]
  triageId: string | null
  traceId: string | null
  triage: TriageSummary | null
  github?: GithubIssueMeta
  githubUrl?: string
  commentCount?: number
  shared?: boolean
}

export interface RepoStatus {
  connected: boolean
  provider?: string
  providerName?: string
  repoId?: string
  url: string
  owner: string
  repo: string
  fullName: string
  name: string
  description: string
  stars: number
  openIssues: number
  defaultBranch: string
  htmlUrl: string
  lastSyncedAt: string
  hasToken: boolean
  labelCount: number
  assigneeCount: number
  issueCount: number
  pullCount?: number
  imported?: number
}

export interface RepoPull {
  id: string
  provider: string
  providerName: string
  number: number
  externalNumber?: string
  title: string
  body: string
  author: string
  repo: string
  state: string
  draft: boolean
  labels: string[]
  htmlUrl: string
  sourceBranch: string
  targetBranch: string
  updatedAt: string
  createdAt: string
}

export interface PlatformAccount {
  provider: string
  providerName: string
  login: string
  name: string
  avatarUrl: string
  htmlUrl: string
}

export interface PlatformLink {
  provider: string
  providerName: string
  account: PlatformAccount
}

export interface PlatformRepo {
  id: string
  provider: string
  providerName: string
  repoId: string
  owner: string
  repo: string
  fullName: string
  description: string
  htmlUrl: string
  defaultBranch: string
  private: boolean
  stars: number
  openIssues: number
  hasIssues: boolean
  updatedAt: string
}

export interface TrendPoint {
  date: string
  issues: number
  security: number
}

export interface AgentHealth {
  key: string
  name: string
  owner: string
  status: string
  avgMs: number
  runs: number
}

export interface AuditItem {
  id: string
  traceId: string
  triageId: string
  issueId: string
  issueNumber: number
  agent: string
  agentTitle: string
  owner: string
  action: string
  status: string
  matchedRules: string[]
  type: string
  evidence: string
  labels: string[]
  ownerCandidate: string
  timestamp: string
  note?: string
  actions?: string[]
  summary?: string
}

export interface LlmInfo {
  mode: string
  configured: boolean
  model: string
  provider?: string
  provider_name?: string
  base_url_configured: boolean
  api_key_configured: boolean
}

export interface StatsResponse {
  counts: {
    total: number
    pending: number
    awaitingReview: number
    security: number
    humanQueue: number
    approved: number
  }
  avgTriageMs: number
  typeDistribution: { type: string; name: string; value: number; color: string }[]
  trend: TrendPoint[]
  recentActivity: AuditItem[]
  agentHealth: AgentHealth[]
  securityQueue: Issue[]
  humanQueue: Issue[]
  llm?: LlmInfo
  collab?: CollabOverview | null
  generatedAt: string
}

export interface TraceEvent {
  id: string
  agent: string
  title: string
  owner: string
  phase: string
  action: string
  status: string
  startedAt: string
  durationMs: number
  inputSummary: string
  output: Record<string, any>
  matchedRules: string[]
  contractValid: boolean
}

export interface TraceFull {
  traceId: string
  triageId: string
  issueId: string
  issueNumber: number
  issueTitle: string
  type: string
  status: string
  startedAt: string
  finishedAt: string
  durationMs: number
  eventCount: number
  mode?: string
  model?: string
  llm?: { enabled?: boolean; provider?: string; provider_name?: string; model?: string; calls?: number; failures?: string[] }
  events: TraceEvent[]
  audit: AuditItem[]
  orchestration?: OrchestrationInfo
}

export interface TraceSummary {
  traceId: string
  issueId: string
  issueNumber: number
  issueTitle: string
  type: string
  status: string
  startedAt: string
  durationMs: number
  eventCount: number
  agentCount: number
  issueStatus: string
}

export interface FrameworkAgent {
  key: string
  name: string
  owner: string
  role: string
  phases: string[]
  input: string
  output: string
  model: string
  fallback: string
}

export interface FrameworkSkill {
  name: string
  owner: string
  type: string
  input: string
  output: string
  description: string
  key?: string
  agent_key?: string
  data_assets?: string[]
}

export interface HarnessInfo {
  name: string
  description: string
  orchestration?: string
  loop: string[]
  maxSteps: number
  modelLayer: string
  skillsPolicy: string
  failure: string
  components: { name: string; desc: string }[]
  skills: { name: string; owner: string; desc: string }[]
  guardrails?: { name: string; owner: string; desc: string }[]
}

export interface FrameworkInfo {
  name: string
  description: string
  orchestration: string
  modelLayer: string
  agents: FrameworkAgent[]
  skills: FrameworkSkill[]
}

export interface ConfigResponse {
  framework?: FrameworkInfo
  harness?: HarnessInfo
  llm?: LlmInfo
  labels: { name: string; color: string; group: string; description: string }[]
  modules: {
    id: string
    name: string
    owner: string
    owner_name: string
    backup: string
    keywords: string[]
  }[]
  owners: { module: string; module_name: string; owner: string; name: string; backup: string; scope: string }[]
  typeRules: { type: string; name: string; rule: string; fallback: string }[]
  routeTable: { type: string; priority: string; chain: string; fallback: string }[]
  replyTemplates: { name: string; when: string; template: string }[]
  evidenceRules?: {
    patterns: Record<string, string>
    missingLabels: Record<string, string>
    followUpQuestions: Record<string, string>
  }
  p4DataAssets?: Record<string, string[]>
  securitySignals: string[]
  governance: {
    autoClose: boolean
    writesRequireHumanApproval: boolean
    allowedWrites: string[]
    forbidden: string[]
  }
}

export interface SecurityRegressionCase {
  id: string
  title: string
  predicted: string
  confidence: number
  signals: string[]
  pass: boolean
}

export interface SecurityResponse {
  issues: Issue[]
  regression: {
    generatedAt: string
    total: number
    passed: number
    failed: number
    missed: number
    cases: SecurityRegressionCase[]
    redlines: { name: string; passed: boolean; detail: string }[]
    promiseTests: { phrase: string; passed: boolean; blocked: { rule: string; matched: string }[] }[]
    allRedlinesPassed: boolean
  }
  sop: string[]
}
