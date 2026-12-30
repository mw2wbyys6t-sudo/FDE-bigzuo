# backend 单测覆盖现状与缺口（纸面梳理，不新增 go 测试文件）

> **定位**：只读盘点现有 `backend/*_test.go` 覆盖点与缺口，仅纸面记录。**本次不新增、不修改任何 `*_test.go`，不改业务代码。**
>
> **盘点口径（2026-12-30 更新，基线 `origin/main@cefdc35`）**：`origin/main@cefdc35` 的 `backend/*_test.go` 为 **11 个文件、18 个顶层 Test 函数**（含子测试共 27 个 RUN；原文写 19 个为计数笔误，已更正）；本工作分支 `p5-docs-refactor-local` 仍为 0 个；修复分支 `fix/p5-utf8-cefdc35` 基于 cefdc35，含这 11 个测试文件。2026-12-30 在 cefdc35 快照与 `fix/p5-utf8-cefdc35` 分支本地执行 `go test ./...` 均 **18/18 PASS**（仓库外日志 `.tools/p5-rerun-cefdc35-output/logs/go_test_cefdc35.log`、`go_test_fix_branch.log`）。最终验收基线仍以组长确认为准。

## 1. origin/main@cefdc35 现有单测（11 个文件，18 个顶层 `Test*` 函数，含子测试 27 个 RUN）

盘点时的远端 `main` 提交：`cefdc35ae2742cb7ac43b8da14a07b798062a965`（2026-12-30 只读获取；该哈希仅用于说明盘点来源）。

| 文件 | 测试函数 | 覆盖点 | 对应 P5 层 |
| --- | --- | --- | --- |
| `backend/agent_test.go` | `TestBuildMainPlanAssignsOneSkillPerSubAgent` | 主 Agent 为每个子 Agent 分配恰好 1 个本地 Skill | 单测 / 契约 |
| | `TestValidateDelegationPlanRejectsWrongSkill` | 委托规划校验拒绝错误 Skill | 契约（delegation） |
| | `TestValidateDelegationPlanRejectsDuplicateSubAgent` | 委托规划校验拒绝重复子 Agent | 契约（delegation） |
| | `TestNormalizeModeDefaultsToLocalSkills` | 未指定模式默认本地 Skill | 单测（模式） |
| | `TestRunPipelineUsesAllFourLocalSkills` | `runPipeline` 使用 4 个本地 Skill | 集成（流水线） |
| `backend/aggregate_test.go` | `TestLLMAggregateKeepsAuthoritativeDecisions` | LLM 聚合不覆盖权威（确定性）判定 | 单测（主 Agent 汇总） |
| `backend/issue_input_test.go` | `TestCreateIssueBoundsUserInput` | 创建 Issue 时限制用户输入长度/边界 | 单测（API 输入边界） |
| `backend/llm_response_limit_test.go` | `TestChatJSONRejectsOversizedResponse` | 拒绝超大 LLM 响应 | 单测（LLM 客户端） |
| `backend/llm_retry_test.go` | `TestChatJSONLatencyIncludesRetry` | 重试耗时计入延迟统计 | 单测（LLM 客户端） |
| `backend/main_summary_test.go` | `TestLLMAggregateGuardsSummary` | 汇总摘要防护（禁止承诺/边界） | 单测（主 Agent 汇总） |
| `backend/module_suggestion_test.go` | `TestLLMModuleSuggestionRequiresIssueKeyword` | 模块建议须与 Issue 关键词相关 | 单测（模块归属） |
| `backend/p2_db_test.go` | `TestSQLitePersistenceAcrossRestart` | SQLite 重启后持久化 | 单测（P2 存储） |
| | `TestSQLiteMemoryFallback` | SQLite 不可用时内存回退 | 单测（P2 存储） |
| | `TestSecurityAlwaysPinnedAndNeverFiltered` | 安全类记录始终置顶且不被筛选隐藏 | 单测（P2 列表规则） |
| | `TestParsePagination` | 分页参数解析 | 单测（P2 API） |
| `backend/reply_followups_test.go` | `TestLLMReplyFiltersUnsafeFollowUps` | 回复追问过滤不安全内容 | 单测（回复草稿） |
| `backend/request_json_test.go` | `TestReadJSONRequiresOneBoundedValue` | 请求体仅接受单个有界 JSON 值 | 单测（API 边界） |
| `backend/trace_agent_count_test.go` | `TestTraceAgentCountExcludesInfrastructureAndSkippedAgents` | 轨迹 Agent 计数排除基础设施与跳过项 | 单测（轨迹） |

**小结**：main 现有单测集中在 委托规划 / 本地 Skill 流水线 / LLM 客户端重试与限长 / 主 Agent 汇总防护 / 输入边界 / SQLite 持久化与分页置顶 / 轨迹计数 等**实现细节与 P2–P4 自测**，**没有**直接针对 P5 四条缺陷对应行为的测试。

## 2. 其他分支测试资产（P2/P3 已合入 cefdc35，P4 未合入）

