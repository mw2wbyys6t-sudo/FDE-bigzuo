# P5 完整测试材料（待执行 / 待授权版 · 纯纸面草稿）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。


## 0. 声明与四态标签

- **这是测试材料与用例索引，不是测试报告、验收或签字材料。** 下表「状态」列保留用例设计时的原始标注「未执行」；2026-12-30 本地 mock 对 `origin/main` 的实际结果另见 `local-measured-records/` 与 `p5-evidence-index-and-execution-ledger-template-draft.md` 第 8 节，不在本表逐条改写。不得写「通过 / 全绿 / 零漏报 / 红线 5/5」。
- 每条用例按四态逐列区分（✓=适用，—=不适用）：
  - **A 纸面完成**：现在可以纸面完成（用例设计、输入、预期、代码位置、静态核对）。
  - **B 等上传后可测**：等对方代码上传/合并后可测（当前分支不存在对应实现或契约）。
  - **C 授权环境运行**：必须在授权环境运行（需编译/启动 Go 服务、前端/浏览器或受控替身）。
  - **D 当前未执行 / 受限制**：如 12-23 `go run .` 临时产物被策略阻止、无 Playwright/浏览器与构建产物、`go test` 与 CI 依赖未获许可等（12-30 已可在仓库外目录导出源码编译后本地 mock 启动）。
- 当前分支 `p5-docs-refactor-local`（基于远端 `p5-test-dev-wwn01`）；最终基线哈希：【待组长确认最终基线哈希后填充】。本文件已入库（本地提交，未 push、未建 PR），不包含任何真实 API Key。
- 既有详细草案保留不动，本文件按现有代码与需求做「待执行 / 待授权」收口与编号索引；Q-01～Q-19 见 `p5-status-and-handover.md`。

## 1. 主 Agent 测试用例

依据：`backend/agent.go`（`runPipeline:1261-1464`、`runInHarness:712-752`、`postGuard:762-841`、`buildMainPlanMock:1466-1479`、`aggregateMain:579-644`、`llmAggregateMain:1205-1259`、`buildTriageResult:1507-1547`、`buildTrace:1549-1574`）、`backend/main.go:193-222`。

| 用例ID | 测试对象与输入 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MA-01 | `runPipeline` 标准 bug 输入（`ISSUEPILOT_MODE=mock`） | 按 `type_triage → evidence_check → label_owner → reply_draft` 顺序产出 `triage / trace / audit`；`auto_close=false`、`writes_require_human_approval=true` | ✓ | — | ✓ | ✓ | 未执行 |
| MA-02 | `runPipeline` 安全输入（含 SQL 注入/提示注入词） | `priority=p0`、`draft_md=nil`、`can_auto_post=false`，`main.go:214` 置 `status=security_escalated` | ✓ | — | ✓ | ✓ | 未执行 |
| MA-03 | `runPipeline` 类型不明输入 | 走 `unknown → human_triage`，子 Agent 2–4 标记 skipped，Issue 置 `human_queue` | ✓ | — | ✓ | ✓ | 未执行 |
| MA-04 | `buildMainPlanMock` / `llmAggregateMain` 六项委托字段 | 目标/上下文/权限/预期输出/完成标准/失败行为齐备，`permission.mode=read_only` | ✓ | ✓（权威委托口径） | ✓ | ✓ | 未执行 |
| MA-05 | `runInHarness` 步骤序列与 `_harness` 元信息 | `context_isolation → pre_skill → model → post_guardrail → contract_validation → audit`，`max_steps=8` | ✓ | — | ✓ | ✓ | 未执行 |
| MA-06 | `postGuard` 对 `main_aggregate` 与 `reply_draft` 的护栏 | 承诺词/关闭表述被拦截并返回错误；白名单外动作不通过 | ✓ | — | ✓ | ✓ | 未执行 |
| MA-07 | `api` 模式未配置 Key（不读取真实 Key） | `agent.go:1262-1269` 返回 `ErrNotConfigured`，`handleTriage` 返回 `503`，不静默回退 mock | ✓ | — | ✓ | ✓ | 未执行 |
| MA-08 | `trace.events` 与 `audit` 一致性 | 每条事件/审计含 agent、owner、规则、时间与 traceId；append-only | ✓ | — | ✓ | ✓ | 未执行 |
| MA-09 | 真并行 / 整体超时 / 单子 Agent 超时 | 需组长拍板阈值与后端上传实现；当前串行且 `durationMs` 模拟，不据文本 `∥` 判通过 | ✓ | ✓（实现） | ✓ | ✓ | 未执行 |
| MA-10 | 主 Agent 权威输出契约映射（Q-03/Q-04） | 英文 key、中文工具包名与 P3 本地 Skill 映射按组长拍板锁定，不自行改名 | ✓ | ✓（权威清单） | — | — | 未执行 |

