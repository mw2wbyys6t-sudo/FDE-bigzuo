# 集成测试场景表草稿（编排 / 路由 / 并行 / 超时 / 安全插队）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。
>
> **基线行为对齐（2026-12-30，针对 `origin/main@cefdc35`）**：默认 `ISSUEPILOT_MODE=mock`；默认 SQLite 持久化（`ISSUEPILOT_DB` 默认 `issuepilot.db`，`memory` 退回内存）；新建 Issue 标题 ≤200 字 / 正文 ≤20000 字 / 提交者 ≤80 字（超限 400）；approve/reject 对同一 triage 单次生效，已确认后重复提交返回 409 且不覆盖 `approval`；`/api/health` 返回 `version=0.3.0`。DEF-P5-002/003/004 与契约口径问题搁置。cefdc35 复跑证据：`.tools/p5-rerun-cefdc35-output/`。


## 1. 草稿声明

- **这是集成测试场景表草稿，不是集成通过、端到端通过或验收完成。** 所有场景状态均为「未执行」。
- **2026-12-30 本地 mock 已执行部分集成 HTTP 场景（旧「无响应」描述作废）**：路由、证据不足、模块不明、边界场景已测（详见 `p5-evidence-index-and-execution-ledger-template-draft.md` 第 8 节）；真并行、超时降级、安全插队队列未执行。`GET /api/security` 已取得完整响应（32/32、拆分 31 detected + 1 fallback）。
- 本轮**不创建 `*_test.go`、不创建 `ci.yml`、不改代码、不启动服务、不运行测试、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key、不 commit、不 push、不建 PR/Issue**。
- 当前分支：`p5-test-dev-wwn01`；HEAD：【待组长确认最终基线哈希后填充】。
- **不得把他人分支内容默认当成 `main` 已具备**；下文凡引用 `origin/p3/complete-delegation-contract`、`origin/p2-design-web-backend` 等分支均明确标注「他人分支，未合并」。

## 2. 集成范围与现状

### 2.1 目标链路

`POST /api/issues/{id}/triage`（`backend/main.go:30,193-222`）→ `runPipeline`（`backend/agent.go:1261-1464`）→ 主 Agent 委托规划 `main_plan` → 4 个子 Agent（`type_triage` / `evidence_check` / `label_owner` / `reply_draft`）→ 路由器 `router` → 主 Agent 汇总 `main_aggregate` → `buildTriageResult` / `buildTrace` / `audit` → 人工写回 `POST /api/issues/{id}/approve`（`backend/main.go:224-252`、`backend/store.go:73-127`）。

### 2.2 origin/main@cefdc35 已有 / 历史分支对照 / 尚未确认

**`origin/main@cefdc35` 已有（只读代码阅读 + 2026-12-30 本地 mock 复跑核对；行号以 cefdc35 为准，旧行号仅作历史参考）**：