| 分支 | 文件（测试函数数） | 说明 |
| --- | --- | --- |
| `origin/tty的代码`（P4） | `unicode_snippet_test.go`（2：`TestSnippetUsesRuneContextAndValidUTF8`、`TestLocalPipelineOutputsHaveNoReplacementChars`） | **已覆盖 snippet rune 上下文与本地流水线输出无替换字符**，属 DEF-P5-001 同类修复的配套单测；未合入 main |
| | `p4_contract_data_test.go`（12）、`p4_agents_test.go`（9）、`config_info_test.go`（3）、`main_agent_test.go`（4）、`api_smoke_test.go`（1）、`p4_run_api_test.go`（2）、`p4_brain_deepseek_test.go`（1） | P4 子 Agent 注册/契约/数据表/安全回归（`TestP4SafetyRegressionAllCases`）/红线/API 烟雾；其中 `p4_brain_deepseek_test.go` 涉外部模型 smoke，本环境不执行 |
| `origin/p2-design-web-backend`（P2） | `p2_db_test.go`（4） | 已合入 cefdc35（即 main `p2_db_test.go`） |
| `origin/p3/complete-delegation-contract`（P3） | `agent_test.go`（5） | 已合入 cefdc35（即 main `agent_test.go`） |

> 上述分支资产为他人自测，**不得直接引用其自述通过结果**；P5 复测须在最终基线上自行执行并留存证据（当前未执行）。

## 3. 缺口清单（本工作分支与 main 均缺）

| # | 缺口 | 现状 | 对应缺陷 | 建议断言（仅纸面，未新增文件） |
| --- | --- | --- | --- | --- |
| 1 | **snippet UTF-8 单测** | cefdc35 的 11 个测试文件中无 `snippet()` 相关测试；本工作分支 0 个；`fix/p5-utf8-cefdc35` 仅改 `snippet()` 未新增单测；P4 分支 `unicode_snippet_test.go` 未合入；P5 本地仅仓库外 `snippet_utf8_local_test.go`（4 个测试函数，修复前 FAIL、修复后 4/4 PASS，未入库） | DEF-P5-001 | 中文关键词片段为合法 UTF-8 且无 U+FFFD；窗口为关键词前/后各 24 个 rune；短文本钳制；换行替换为空格；ASCII 输出不变；`securityPrecheck` / `type_triage` / `evidence_check` 共用路径均无乱码 |
| 2 | **安全回归拆分断言** | main 无针对 `runSecurityRegression` 的 `*_test.go`；`/api/security` 仅有运行时自检（`pass` 合并安全命中与人工兜底，`cases[]` 无 `requires_human/fallback`） | DEF-P5-003（及 DEF-P5-002 防误报回归） | 32 条基线逐条 `predicted / signals / pass`；拆分统计 `security_detected / human_required / fallback_human / redline_held / unverified`；`sec-13` 期望由组长拍板后固化；`sec-33..50` 扩展样本无运行时实现前不纳入；红线 5 不得仅凭 `allRedlinesPassed` 或硬编码 `passed:true` |
| 3 | **写回 `confirmed` / `operator` 契约测试** | main 无 `handleApprove` / `applyApproval` 的 `*_test.go`；mock 实测暴露 `confirmed:false`、`operator` 被忽略仍 200 写回，`confirmedBy` 固定 `"maintainer (human)"`，失败/拒绝路径不写审计 | DEF-P5-004 | `confirmed:false` 或缺失时拒绝（状态码待 Q-13 拍板）；`operator` 真实写入成功与拒绝审计；拒绝路径写 `human_approval_rejected`；`close_issue` 等 forbidden 动作 400；白名单 `add_labels / add_comment / assign_owner` 行为；写回前后快照与 `/api/audit` 一致性 |
| 4 | 裸词「安全」误报回归 | 无测试断言含「安全」字样的 bug / feature / question 不应升 `type=security / p0` | DEF-P5-002 | 三条实测误报样例（「筛选状态后安全类被隐藏」「加一个 Webhook 通知…安全类 Issue…」「为什么安全类 Issue 没有公开回复草稿」）在规则收窄后应分别判为 bug / feature / question，且 32 条 baseline 仍全部命中 |
| 5 | 安全 `pass` 前端展示断言 | 无前端组件/单测；`Security.vue` 把 `pass` 显示为「通过 / 漏报」 | DEF-P5-003（展示侧） | 拆分后页面文案/字段与 `cases[]` 一致；`demoMode` 快照不作证据 |
| 6 | E2E / CI 自动化 | 本基线无 Playwright 配置与用例，无 CI workflow（P4 `tty-ci.yml` 未合入） | —（流程缺口） | 6 页面 / 7 路由 E2E、人工确认、禁止关闭/承诺、密钥扫描与日志敏感字段抽查（均未执行） |

## 4. 建议的补测顺序与归属（纸面建议，待授权）

1. **先定基线**（Q-01）：若最终基线合入 P4 分支，`unicode_snippet_test.go` 已覆盖缺口 1，P5 只需复跑取证并核对与 `fix/p5-utf8-snippet` 去重；若维持 main，则由 P5 在组长指定的测试/修复分支补 `snippet` 单测（本地草案已在仓库外 `.tools/p5-utf8-fix/snippet_utf8_local_test.go`）。
2. 缺口 2、3、4 依赖业务代码 / 契约改动（`runSecurityRegression` 拆分字段、`handleApprove` 新字段、`seed.go` 规则收窄），**由 P1 / P2 / P4 对应负责人实现或确认口径后**，P5 再补断言与红灯→绿灯复测；当前只登记建议，不写修复代码、不新增 `*_test.go`。
3. 所有新增测试入库须经组长指定分支与 PR 流程；本分支仅本地提交。

**结论边界**：以上为只读盘点与本地执行的记录，不代表任何测试已通过或验收完成；`go test` 已在 `origin/main@cefdc35` 快照与 `fix/p5-utf8-cefdc35` 分支本地执行并 18/18 PASS（仅本地 mock 范围）；本工作分支 `p5-docs-refactor-local` 不含 `*_test.go`；P4 `unicode_snippet_test.go` 等未合入 cefdc35、未经 P5 复测。