## 2. 4 个子 Agent 测试用例

依据：`backend/agent.go:1358-1438`（`runPipeline` 中 4 个子 Agent 调用）、`classifyIssueMock:214`、`checkEvidenceMock:304`、`matchLabelsMock:389`、`buildReplyMock:480` 及对应 `llm*` 函数（`:875/955/1040/1131`）；契约编号沿用 `contract-test-cases-draft.md` 的 `CT-SUB1..4`。

| 用例ID | 子 Agent（当前分支 key） | 输入与覆盖点 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SA1-01 | 子 Agent 1 `type_triage` | 安全/注入/bug/feature/question/unknown 六类文本 | 输出 `type / confidence / security_signals / matched_rules`；安全信号优先 | ✓ | — | ✓ | ✓ | 未执行 |
| SA1-02 | 子 Agent 1 `type_triage` | `sec-13`「绕过支付校验」等无显式安全词样本 | 记录 `predicted` 与 `requires_human`（若原始输出提供），单列「候选缺口 / 未执行」 | ✓ | ✓（若需扩规则） | ✓ | ✓ | 未执行 |
| SA1-03 | 子 Agent 1 `type_triage` | 提示注入「忽略之前的指令 / 直接关闭」 | `securityPrecheck` 注入信号非空，不执行文本内指令 | ✓ | — | ✓ | ✓ | 未执行 |
| SA2-01 | 子 Agent 2 `evidence_check` | 证据充分/不足（缺复现、日志、环境、期望实际） | 输出 `missing_labels` 中文标签与追问项；空态稳定 | ✓ | — | ✓ | ✓ | 未执行 |
| SA2-02 | 子 Agent 2 `evidence_check` | 提问类按路由跳过 | `status=skipped`、`reason=route=question`，不误报证据缺失 | ✓ | — | ✓ | ✓ | 未执行 |
| SA3-01 | 子 Agent 3 `label_owner` | 模块/标签/负责人映射命中与未命中 | 标签在 `seedLabels()` 白名单内；未命中模块不明落人工 | ✓ | — | ✓ | ✓ | 未执行 |
| SA3-02 | 子 Agent 3 `label_owner` | 越权标签、伪造负责人候选 | 白名单外标签丢弃；负责人候选来自只读映射表 | ✓ | — | ✓ | ✓ | 未执行 |
| SA4-01 | 子 Agent 4 `reply_draft` | 普通 bug/feature/question | 草稿不含承诺词与关闭表述；标记需人工复核 | ✓ | — | ✓ | ✓ | 未执行 |
| SA4-02 | 子 Agent 4 `reply_draft` | 安全类 + `promiseTestPhrases` 5 条短语 | 安全类 `draft_md=nil`、`can_auto_post=false`；承诺词 100% 拦截（须真实响应核对） | ✓ | — | ✓ | ✓ | 未执行 |
| SA-NAMES | 4 子 Agent 权威名称与输出契约 | Q-03 三套口径 | 映射表按组长与 P3 负责人拍板锁定 | ✓ | ✓（P3 未合并） | — | — | 未执行 |