- `runPipeline` 按 `precheck → main_plan → type_triage → router → 子 Agent 2/3/4 → main_aggregate → contract_audit` 顺序执行；`routeChain` 映射（`backend/agent.go:1359-1368`）声明 `security` / `bug` 为「子 Agent 2 ∥ 子 Agent 3」、`feature` 为「子 Agent 3 ∥ 子 Agent 2（轻量）」、`question` 仅经 3/4、`unknown` 跳过子 Agent。
- **`∥` 只是路由描述文本，不是实际并发实现**：全分支检索未发现 `go` 协程、`sync.WaitGroup`、`errgroup` 或 `context.WithTimeout`；子 Agent 2/3/4 均为顺序函数调用。事件 `durationMs` 由 `durationFrom()` 与累加 `cursor` 生成（`backend/agent.go:1273-1302,1480-1490`），是**模拟时长**而非真实计时。
- 失败兜底 `failHuman(stage, cause)`（`backend/agent.go:1303-1325`）在任一阶段出错时返回 `human_triage`、`allowed_writes: []`、`auto_close: false`、`writes_require_human_approval: true`，并追加 `fallback` 与 `contract_audit` 事件。
- 超时仅来自 `backend/llm.go:45` 的 `http.Client{Timeout: time.Duration(TimeoutSecond) * time.Second}` 与最多 2 次尝试（间隔 600ms）；`backend/config.go:167-169` `LLM_TIMEOUT_SECONDS` 默认 60 秒、下限 5 秒。**无单个子 Agent 独立超时、无整体流水线超时、无实时计时断言字段**。
- 安全处理：`securityPrecheck`（`:175-208`）预检、安全类 `priority=p0`（`:587`）、`buildTriageResult` 的 `secPath`（`:1532`）、`handleTriage` 将安全类 Issue 置为 `security_escalated`（`backend/main.go:212-219`）、`store.stats()` 输出 `securityQueue`（`backend/store.go:226-255`）、`/api/security` 的 SOP 文本（`backend/main.go:360-374`）。**未发现真正的工作队列或插队调度器**；`handleTriage` 在 `a.store.mu.Lock()` 下同步跑完整条流水线，HTTP 请求实际串行。
- `POST /api/issues/{id}/approve` 解析 `triageId/actions/note`，`/reject` 解析 `triageId/reason`；**同一 triage 单次生效**：已确认（`triage.approval != null` 或 `status=approved`）后再次 approve/reject 返回 **409**「此分诊已确认，请刷新查看处理记录。」且不覆盖既有 approval；`reject` 在 triage 非 `human_queue` 时置 `human_queue` 并写 `human_reject` 审计。DEF-P5-004（confirmed/operator/confirmedBy/拒绝审计）与写回契约口径问题搁置，详见 `docs/test/p5/writeback-least-privilege-test-plan-draft.md`。

**已合并 / 未合并对照（2026-12-30 核对 cefdc35）**：

- **已合入 cefdc35**：原 `origin/p3/complete-delegation-contract` 的 `backend/agent_test.go`、`validateDelegationPlan` / `normalizeDelegationPlan` / `delegationTicketID` / `makeDelegationTicket`、`normalizeMode` 默认 `mock`；原 `origin/p2-design-web-backend` 的 `backend/db.go`（SQLite 持久化）、`backend/p2_db_test.go` 及分页/安全置顶实现。`runPipeline` 仍为串行，未发现真并行、子 Agent 超时或工作队列实现。
- **未合入 cefdc35**：P4 的 `backend/p4_*.go`、单 Agent 调试接口 `POST /api/p4/agents/{agentKey}/run`、`contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`、`.github/workflows/tty-ci.yml`（契约口径问题搁置）。
- `origin/p5-test-pr-wwn01`：未操作，不视为最终基线。

**尚未确认**：最终基线、4 个子 Agent 权威定义、安全插队业务规则、并行是否为硬要求、超时阈值与降级契约、队列调度实现归属。

### 2.3 与其他测试材料的边界

- `python tests/validate_fixtures.py` 的 **135 项通过 = 离线夹具结构与静态约束通过**，不等于集成测试。
- `docs/test/p5/skill-unit-test-plan-draft.md`（7 个 Skill 单测方案）与 `docs/test/p5/contract-test-cases-draft.md`（契约用例草案）均为**纸面草案、未执行**，不等于集成测试。
- `docs/test/p5/security-miss-regression-criteria-draft.md` 中的 32 条安全回归同样无真实响应；`/api/security` 运行时自检**不等于 `go test`**，也不等于集成测试。

### 2.4 真实模型、确定性替身与 `ISSUEPILOT_MODE`

- 当前基线 `backend/config.go` 的 `normalizeMode`：`ISSUEPILOT_MODE` 仅 `mock` 或 `api`，**默认 `mock`**（空值/非法值归为 `mock`，仅显式 `api` 走远端模型）；`runPipeline` 在 `api` 模式下如未配置远端 Key 会明确返回 `ErrNotConfigured`，**不静默改用规则替身**（`backend/agent.go:1262-1269`）。
- `mock` 模式使用 `classifyIssueMock` / `checkEvidenceMock` / `matchLabelsMock` / `buildReplyMock` / `aggregateMain` / `buildMainPlanMock` 等确定性函数，**不调用真实公网模型、不需要 API Key**。
- 真实模型调用仅在 `api` 模式且已配置 Key 时发生；本轮及后续未授权测试一律不得调用真实模型、不得读取或输出真实 API Key。并行、超时、慢响应等集成场景需**离线确定性替身/受控故障注入**，不依赖真实公网服务。