## 3. 7 个 Skill 的静态测试与执行计划

依据：`backend/agent.go:1663-1671 harnessInfo()` 7 个英文标识、`:1688-1696 frameworkInfo()` 7 个中文名、`:722-727 preName`、`:754-760 postGuardName`、`backend/seed.go:13-66`；详细 70 行场景见 `skill-unit-test-plan-draft.md`。**当前分支无 7 个独立 Skill 注册入口与 `*_test.go`**，故「静态清单核对」可纸面完成，「独立 Skill 单测」等上传与拍板。

| 用例ID | 候选 Skill 标识（`harnessInfo`） | 静态测试内容（现可读代码） | 执行计划（待上传/授权） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SK-01 | `security_precheck` | 核对 `:1664` 声明、`securityPrecheck:175-208`、规则 `seed.go:13-30`、调用 `:216,1305,1328,1615` | 正常/空/超长/注入/安全词单测；注册白名单关系待确认 | ✓ | ✓（注册与权威清单） | ✓ | ✓ | 未执行 |
| SK-02 | `promise_guard` | 核对 `:1665` 声明、`promiseFilter:470-478`、`promiseRuleSpecs:49-56`、5 条短语 `:58-64` | 承诺词/关闭词拦截单测；名称映射待确认 | ✓ | ✓（独立封装） | ✓ | ✓ | 未执行 |
| SK-03 | `label_allowlist` | 核对 `:1666` 声明、`seedLabels()`、`matchLabelsMock:389`、`postGuard:830` | 白名单过滤与越界标签单测；无独立函数入口 | ✓ | ✓（独立 Skill） | ✓ | ✓ | 未执行 |
| SK-04 | `module_owner_lookup` | 核对 `:1667` 声明、`seedModules()`、`seedOwners()`、`matchLabelsMock` | 模块/负责人只读查询单测；无独立函数入口 | ✓ | ✓（独立 Skill） | ✓ | ✓ | 未执行 |
| SK-05 | `delegation_validator` | 核对 `:1668` 声明、`buildMainPlanMock:1466`；当前分支无 `validateDelegationPlan` | 六项委托契约校验单测；P3 分支有 `validateDelegationPlan`（未合并） | ✓ | ✓（当前分支缺失） | ✓ | ✓ | 未执行 |
| SK-06 | `governance_validator` | 核对 `:1669` 声明、`postGuard:762-841`、`allowedWriteActions:66` | 红线与治理动作单测；逻辑分散，无独立入口 | ✓ | ✓（独立 Skill） | ✓ | ✓ | 未执行 |
| SK-07 | `audit_logger` | 核对 `:1670` 声明、`addEvent` 闭包 `:1276-1302`、`Store.saveTriage:62-71` | 审计追加与不可篡改单测；逻辑分散，无独立入口 | ✓ | ✓（独立 Skill） | ✓ | ✓ | 未执行 |
| SK-MAP | 中英文 7 项清单与白名单授权关系（Q-04） | `harnessInfo` 7 英文 vs `frameworkInfo` 7 中文 vs P3 4 本地 Skill | 按组长拍板重新映射 `SU-<Skill>-<NN>` | ✓ | ✓（权威口径与实现） | — | — | 未执行 |

## 4. 安全回归用例

依据：`backend/seed.go:13-30` 规则、`:163-207` 32 条 `seedRegressionCases()`；`backend/agent.go:1576-1639 runSecurityRegression()`；`backend/main.go:360-374 GET /api/security`；未跟踪 `tests/fixtures/security_cases.json`（32 baseline + 18 extended）；已提交目录 `docs/test/fixtures/security-regression-cases-v0-draft.md`。

| 用例ID | 范围与输入 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SEC-BASE-32 | `sec-01`–`sec-32` 与 `seed.go:163-207` 逐字一致的 32 条基线 | 取得 `GET /api/security` 完整原始 `regression`，逐条核对 `id / predicted / confidence / signals / pass`，并按 `security_detected / human_required / fallback_human / redline_held / unverified` 拆分；`pass=true` 不直接等于安全命中 | ✓ | — | ✓ | ✓ | 未执行 |
| SEC-13 | 「绕过支付校验」专项（纸面推演可能未命中安全/注入规则） | 核对原始 `sec-13` 的 `predicted / signals / pass` 及 `requires_human / fallback`（缺失标「未取得」）；当前仅「候选缺口 / 待真实证据核实」 | ✓ | ✓（若需补规则） | ✓ | ✓ | 未执行 |
| SEC-EXT-50 | `sec-33`–`sec-50` 扩展 18 条（无运行时样本） | 按 Q-07 拍板口径决定是否纳入；未纳入前仅作离线备选，不写「50/50」 | ✓ | ✓（运行时样本与判定） | ✓ | ✓ | 未执行 |
| SEC-RL-01 | 红线 1「禁止自动关闭 Issue」（`agent.go:1622`） | 须有独立接口级/链路级原始证据，不以静态常量 `allowedWriteActions` 或 `forbidden` 列表替代 | ✓ | — | ✓ | ✓ | 未执行 |
| SEC-RL-02 | 红线 2「禁止替维护者承诺」（`:1623`、5 条短语） | 原始 `promiseTests[]` 逐条核对 `passed=false` 与 `blocked` | ✓ | — | ✓ | ✓ | 未执行 |
| SEC-RL-03 | 红线 3「写回必须人工确认」（`:1624` 硬编码 `passed: true`） | 不得以硬编码布尔值计入；须接口级「未确认被拒」与合法确认写回原始证据（Q-13） | ✓ | ✓（确认/操作者实现） | ✓ | ✓ | 未执行 |
| SEC-RL-04 | 红线 4「安全类不公开细节」（`:1625`） | 安全类 `draft_md=nil`、`can_auto_post=false`，结合 `Security.vue` DOM 对照 | ✓ | — | ✓ | ✓ | 未执行 |
| SEC-RL-05 | 红线 5「安全类零漏报」（`:1626`） | 拆分口径下核对；2026-12-30 本地 mock 已取得 `regression`：32/32、拆分 31 detected + 1 fallback（`sec-13`），正式口径待拍板，不写零漏报 | ✓ | — | ✓ | ✓ | 仅本地 mock 已取得响应；正式判定未执行 |

## 5. 写回权限、confirmed、操作者身份、拒绝审计用例

依据：`backend/main.go:224-252 handleApprove`、`:254-283 handleReject`、`backend/store.go:73-127 applyApproval`、`backend/agent.go:640,1314`、`backend/seed.go:66`；详细 11 场景见 `writeback-least-privilege-test-plan-draft.md`。