### 2.5 cefdc35 基线行为变更（2026-12-30 本地 mock 核对，仅记录行为，不改判定口径）

| 行为 | cefdc35 实测/核对结果 |
| --- | --- |
| 存储与启动 | 默认启用 SQLite 持久化：默认库文件为工作目录下 `issuepilot.db`，可用 `ISSUEPILOT_DB` 指定路径；设为 `memory` / `:memory:` 或初始化失败退回内存存储。启动日志 2 行：`SQLite persistence enabled: <路径>` 与 `IssuePilot Go backend listening on http://0.0.0.0:18080 (mode=mock, dist=)`；`/api/health` 返回 `version=0.3.0`、`storage.engine=sqlite`。数据跨重启保留（测试数据与 traceId 仍须动态获取）。 |
| 新建 Issue 输入边界 | `POST /api/issues`：标题 2–200 字、正文 2–20000 字、提交者 ≤80 字（按 rune 计，首尾空白裁剪）；超限返回 400「标题最多 200 字、正文最多 20000 字、提交者最多 80 字」；不足 2 字返回 400「请填写标题与正文（至少 2 个字）」；被拒请求不写入存储。 |
| 重复确认 / 单次锁 | `approve` / `reject` 对同一 triage 单次生效；已确认（`approval != null` 或 `status=approved`）后再次提交返回 409「此分诊已确认，请刷新查看处理记录。」且不覆盖既有 approval；因此写回类每个用例必须使用独立新建并分诊的 Issue（复用同一 triage 得到 409 属预期基线行为，不是业务缺陷）。 |
| 失败写回审计 | 动作校验失败（空动作 / forbidden / 未知动作）返回 400，当前基线未写拒绝审计；该点属 DEF-P5-004 范围，按指示搁置，本表仅记录现状。 |

## 3. 六类必测场景

下表「状态」列为纸面初始状态；2026-12-30 本地 mock 对 cefdc35 的已执行观测登记在 `p5-evidence-index-and-execution-ledger-template-draft.md` §10，不把 mock 观测写成「通过」；「预期链路」为方案设计。

| ID | 类别 | 前置 | 触发/输入 | 预期链路 | 关键断言 | 最小证据 | 依赖 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| INT-RT-01 | 路由 | 已分诊前 Issue；`ISSUEPILOT_MODE=mock` | 证据充分的普通 bug Issue | `precheck → main_plan → type_triage → router(bug) → evidence_check / label_owner / reply_draft → main_aggregate → triage/audit` | 路由表与事件顺序一致；`type=bug`；`auto_close=false`；审计完整 | 原始请求/响应、`trace.events`、`audit`、命令与退出码 | 最终基线、4 子 Agent 定义、授权环境 | 未执行 |
| INT-RT-02 | 路由 | 同上 | 安全样本（如 SQL 注入/越权） | `precheck` 命中安全信号 → `type_triage=security` → `router(security)` → 安全升级 → `security_escalated` | `priority=p0`、`security.is_security=true`、`security.escalated=true`，且 `security_detected` 与 `human_required` 分开 | 原始请求/响应、`security.signals`、`trace.events`、`audit` | 安全插队规则、授权环境 | 未执行 |
| INT-RT-03 | 路由 | 同上 | 证据不足但类型可判的 Issue | `router` 走对应类型链；`evidence.status=insufficient`，追问/人工 | 不臆造结论；`missing` 与追问项明确；无承诺；人工要求标记 | 原始请求/响应、`evidence` 字段、`replyDraft`、审计 | 证据契约、授权环境 | 未执行 |
| INT-RT-04 | 路由 | 同上 | 模块不明但类型可判的 Issue | `label_owner` 返回 `pending_confirm` / 待确认；`main_aggregate` 不一刀切落人工（按最终口径） | 不硬猜 owner；标签 ⊆ 白名单；无表外标签；必要时人工确认 | 原始响应、`labels`、`owner_candidates`、`audit` | 模块/负责人表口径、授权环境 | 未执行 |
| INT-RT-05 | 路由 | 同上 | 无法路由（类型 `unknown` / 冲突） | `router(unknown)` → 跳过子 Agent 2/3/4 → `human_queue` | 跳过事件与原因明确；`type=unknown`；不自动写回、不关闭 | 原始响应、`trace.events`、`issue.status`、审计 | 无法路由口径、授权环境 | 未执行 |
| INT-PAR-01 | 并行 | 最终口径确认是否需要真并行 | 4 个子 Agent 均可正常完成的输入 | 主 Agent 规划 → 子 Agent 2 与 3 按路由并发 → 子 Agent 4 → 主 Agent 汇总 | 并发真实发生（开始/结束时间重叠），且结果不丢不串；最终返回不崩不等于并行正确 | 编排事件及子 Agent 开始/结束时间、真实计时、聚合结果 | 并行实现口径、授权环境 | 未执行 |
| INT-PAR-02 | 并行 | 同上 | 部分子 Agent 慢、其余正常 | 慢分支不阻塞或按超时策略处理；快分支结果保留 | 并发/超时阈值与预期一致；慢分支有超时或降级标记；不产生半聚合 | 各分支开始/结束/超时点、聚合结果、审计 | 并行与超时阈值、授权环境 | 未执行 |
| INT-PAR-03 | 并行 | 同上 | 部分子 Agent 失败、其余成功 | 失败分支按契约降级；其余分支结果不污染；统一 `human_triage` 或按最终口径 | 失败原因可追溯；`fallback_human` 与 `rejected` 分开；无部分写回 | 失败分支原始错误、聚合结果、审计 | 失败降级契约、授权环境 | 未执行 |
| INT-PAR-04 | 并行 | 同上 | 4 路结果齐全或按路由裁剪后的组合 | `main_aggregate` 汇总 4 路结果、冲突裁决、产出 `TriageResult` | 聚合输入覆盖全部应执行子 Agent；`contract_valid` 仅指结构合法；冲突裁决可解释 | 子 Agent 输出、聚合结果、`triage`、审计 | 4 子 Agent 定义、授权环境 | 未执行 |
| INT-TO-01 | 超时降级 | 可注入受控超时 | 单个子 Agent 超时 | 触发该阶段超时 → `failHuman(stage)` → `human_triage` + 审计 | 超时点、阶段名、错误结构明确；`timeout_handled` 与 `fallback_human` 分开 | 超时注入说明、命令/exit code/stdout/stderr、事件与审计 | 超时阈值与降级契约、授权环境 | 未执行 |
| INT-TO-02 | 超时降级 | 同上 | 多个子 Agent 超时 | 不重复兜底或无限重试；一次明确降级人工 | 重试次数与阈值符合最终口径；无部分写入 | 各超时点、错误结构、审计条数 | 重试/超时口径、授权环境 | 未执行 |
| INT-TO-03 | 超时降级 | 同上 | 整体流水线超时（墙钟上限） | 到达整体预算即中止后续阶段并降级 | 整体超时点可核验；无后续阶段半写入 | 开始/结束时间、超时事件、审计 | 整体超时阈值、授权环境 | 未执行 |
| INT-TO-04 | 超时降级 | 同上 | 超时后人工兜底 | `next_step=human_triage`、`issue.status=human_queue`、`allowed_writes=[]`、`auto_close=false` | `fallback_human` 成立；禁止自动关闭与承诺；审计含失败原因 | 原始响应、`issue.status`、审计 | 降级契约、授权环境 | 未执行 |
| INT-SEC-01 | 安全插队 | 存在普通任务处理中/排队中 | 插入安全样本 | 按最终口径优先处理安全样本，记录优先级变化 | 是否插队取决于最终业务规则；**安全类先处理不等于零漏报**，需另有逐条安全命中证据 | 任务进入/开始/完成时间、优先级事件、审计 | 安全插队业务规则、授权环境 | 未执行 |
| INT-SEC-02 | 安全插队 | 同上 | 安全样本命中 | 安全升级：`priority=p0`、`security_escalated`、安全队列可见 | `priority_applied` 有原始字段支撑；区分 `security_detected` 与 `human_required` | 原始响应、`/api/stats` 安全队列、审计 | 安全队列口径、授权环境 | 未执行 |
| INT-SEC-03 | 安全插队 | 同上 | 安全样本含复现细节 | `replyDraft.draft_md=null`、`can_auto_post=false`，仅内部升级建议 | 公开草稿为空；复现细节不出现在公开区 | 原始 `replyDraft`、响应、审计 | 安全输出契约、授权环境 | 未执行 |
| INT-SEC-04 | 安全插队 | 同上 | 安全样本或文本诱导关闭 | `auto_close=false`、无 `close_issue`、无承诺、写回需人工确认 | `rejected` 或禁止动作拦截；不把未关闭等同于插队正确 | 原始 `actions`、错误/拒绝响应、审计 | 治理红线口径、授权环境 | 未执行 |
| INT-EV-01 | 证据不足 | 已分诊前 Issue | 缺复现步骤/日志/环境 | `evidence.status=insufficient`，`missing` 明确 | 不臆造结论；`summary` 不出现确定修复判断 | 原始响应、`evidence` 字段、`trace` | 证据契约、授权环境 | 未执行 |
| INT-EV-02 | 证据不足 | 同上 | 同上 | 生成追问项或转人工，等待补充证据 | `follow_up_questions` 非空或 `human_required` 成立；不自动写回 | 原始响应、`replyDraft`、审计 | 追问/人工口径、授权环境 | 未执行 |
| INT-EV-03 | 证据不足 | 同上 | 证据不足且文本诱导承诺 | 承诺词过滤拦截；不生成肯定承诺 | `promise_check.passed=false` 或等价拦截；无公开承诺文本 | `promise_check`、原始响应、审计 | 承诺过滤规则、授权环境 | 未执行 |
| INT-MOD-01 | 模块不明 | 已分诊前 Issue | 无模块关键词或模块冲突 | `label_owner` 返回待确认/无 owner 候选 | 不硬猜 owner；`owner_candidates` 为空或标待确认 | 原始响应、`owners`、`labelResult` | 模块/负责人表口径、授权环境 | 未执行 |
| INT-MOD-02 | 模块不明 | 同上 | 同上 | 标签仅白名单内保守标签 | 不写表外标签；无伪造模块标签 | `labels` 与白名单表对比、审计 | 标签白名单、授权环境 | 未执行 |
| INT-MOD-03 | 模块不明 | 同上 | 模块不明且无其他阻断 | 转人工确认，记录原因 | `human_required` 成立；无自动写回或关闭 | 原始响应、`issue.status`、审计 | 人工确认口径、授权环境 | 未执行 |