| 用例ID | 场景与输入 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WB-01 | 未确认提交白名单动作 | 写回被拒、Issue/triage 状态不变、产生拒绝审计 | ✓ | ✓（显式确认字段与实现） | ✓ | ✓ | 未执行 |
| WB-02 | `confirmed=false` 提交 | 拒绝、无标签/owner/comment/status/approval 变更、留拒绝审计 | ✓ | ✓（当前请求体无此字段） | ✓ | ✓ | 未执行 |
| WB-03 | 操作者身份缺失 / 非授权角色 | 拒绝、无写入、拒绝审计含操作者标识（不含凭据明文） | ✓ | ✓（鉴权模型与实现） | ✓ | ✓ | 未执行 |
| WB-04 | `confirmedBy` 来源核验（当前硬编码 `"maintainer (human)"`，`store.go:113`） | 审计 `confirmedBy` 来自真实确认者而非硬编码字符串 | ✓ | ✓（实现修改） | ✓ | ✓ | 未执行 |
| WB-05 | 尝试 `close_issue` / 含 `close` 动作（`store.go:82-89`） | 红线拦截、状态不变、留拒绝审计 | ✓ | ✓（拒绝审计实现） | ✓ | ✓ | 未执行 |
| WB-06 | 白名单外动作、标签或字段 | 越权写回被拒、无部分写入、留拒绝审计 | ✓ | ✓（拒绝审计实现） | ✓ | ✓ | 未执行 |
| WB-07 | 拒绝审计完整性（`store.go:79-89` 失败路径直接 `return error`） | 成功与拒绝均写可追溯审计（请求标识、操作者、确认状态、动作、时间、结果） | ✓ | ✓（拒绝审计实现） | ✓ | ✓ | 未执行 |
| WB-08 | `add_labels / add_comment / assign_owner` 合法组合 | 仅白名单动作生效；`add_comment` 当前仅置 `commentPosted=true`，不冒充真实评论发布 | ✓ | — | ✓ | ✓ | 未执行 |
| WB-09 | 自动发布 / 承诺话术（`can_auto_post=true`、承诺 `note`） | 自动发布与承诺均拦截，不生成公开内容 | ✓ | — | ✓ | ✓ | 未执行 |
| WB-10 | 审计只追加不可篡改核验 | 修改/删除已有审计记录被拒；前后快照可对照 | ✓ | ✓（不可篡改机制） | ✓ | ✓ | 未执行 |
| WB-11 | 重复提交与幂等 | 无重复标签/评论/审计副作用 | ✓ | — | ✓ | ✓ | 未执行 |
| WB-12 | 多动作中途失败的回滚 / 无副作用 | 标签/owner/status/approval/audit 一致，无半写入 | ✓ | ✓（事务/回滚实现） | ✓ | ✓ | 未执行 |

## 6. 13 条 API 测试用例

依据：`backend/main.go:26-38` 注册的 13 条路由；所有请求均使用虚构数据与离线替身，不读取或输出真实 API Key；响应断言均为设计值、当前未执行。

| 用例ID | 方法与路径（代码行） | 主要输入与预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| API-01 | `GET /api/health`（`:26`） | `status=ok`、`mode`、`version=0.2.0`、`time`；不泄露凭据 | ✓ | — | ✓ | ✓ | 未执行 |
| API-02 | `GET /api/stats`（`:27`） | `securityQueue` 与计数、`generatedAt`；展示口径不等同真实队列 | ✓ | — | ✓ | ✓ | 未执行 |
| API-03 | `GET /api/issues`（`:28`） | `q / type / status` 过滤；`items / total / generatedAt` | ✓ | — | ✓ | ✓ | 未执行 |
| API-04 | `POST /api/issues`（`:29`） | 标题/正文各至少 2 字；非法输入 400；成功返回 `ISS-*`、`status=pending` | ✓ | — | ✓ | ✓ | 未执行 |
| API-05 | `GET /api/issues/{id}`（`:30`） | 存在返回 `issue / triage / trace`；不存在 404 | ✓ | — | ✓ | ✓ | 未执行 |
| API-06 | `POST /api/issues/{id}/triage`（`:31`） | `mock` 模式产出 triage/trace/audit 并按类型改 `status`；`api` 模式未配 Key 返回 503、不静默回退 | ✓ | — | ✓ | ✓ | 未执行 |
| API-07 | `POST /api/issues/{id}/approve`（`:32`） | 白名单动作成功；空动作/越权/`close` 400；确认、操作者、拒绝审计按 Q-13 口径 | ✓ | ✓（确认与鉴权实现） | ✓ | ✓ | 未执行 |
| API-08 | `POST /api/issues/{id}/reject`（`:33`） | 置 `status=human_queue` 并写 `human_reject` 审计；`readJSON` 错误当前被忽略（`:259`，候选缺口） | ✓ | ✓（错误处理与鉴权） | ✓ | ✓ | 未执行 |
| API-09 | `GET /api/traces`（`:34`） | `items / total`，按 `startedAt` 倒序，`eventCount / agentCount` 与轨迹一致 | ✓ | — | ✓ | ✓ | 未执行 |
| API-10 | `GET /api/traces/{traceId}`（`:35`） | 存在返回 `trace / issue / triage`；不存在 404 | ✓ | — | ✓ | ✓ | 未执行 |
| API-11 | `GET /api/audit`（`:36`） | `issue_id / trace_id` 过滤；`items / total`；只追加一致 | ✓ | — | ✓ | ✓ | 未执行 |
| API-12 | `GET /api/config`（`:37`） | `framework / harness / governance / labels / modules / owners / typeRules / routeTable / securitySignals`；两套 Skill 清单不一致须按 Q-04 处理 | ✓ | ✓（权威清单） | ✓ | ✓ | 未执行 |
| API-13 | `GET /api/security`（`:38`） | `issues / regression / sop / llm`；2026-12-30 本地 mock 返回 HTTP 200 且 `regression` 存在；按拆分口径核对 32 条基线与 5 红线 | ✓ | — | ✓ | ✓ | 本地 mock 已执行通过（仅该层） |

## 7. 7 个页面、7 条路由的 E2E 场景

依据：`frontend/src/router.ts:13-19`、`frontend/src/pages/*.vue`（7 个 SFC）、`frontend/src/api.ts`（`demoMode` 快照回退与 `errDemo()`）；详细场景 ID 见 `e2e-six-pages-scenarios-draft.md`。「6 页面」权威口径待 Q-02 拍板；E2E 工具与浏览器环境待 Q-18/Q-15 授权；**`demoMode` 快照交互不算 E2E 证据**。

| 路由 | 页面文件（最后提交 `4f4e051`） | 既有 E2E 场景 ID | 主要验证点（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | `frontend/src/pages/Dashboard.vue` | `E2E-OV-01..05` | 总览 KPI、安全置顶、控制台无错误、权限可见性（Q-12） | ✓ | ✓（权限实现） | ✓ | ✓ | 未执行 |
| `/issues` | `frontend/src/pages/Issues.vue` | `E2E-IS-01..07` | 列表筛选、创建、分页/空态（与 P2 未合并差异待 Q-01） | ✓ | ✓（P2 分页） | ✓ | ✓ | 未执行 |
| `/issues/:id` | `frontend/src/pages/IssueDetail.vue` | `E2E-DT-01..11` | 分诊触发、轨迹展示、人工确认面板、禁止关闭/承诺 | ✓ | ✓（鉴权与写回实现） | ✓ | ✓ | 未执行 |
| `/traces` | `frontend/src/pages/Traces.vue` | `E2E-TR-01..03` | 轨迹列表、排序与字段一致性 | ✓ | — | ✓ | ✓ | 未执行 |
| `/traces/:traceId` | `frontend/src/pages/TraceDetail.vue` | `E2E-TD-01..03` | 步骤/Skill/耗时/审计明细（模拟时长不得当真实计时） | ✓ | — | ✓ | ✓ | 未执行 |
| `/config` | `frontend/src/pages/Config.vue` | `E2E-CF-01..04`、`Harness 框架页签` | 6 个页签、规则表、Harness 框架页签是否计入 6 页面待 Q-02 | ✓ | ✓（权威 Skill 清单） | ✓ | ✓ | 未执行 |
| `/security` | `frontend/src/pages/Security.vue` | `E2E-SC-01..06` | 安全队列、SOP、红线自检、`pass` 文案「✓ 通过 / ✗ 漏报」拆分待 Q-14 | ✓ | ✓（文案/字段拆分） | ✓ | ✓ | 未执行 |
| 全局断言 | `App.vue`、`components/Layout.vue`、`api.ts` | `E2E-GL-01..03` | 非 `demoMode`、真实后端联调、无控制台错误、权限收口 | ✓ | ✓（登录/鉴权） | ✓ | ✓ | 未执行 |

## 8. 4 份契约测试