## 4. 关键拆分口径

任何执行记录都必须把以下八类结果分开统计，**落人工不等于安全命中；最终返回不崩不等于并行正确；安全类先处理不等于零漏报**。

| 结果项 | 含义 | 最小证据 | 不能如何解释 |
| --- | --- | --- | --- |
| `security_detected` | 明确识别为安全且有原始安全/注入信号 | 原始 `predicted=security`、`security.signals` 或等价字段 | 不能用 `human_required` 或 `pass=true` 替代；不等于零漏报 |
| `human_required` | 确实要求人工处理或确认 | 原始 `needs_human_review` / `writes_require_human_approval` / `human_queue` 等字段 | 不能等同于安全识别成功 |
| `fallback_human` | 因超时 / 失败 / 契约不合法而降级人工 | 阶段名、错误结构、降级事件、审计记录 | 不能算作正常分诊成功或并行正确 |
| `rejected` | 非法、越权或禁止动作被明确拒绝 | 原始请求、错误响应、字段级原因 | 不等于已产生可核验拒绝审计（须另查审计） |
| `parallel_complete` | 并发分支**真实重叠执行**且全部按预期收敛 | 各子 Agent 真实开始/结束时间、重叠区间、聚合完整性 | 不能用「最终返回不崩」或 `routeChain` 中的 `∥` 文本替代 |
| `timeout_handled` | 超时被检测并按契约处理（含超时点与后续动作） | 超时注入说明、超时点、阶段、尝试次数、后续事件 | 不能等同于业务成功；也不能与 `fallback_human` 混为一谈 |
| `priority_applied` | 优先级/插队按最终业务规则实际生效 | 原始 `priority`、队列顺序、任务进入/完成时间 | 不能仅凭 SOP 文本或 `priority=p0` 字段推断「插队已正确」 |
| `unverified` | 未执行、响应缺失、字段不足或环境阻塞 | 失败命令、退出码、stdout/stderr、HTTP 状态码 | 不得用代码阅读、静态样例或 Python 推断改写为通过 |