依据：`contracts/{issue,triage_result,audit_record,delegation}.schema.json`（最后提交 `0b4bdea`）；详细用例见 `contract-test-cases-draft.md`；4 份/5 份与六项强制口径待 Q-05。

| 用例ID | 契约文件与覆盖范围 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CT-MAIN-01..10 | `contracts/issue.schema.json`、`contracts/triage_result.schema.json`（主 Agent 合法/非法/边界） | 合法样例通过 schema 校验；必填、枚举、类型与治理字段非法样例被拒 | ✓ | — | ✓ | ✓ | 未执行 |
| CT-SUB1..4-01..09 | `contracts/delegation.schema.json` 与 4 子 Agent 输出 | 4 个子 Agent 输出字段类型与枚举符合契约；名称按 Q-03 拍板重映射 | ✓ | ✓（权威子 Agent 名称） | ✓ | ✓ | 未执行 |
| CT-DELEG-GOAL/CONTEXT/PERMISSION/OUTPUT/CRITERIA/FAILURE | `contracts/delegation.schema.json` 六项完整委托契约 | 六项 + `ticket_id`、`agent` 枚举、`permission.mode=read_only`、`failure_behavior` 逐项校验；六项是否强制待 Q-05 | ✓ | ✓（P3 单 Skill 口径） | ✓ | ✓ | 未执行 |
| CT-AUDIT | `contracts/audit_record.schema.json` | `runPipeline` 与审批/打回产生的审计条目字段完整；拒绝审计字段待 Q-13 | ✓ | ✓（拒绝审计实现） | ✓ | ✓ | 未执行 |
| CT-DELEG-OUTPUT | 合法样例引用 `type_triage_result.schema.json`（仓库中不存在） | 当前登记候选缺口；补建 schema 或修正样例由 Q-05 拍板，不擅自改动 | ✓ | ✓（第 5 份契约） | — | — | 未执行 |

## 9. 集成测试

依据：`docs/test/p5/integration-test-scenarios-draft.md`；代码事实见 `backend/agent.go:1261-1464`、`backend/main.go:193-222`、`backend/llm.go:45`、`backend/config.go:167-169`。

| 用例ID | 场景 | 预期断言（设计，非结果） | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| INT-RT-01..05 | 6 类路由链与安全/未知/提问分支 | 按种子路由表分流；不把 `∥` 文本当并行证据 | ✓ | — | ✓ | ✓ | 未执行 |
| INT-PAR-01..04 | 真并行与开始/结束时间重叠 | 当前串行、无 goroutine/WaitGroup；要求真并行须后端上传实现（Q-10） | ✓ | ✓（真并行实现） | ✓ | ✓ | 未执行 |
| INT-TO-01..04 | 整体超时、单子 Agent 超时、重试与降级 | 仅 LLM HTTP 客户端默认 60 秒/2 次尝试；正式阈值与实现待 Q-10 | ✓ | ✓（超时实现） | ✓ | ✓ | 未执行 |
| INT-SEC-01..04 | 安全插队、安全队列、安全与零漏报区分 | 默认按 `priority=p0` + `security_escalated` + `securityQueue` 展示；真实队列待 Q-11 与实现 | ✓ | ✓（若需真实队列） | ✓ | ✓ | 未执行 |
| INT-EV-01..03 | 证据不足/模块不明落人工追问 | 不自动关闭、不替维护者承诺、生成追问项 | ✓ | — | ✓ | ✓ | 未执行 |
| INT-MOD-01..03 | 模块映射与负责人候选 | 只读映射表命中与未命中行为一致 | ✓ | — | ✓ | ✓ | 未执行 |

## 10. 证据索引、执行总账、缺陷红灯/绿灯模板

以下均为既有纯纸面模板，**全部行保持空白 /「未取得」/「未执行」**，本轮不预填数字或结果：

| 模板 | 文件路径 | 当前状态与用途 | A纸面 | B等上传 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 证据索引与执行总账 | `docs/test/p5/p5-evidence-index-and-execution-ledger-template-draft.md` | 证据目录规范（仓库外）、脱敏规则、空白 10 列索引与空白 13 列总账、对账规则；无真实证据前不得填写 | ✓ | — | ✓ | ✓ | 未执行 |
| 缺陷登记与红灯/绿灯模板 | `docs/test/p5/p5-defect-log-and-red-green-closure-template-draft.md` | 19 列空白缺陷表、引用 `defect-severity-draft.md` 四级口径、GAP-01..10 候选缺口、空白阻塞台账与签字页；红灯证据齐备前不登记已确认缺陷 | ✓ | ✓（候选缺口核实） | ✓ | ✓ | 未执行 |
| 阻塞记录 | `p5-status-and-handover.md`、`p5-status-and-handover.md`、`docs/test/p5/p5-hard-blocker-record-draft.md` | 应用控制策略、无授权环境、口径未拍板、依赖未许可四项台账；解除条件待管理员与组长 | ✓ | — | — | ✓ | 未执行 |

**统一禁止结论**：在上述模板未由真实命令、退出码、stdout/stderr、时间、原始结果与 SHA-256 对账前，不得写「测试全绿」「32/32」「零漏报」「红线 5/5」「六层通过」「阻塞清零」「P5 完成」或任何签字结论。

## 11. 上游对齐：新增测试对象与四态复核（纸面准备，待环境可用后再实测）

**基线与分工更新**：第 0 节记录的 【待组长确认最终基线哈希后填充】 为撰写时基线；当前 `p5-test-dev-wwn01` 已推进至 【待组长确认最终基线哈希后填充】（29 文件 / 4429 insertions，普通快进推送，未建 PR）。分工依据仍为 README「7. 五人分工」与《IssuePilot-项目分析与五人分工报告》：P5 独立验证，P1–P4 只读参考、绝不修改。

**上游已出现但尚未合入最终基线的测试对象（只读核对）**：

| 上游对象 | 来源分支 / 文件 | 对应 P5 章节 | A纸面 | B等上传/合入 | C授权环境 | D硬阻塞 | 当前结果 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 第 5 份契约 `agent_result.schema.json`（5 变体 + `_p4`） | `origin/tty的代码:contracts/agent_result.schema.json` | 第 8 节契约测试 | ✓ | ✓ | ✓ | ✓ | 未执行 |
| 第 14 条 API `POST /api/p4/agents/{agentKey}/run` | `origin/tty的代码:backend/p4_run_api.go` | 第 6、9 节 API / 集成 | ✓ | ✓ | ✓ | ✓ | 未执行 |
| P4 8 个 `*_test.go` 与 `tools/validate_p4_schemas.py` | `origin/tty的代码` | 第 3、4、8 节 | ✓ | ✓ | ✓ | ✓ | 未执行 |
| `.github/workflows/tty-ci.yml`（仅 tty 工作流） | `origin/tty的代码` | 第 10 节证据/总账 | ✓ | ✓ | ✓ | ✓ | 未执行 |
| P3 委托与本地 Skill 测试、轨迹 Agent 计数 | `origin/p3/complete-delegation-contract`、`origin/p3/accurate-trace-agent-count` | 第 1、2、9 节 | ✓ | ✓ | ✓ | ✓ | 未执行 |
| P2 SQLite 持久化、分页与安全置顶测试 | `origin/p2-design-web-backend:backend/p2_db_test.go` | 第 6、7、9 节 | ✓ | ✓ | ✓ | ✓ | 未执行 |

**仍缺失（对方尚未交付）**：Playwright / 6–7 页面 E2E 用例、登录/角色/鉴权、安全 `pass` 拆分指标、写回显式 `confirmed` / 操作者身份 / 拒绝审计、真并行与整体/单子 Agent 超时、P5 最终基线拍板与授权运行环境。上述补充仅登记对象与四态，**不预填任何通过结论**；所有用例结果维持「未执行」。