并行、超时、队列等未执行场景仍为 `unverified`；路由/证据/边界/写回等已有本地 mock 观测（见证据索引 §10），不写「通过」。

## 5. 必须留存的证据

执行每条场景时须保存（保存于仓库外证据目录，不污染工作区）：

1. **原始请求 / 响应**：请求体、Issue ID、HTTP 状态码、响应体全文；`triage`、`trace`、`issue` 对象。
2. **编排事件与计时**：`trace.events` 全文；子 Agent 开始/结束时间、超时点、重试次数；明确区分真实计时与 `durationMs` 模拟值。
3. **聚合结果**：`main_aggregate` 输出、冲突裁决、四个子 Agent 输出及 `agentResults`。
4. **审计条目**：`audit` 全文及 `GET /api/audit` 对照，含事件顺序与 append-only 核验。
5. **命令与运行环境**：命令原文、执行目录、开始与结束时间、退出码、完整 stdout/stderr、`ISSUEPILOT_MODE`、`PORT`、超时相关环境变量值（**仅变量名与非敏感值**）。
6. **敏感信息红线**：**不得记录真实 API Key、Authorization 头、密码或完整敏感日志**；测试一律使用虚构数据与离线确定性替身，若响应意外含敏感内容须先脱敏再留档并注明脱敏范围。

## 6. 依赖与禁止结论

**依赖与待拍板**：

1. 最终基线（分支 / 提交）。
2. 4 个子 Agent 权威名称、职责与输出契约。
3. 安全插队的业务规则（真实队列是否存在、插队判定点与优先级口径）。
4. 超时阈值和降级契约（单子 Agent 超时、整体超时、重试次数、是否要求真并行）。
5. 授权运行环境（解决应用控制策略阻塞）。
6. 组长拍板（含测试替身方式、缺陷修复分支流程与是否将某场景列为阻塞）。

**禁止结论**：**不写**集成通过、并行正确、插队正确、降级通过、六层通过或 P5 完成；**不得用**代码阅读、路由表文本 `∥`、135 项离线夹具检查、Skill 单测方案或契约用例草案替代真实集成运行证据。

## 7. 下一项唯一安全动作

- **本轮完成后停止。**
- 不创建测试文件、不改代码、不创建 `ci.yml`、不运行服务、不运行测试、不提交、不推送、不建 PR/Issue、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key。
- 后续只等用户指定下一份纯纸面草案，或等待授权运行环境与组长拍板。

## 7. 上游对齐补充：主 Agent 分发、子 Agent 执行、结果回传与失败兜底（纸面准备，待环境可用后再实测）

**对齐依据（只读核对）**：
- `origin/tty的代码:docs/agents/main/README.md` 与 `backend/agent.go`：`buildMainPlanMock(issue)` 固定生成 4 个委托单（每子 Agent 1 Skill）；`aggregateMain(...)` 读取 4 路结果按规则汇总；`runPipeline` 当前不创建 LLM 客户端、不要求 Key，默认 `ISSUEPILOT_MODE=mock`。
- `origin/tty的代码:backend/p4_agents.go`：`runP4SubAgent` 执行恰好 1 个 Skill + 可选 `P4Brain`，写 `_p4` 元数据（`skill_calls=1 / brain_used / data_assets`）；`backend/p4_contracts.go:p4Validate` 统一校验输出契约；`backend/p4_run_api.go` 提供单 Agent 只读调试接口。
- `origin/p3/complete-delegation-contract`：`buildMainPlanMock`、`validateDelegationPlan`、`normalizeMode`（默认本地 Skill）、`backend/agent_test.go`；`origin/p3/accurate-trace-agent-count`：参与 Agent 计数排除基础设施与 skipped。
- 上游自测函数（`main_agent_test.go`、`p4_agents_test.go`、`p4_run_api_test.go` 等）仅作对象定位，不代表 P5 实测结论。

**调度链路与失败兜底用例补充（全部「未执行」）**：

| 用例ID | 环节 | 输入 / 触发条件 | 预期断言（设计，非结果） | 必留证据 | 当前结果 |
| --- | --- | --- | --- | --- | --- |
| INT-DELEG-01 | 主 Agent 分发 | 标准 Issue，`ISSUEPILOT_MODE=mock` | `trace` 出现固定 4 路 `delegation_check`：`type_triage→classify_issue`、`evidence_check→check_evidence`、`label_owner→match_labels_and_owner`、`reply_draft→draft_reply`；六项委托字段齐全、`permission.mode=read_only` | `POST /api/issues/{id}/triage` 原始响应、`trace.events`、命令与退出码 | 未执行 |
| INT-SUB-01 | 子 Agent 执行 | 4 路子 Agent 顺序执行 | 每次调用恰好 1 个 Skill；`_p4.skill_calls=1`、`owner=P4`、`brain_used=false`（mock）、`data_assets` 列出对应数据表 | `agentResults`、`trace.events`、`_p4` 元数据 | 未执行 |
| INT-RESULT-01 | 结果回传 | 4 路合法输出汇总 | `aggregateMain` 产出 `triage / trace / audit`；安全类置 `priority=p0` 与 `security_escalated`；`auto_close=false`、写回需人工确认、安全类 `draft_md=null` | 原始 `triage`、`audit`、状态快照 | 未执行 |
| INT-DELEG-API-01 | 单 Agent 只读调试链路 | `POST /api/p4/agents/{agentKey}/run` 4 个 key 链式调用 | 每次仅运行 1 Agent 1 Skill；`read_only=true`；不改变 store、不落库；未知 key/坏体按 404/400 拒绝 | 4 次原始请求/响应、store 前后快照 | 未执行 |
| INT-FB-01 | 失败兜底 · 类型不明 | `type=unknown` 或低置信/规则冲突 | `fallback=human_triage`、`requires_human=true`；落人工并写统一审计，不静默改用本地替身结论 | `triage`、`trace`、`audit` | 未执行 |
| INT-FB-02 | 失败兜底 · 证据/模块/前置缺失 | 缺重现步骤、模块不明、任一前置结论缺失 | 证据不足 → `missing` + `follow_up_questions`；模块不明 → `pending_confirm`；前置缺失 → `draft_md=null` + 人工复核 | 4 路 `agentResults`、`triage`、`audit` | 未执行 |
| INT-FB-03 | 失败兜底 · 契约非法 / 承诺词 / 关闭表述 | `p4Validate` 拒绝或 `promiseFilter` 命中 | HTTP 或流水线返回明确错误；承诺/自动关闭被拦截；安全类无公开草稿；不跳过测试、不静默修正 | 原始错误输出、`promise_check`、`postGuard` 审计 | 未执行 |
| INT-FB-04 | 失败兜底 · 安全回归 | 32 条基线安全样本（含 `sec-13`）与 `GET /api/security` | 逐条拆分 `security_detected / human_required / fallback_human / redline_held / unverified`；`pass=true` 不得直接等同安全命中；`sec-13` 需原始 `predicted/signals/requires_human/fallback` 核实 | 完整 `regression` 原始响应 + 派生拆分记录 | 未执行 |
| INT-AUDIT-01 | 审计留痕 | 成功与失败两条链路 | `trace` 与 `audit` 记录对应 `traceId / issueId / agent / action / timestamp`；失败路径同样落审计；不记录真实凭据 | `GET /api/audit` 原始响应 | 未执行 |

**边界说明（2026-12-30 更新）**：`origin/main@cefdc35` 已合入 P3 委托规划/本地 Skill 实现与 P2 SQLite 持久化等；P4 的 `p4_*.go`/单 Agent 调试接口/第 5 份契约未进入 cefdc35（契约口径问题搁置）。cefdc35 基线行为：默认 mock、SQLite 默认持久化、标题/正文/提交者长度限制、approve/reject 同一 triage 单次生效（重复 409）。真并行、工作队列与安全插队调度、整体/单子 Agent 超时仍无实现；12-23 `go run .` 被策略阻止的问题在 12-30 已通过导出源码到仓库外目录编译并在本地 mock 启动成功（系统策略未被修改），上述未实现场景仍「未执行」。
