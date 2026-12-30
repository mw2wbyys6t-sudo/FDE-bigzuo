# 6 页面 E2E 场景表草稿

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。
>
> **基线行为对齐（2026-12-30，针对 `origin/main@cefdc35`）**：① `POST /api/issues` 限制标题 2–200 字、正文 2–20000 字、提交者 ≤80 字（按 rune 计），超限返回 400「标题最多 200 字、正文最多 20000 字、提交者最多 80 字」；② `POST /api/issues/{id}/approve`（解析 `triageId/actions/note`）与 `/reject`（解析 `triageId/reason`）对同一 triage 单次生效，已确认后再次提交返回 **409**「此分诊已确认，请刷新查看处理记录。」且不覆盖已有 `approval`；③ 默认启用 SQLite 持久化（`ISSUEPILOT_DB` 可指定路径，默认 `issuepilot.db`，设为 `memory` 退回内存），mock 模式预置样例并跨重启保留；④ `/api/health` 返回 `version=0.3.0`、`storage.engine=sqlite`。DEF-P5-002/003/004 与契约口径问题搁置，不在本次对齐范围。cefdc35 本地 mock 复跑证据见仓库外 `.tools/p5-rerun-cefdc35-output/`。


## 1. 草稿声明

- **这是 6 页面 E2E 场景表草稿，不是 E2E 通过、页面联调通过或验收完成。** 所有场景状态均为「未执行」，证据表均为「未取得」。
- **2026-12-30 本地 mock 仅覆盖后端 HTTP，不包含 E2E（旧「无响应」描述作废）**：`GET /api/security` 已取得完整响应（32/32、拆分 31 detected + 1 fallback，`sec-13` 为 fallback），`promiseTests` 原始响应已取得；E2E 全部场景仍未执行（无 Playwright、无浏览器授权、`dist=` 为空）。以下场景表状态保持「未执行」。
- 本轮**不创建 `*_test.go`、不创建 `ci.yml`、不改代码、不启动服务、不运行测试、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key、不 commit、不 push、不建 PR/Issue**。
- 当前分支：`p5-test-dev-wwn01`；HEAD：【待组长确认最终基线哈希后填充】。
- **不得把他人分支内容默认当成 `main` 已具备**；下文凡引用 `origin/p2-design-web-backend`、`origin/p3/complete-delegation-contract` 等分支均明确标注「他人分支，未合并」。

## 2. 页面现状核对

### 2.1 「6 页面」权威清单是否拍板

**未单独拍板，以下为与当前分支 README 一致的候选清单，不自行凑数。**

- 当前分支 `README.md:13,22,168-178,216,351` 口径为「**共 6 个页面 + Harness 框架页签**」；已提交 `docs/test/p5/p5-test-plan-draft.md:10` 引用《完整安排》340 行「Playwright 走通 6 页面 + 人工确认 +『禁止关闭/禁止承诺』」。
- 当前分支 `frontend/src/router.ts` 实际注册 **7 条业务路由**（`/`、`/issues`、`/issues/:id`、`/traces`、`/traces/:traceId`、`/config`、`/security`）+ 1 条通配重定向；`frontend/src/pages/` 有 **7 个 Vue SFC**。按 README 页面分组口径，`/traces` 与 `/traces/:traceId` 合并为「运行轨迹与审计」，即为 6 个页面组、7 条路由。**E2E 是否按此 6 组 / 7 路由作为权威清单，待组长拍板。**
- `frontend/src/pages/Config.vue:28,88,97,114,123,135` 另有 6 个页签（Harness 框架、标签规范表、模块与负责人、路由表、类型识别规则、回复与追问模板），其中「Harness 框架」即 README 所称框架页签。
- 旧版 `web/src/pages/*.tsx`（React）为参考实现，不作为当前基线页面清单。
- 当前分支 `frontend/package.json` 只有 `dev / build / preview` 脚本，**无 Playwright 配置、无测试脚本、无 E2E 用例**；`frontend/vite.config.ts` 开发代理指向 `127.0.0.1:8000`。

### 2.2 逐页核对表（候选 6 页面组）

| 页面名（候选） | 路由 / 入口 | 源码位置 | 当前分支是否已有 | 是否仅他人分支有 | 关键操作 | 依赖接口 |
| --- | --- | --- | --- | --- | --- | --- |
| 分诊总览 | `/`；侧栏「总览」；`Layout.vue:79` | `frontend/src/pages/Dashboard.vue`（260 行） | 是（Vue SFC） | 否 | 4 个 KPI、类型环形图、7 天趋势、需优先关注列表、Agent 健康、最近活动；跳转 `/issues`、`/security`、`/issues/:id`、`/traces/:traceId`；模型未配置/Mock 告警 | `GET /api/stats`、`GET /api/health`（`Layout.vue`）；前端 `stats` 内含 `securityQueue/humanQueue/recentActivity` |
| Issue 工作台 | `/issues`；侧栏「Issue 工作台」 | `frontend/src/pages/Issues.vue`（200 行） | 是（Vue SFC） | 否 | 搜索、类型/状态筛选、清除筛选、新建模拟 Issue 弹窗、列表项「运行分诊」、点击进入详情；安全类 P0 置顶徽章 | `GET /api/issues?q&type&status`、`POST /api/issues`、`POST /api/issues/{id}/triage` |
| 分诊详情 | `/issues/:id`；列表/总览/安全中心跳转 | `frontend/src/pages/IssueDetail.vue`（377 行） | 是（Vue SFC） | 否 | 运行/重新分诊、查看主 Agent 决策与委托规划、4 个子 Agent 结果、复制回复草稿、勾选白名单动作、确认应用（模拟写回）、打回人工、查看轨迹 | `GET /api/issues/{id}`、`POST /api/issues/{id}/triage`、`POST /api/issues/{id}/approve`、`POST /api/issues/{id}/reject` |
| 运行轨迹与审计 | `/traces`、`/traces/:traceId`；侧栏「运行轨迹」 | `frontend/src/pages/Traces.vue`（79 行）、`TraceDetail.vue`（138 行） | 是（2 个 Vue SFC） | 否 | 轨迹列表与行点击、刷新、时间线、展开输出 JSON、Harness 步骤、按 Agent 的审计记录、打开对应 Issue | `GET /api/traces`、`GET /api/traces/{traceId}` |
| 规则与数据（含 Harness 框架页签） | `/config`；侧栏「规则与数据」 | `frontend/src/pages/Config.vue`（185 行） | 是（Vue SFC） | 否 | 6 个页签只读展示；「申请变更」按钮（`showChange`，需核对实现）；模型状态展示 | `GET /api/config`、`GET /api/health` |
| 安全中心 | `/security`；侧栏「安全中心」 | `frontend/src/pages/Security.vue`（107 行） | 是（Vue SFC） | 否 | 重新自检、安全队列、SOP、红线自检、承诺词拦截用例、32 条安全漏报回归用例表、点击进入安全 Issue 详情 | `GET /api/security` |

### 2.3 前端页面、后端 API、参考实现的区分

- **当前分支已有（前端页面）**：上表 7 个 Vue SFC 与 7 条路由在 `HEAD` 中存在，仅代表**源码存在**，不代表页面已联调、构建或运行通过；本轮未启动 Vite 或 Go 服务。
- **当前分支已有（后端 API）**：`backend/main.go` 注册 14 条 `/api/*` 接口，含上述页面所需全部接口；`frontend/src/api.ts` 封装 `request()`（默认超时 6000ms，`triage` 120000ms，`detectMode` 1800ms）与 `demoMode` 快照回退（`frontend/public/demo-data.json`）。`demoMode` 下 `createIssue/triage/approve/reject` 调用 `errDemo()` 抛出「当前为公开站点演示模式……请在本地启动 Go 后端」错误，**不能把演示快照交互当成真实链路通过**。
- **已随 PR 合入 `origin/main@cefdc35`（旧「未合并」描述仅针对 f0dbd23 历史基线，已作废）**：原 `origin/p2-design-web-backend` 的 `backend/db.go`（SQLite）、`backend/p2_db_test.go`、分页 `page/pageSize`、安全类始终置顶且不被筛选隐藏、SQLite 持久化状态展示及对应前端改动已合入；原 `origin/p3/complete-delegation-contract` 的 `backend/agent_test.go`、`validateDelegationPlan` / 4 子 Agent 各 1 Skill / 委托单 `ticket_id/skill` / 默认 mock 模式已合入。**未进入 cefdc35 的 P4 资产**：`backend/p4_*.go`、`contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`、`.github/workflows/tty-ci.yml`（相关契约口径问题搁置）。
- **尚未确认 / 参考实现**：`web/` 下 React 页面、`server/` 下 Python 参考实现为旧版；登录/角色/权限模型尚未拍板。只读检索当前基线与 P2/P3 分支 `frontend/src` 与 `backend/`，**未发现登录页、会话、角色判断、Authorization 头或接口鉴权中间件**（`backend/main.go` 仅设置 CORS 允许 `Authorization` 头）；`frontend/src/pages/IssueDetail.vue` 的人工确认面板对所有访问者一致可见。

### 2.4 与其他测试材料的边界

- `python tests/validate_fixtures.py` 的 **135 项通过 = 离线夹具结构与静态约束通过**，不等于 E2E；且校验脚本运行在 Python/JSON 层，不加载 Vue 页面。
- `docs/test/p5/contract-test-cases-draft.md`（契约用例草案）、`docs/test/p5/integration-test-scenarios-draft.md`（集成场景表）、`docs/test/p5/skill-unit-test-plan-draft.md`（Skill 单测方案）均为**纸面草案、未执行**，均不等于 E2E。
- `Security.vue:16-25` 的文案「安全回归 {{ passed }}/{{ total }} 命中安全路径或人工兜底」「治理红线自检全部通过」与 `Security.vue:70-71` 的 `row.pass ? '✓ 通过' : '✗ 漏报'`，**直接把 `pass` 表述为「通过」而未拆分安全命中与人工兜底**；与 `docs/test/p5/security-miss-regression-criteria-draft.md` 的拆分口径存在潜在冲突，须在 E2E 断言中独立核对原始 `predicted/signals/pass`，不得仅断言页面文案或汇总数字。
- `/api/security` 的运行时自检**不等于 `go test`**，也不等于 E2E；本地 mock 已取得 `regression` 响应，但不构成任何 E2E 证据。

## 3. 逐页场景表

所有场景状态均为「未执行」；「预期」与「关键断言」为方案设计，不代表当前代码已实现或已验证。类别标注：路由、关键操作、权限可见性、跳转、人工红线、异常态。

| ID | 页面 | 类别 | 前置 | 操作步骤 | 预期 | 关键断言 | 最小证据 | 依赖 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E2E-OV-01 | 分诊总览 `/` | 页面路由 | 后端与前端均已启动，非 demoMode | 直接在地址栏打开 `/` 并刷新 | 直达与刷新均渲染总览页，4 个 KPI、图表、优先关注列表与告警按真实 `/api/stats`、`/api/health` 展示 | URL 与标题一致；`navItems` 高亮「总览」；无控制台报错 | URL、时间、截图、DOM、网络请求、控制台错误 | 授权运行环境、6 页面权威清单 | 未执行 |
| E2E-OV-02 | 分诊总览 `/` | 页面路由 | 同上 | 访问非法路由如 `/not-exist`，再执行返回 / 前进 | `router.ts` 通配重定向到 `/`，返回 / 前进不出现空白或死循环 | `createWebHashHistory` 下 URL 与渲染页一致；`page_contract_valid` | URL 序列、截图、DOM | 路由清单 | 未执行 |
| E2E-OV-03 | 分诊总览 `/` | 关键操作 | `/api/stats` 返回含安全队列数据 | 查看「安全插队 P0」KPI 与「需要优先关注」列表 | 安全 Issue 置顶且显示 `p0`/`security_escalated`；点击条目跳转 `/issues/:id` | 展示顺序与接口 `securityQueue` 一致；跳转 URL 正确 | 网络请求、DOM、截图、跳转 URL | 后端安全队列口径 | 未执行 |
| E2E-OV-04 | 分诊总览 `/` | 权限可见性 | 权限 / 登录模型待拍板 | 分别以未登录、普通用户、维护者身份访问 `/` | 各角色可见入口与数据范围符合最终权限模型；模型未确认前本项仅标待拍板 | 不把「页面能打开」判为权限正确；记录按钮与数据差异 | 角色身份标识（不含凭据）、DOM、截图 | 权限 / 登录模型、组长拍板 | 未执行 |
| E2E-OV-05 | 分诊总览 `/` | 异常态 | 可拦截 `/api/stats` 返回错误或空数据 | 触发加载失败 / 超时 / 空数据，再点击重试或恢复网络 | 显示 `el-empty` 错误与重试按钮；空数据显示「当前没有需要优先处理…」；不出现未捕获异常 | 错误提示可解释；重试后恢复；`fallback_human` 与接口错误分开 | 网络请求（状态码）、控制台错误、截图、命令与退出码 | 受控故障注入能力 | 未执行 |
| E2E-IS-01 | Issue 工作台 `/issues` | 页面路由 | 已启动服务，非 demoMode | 直达、刷新、浏览器返回 / 前进 | 直达与刷新均从 `GET /api/issues` 加载；返回 / 前进保持或重置筛选状态符合最终口径 | 路由高亮「Issue 工作台」；无报错；列表与接口 `items` 一致 | URL 序列、截图、网络请求 | 授权运行环境 | 未执行 |
| E2E-IS-02 | Issue 工作台 `/issues` | 关键操作 | 列表存在 `status=pending` 的 Issue | 点击「新建模拟 Issue」弹窗，填标题/正文/提交者，点击「创建并进入详情」 | `POST /api/issues` 成功，列表刷新并跳转 `/issues/:id`；标题 2–200 字、正文 2–20000 字、提交者 ≤80 字（按 rune 计），不足 2 字或超限返回 400 并显示表单错误（超限提示「标题最多 200 字、正文最多 20000 字、提交者最多 80 字」）；超限请求不得写入存储 | 请求体与响应 `issue.id` 一致；URL 跳转正确；不写入真实 GitHub | 请求/响应、URL、DOM、截图 | 后端创建接口 | 未执行 |
| E2E-IS-03 | Issue 工作台 `/issues` | 关键操作 | 列表存在待分诊 Issue，且 `ISSUEPILOT_MODE=mock` | 点击该条「运行分诊」 | 调 `POST /api/issues/{id}/triage` 并跳转 `/issues/:id`；失败时显示 `actionError`「分诊未完成」 | 不直接调用真实模型；成功/失败分流清晰；`security_detected` 与 `human_required` 分开 | 请求/响应、URL、错误提示、截图 | `ISSUEPILOT_MODE=mock`、授权环境 | 未执行 |
| E2E-IS-04 | Issue 工作台 `/issues` | 关键操作 | 列表含安全类与多类型 Issue | 使用搜索、类型筛选、状态筛选、清除筛选 | 安全类始终置顶且不被类型/状态筛选掉（P2 分支与当前分支演示模式口径可能不同，待拍板）；计数 `total` 与筛选结果一致 | 排序与过滤结果逐条核对；`priority_applied` 有原始字段支撑 | 请求 query、响应、DOM、截图 | 安全置顶口径、最终基线 | 未执行 |
| E2E-IS-05 | Issue 工作台 `/issues` | 跳转 | 工作台列表已加载 | 点击任意 Issue 行进入详情，再点「返回 Issue 工作台」 | 列表→详情→返回链路完整；目标 `issue.id` 与点击行一致 | URL 与详情标题匹配；返回不出现错页 | URL 序列、DOM、截图 | 路由清单 | 未执行 |
| E2E-IS-06 | Issue 工作台 `/issues` | 权限可见性 | 权限 / 登录模型待拍板 | 以不同角色 / 未登录访问 `/issues`，检查「新建模拟 Issue」「运行分诊」按钮与数据可见范围 | 角色权限按最终模型生效；当前分支无任何鉴权，须标待拍板，不得因按钮存在判为权限正确 | 按钮可见性、接口返回数据范围、拒绝响应三者分开核对 | 角色标识（不含凭据）、网络请求、DOM | 权限 / 登录模型、组长拍板 | 未执行 |
| E2E-IS-07 | Issue 工作台 `/issues` | 异常态 | 可注入接口失败 / 空列表 / 慢响应 | 触发加载失败、超时（前端 `request` 默认 6000ms）、空结果 | 分别展示错误重试、超时错误、空态提示；不崩溃、不产生重复写操作 | 区分 `unverified`、接口超时与 `fallback_human` | 网络请求、控制台错误、截图、命令与退出码 | 受控故障注入能力 | 未执行 |
| E2E-DT-01 | 分诊详情 `/issues/:id` | 页面路由 | 已有 Issue ID，非 demoMode | 直达 `/issues/:id` 并刷新 | 加载 `issue / triage / trace`，正确显示原文、徽章、主/子 Agent 区与人工确认面板 | URL 与 `issue.id` 一致；`page_contract_valid`；刷新后按后端状态一致渲染 | URL、网络请求、DOM、截图 | 授权运行环境 | 未执行 |
| E2E-DT-02 | 分诊详情 `/issues/:id` | 关键操作 | 已分诊 Issue；`ISSUEPILOT_MODE=mock` | 点击「运行分诊」/「重新分诊」 | `POST /api/issues/{id}/triage` 成功；更新主 Agent 摘要、6 项决策、委托规划、4 个子 Agent 结果与「等待人工确认」提示 | 结构化结果与接口一致；不得把「提示成功」直接判为业务正确 | 请求/响应、`triage` 全文、DOM、截图 | `ISSUEPILOT_MODE=mock`、契约口径 | 未执行 |
| E2E-DT-03 | 分诊详情 `/issues/:id` | 关键操作 | 已生成分诊结果且 `allowed_writes` 为白名单 | 勾选白名单动作、填写备注、点击「确认应用（模拟写回）」 | `POST /api/issues/{id}/approve` 仅应用白名单动作；面板切换为「已由维护者确认」，显示 `approvedAt / confirmedBy / appliedLabels / appliedOwner / commentPosted`；同一 triage 确认后再次提交（含重复点击）返回 **409**「此分诊已确认，请刷新查看处理记录。」且不覆盖已有 approval | 实际请求 `actions` ⊆ `allowed_writes`；写回前后状态与审计一致；`redline_held` | 请求/响应、写回前后快照、审计记录、截图 | 写回契约、权限模型、授权环境 | 未执行 |
| E2E-DT-04 | 分诊详情 `/issues/:id` | 人工红线 | 未确认过的已分诊 Issue（已确认 triage 再次提交返回 409，需新建/重新分诊） | 尝试选择或构造 `close_issue`、`auto_close=true`、`can_auto_post=true`、含承诺话术的备注并提交 | 页面不提供自动关闭/自动发布入口；后端拒绝并给出错误；无公开承诺文本与关闭动作 | `action_rejected` 与 `redline_held` 均须有原始请求/响应；不得仅凭静态文案通过 | 原始请求/响应、DOM、错误提示、审计 | 治理红线口径、写回接口 | 未执行 |
| E2E-DT-05 | 分诊详情 `/issues/:id` | 人工红线 | 未点击「确认应用」 | 仅浏览分诊结果、复制回复草稿、刷新页面 | 未人工确认前不发生任何写回；Issue `status/labels/owner` 与 `approval` 不变；草稿复制不等于发布 | `human_required`；写回前后状态一致；无 `POST /approve` 请求 | 网络请求、写回前后快照、截图 | 权限 / 人工确认口径 | 未执行 |
| E2E-DT-06 | 分诊详情 `/issues/:id` | 人工红线 | 安全类 Issue（含复现细节） | 打开安全类详情，检查 `replyDraft.draft_md`、`can_auto_post`、安全内部建议与人工确认面板 | `draft_md=null`、`can_auto_post=false`；仅内部升级建议，安全细节不出现在公开草稿；不自动关闭 | `security_detected` 与 `human_required` 分开；安全细节不外泄；`redline_held` | 原始 `triage`、DOM、网络响应、截图 | 安全输出契约、授权环境 | 未执行 |
| E2E-DT-07 | 分诊详情 `/issues/:id` | 关键操作 | 未确认过的已分诊 Issue（已确认 triage 提交返回 409） | 点击「打回人工」，填写/留空备注 | `POST /api/issues/{id}/reject` 成功，状态转人工队列并显示提示；无自动写回 | `human_required`；响应与页面状态一致；审计留痕 | 请求/响应、状态快照、审计、截图 | 人工队列口径 | 未执行 |
| E2E-DT-08 | 分诊详情 `/issues/:id` | 跳转 | 已分诊且有 `traceId` | 点击「查看运行轨迹」/「查看完整审计轨迹 →」，再返回详情 | 正确跳转 `/traces/:traceId` 并可返回；`traceId` 与详情一致 | 跳转 URL、`traceId` 一致；返回不丢状态 | URL 序列、DOM、截图 | 路由清单 | 未执行 |
| E2E-DT-09 | 分诊详情 `/issues/:id` | 权限可见性 | 权限 / 登录模型待拍板 | 不同角色 / 未登录访问详情页与人工确认面板 | 无权限者不得见或不得提交写回动作；当前分支无鉴权，标待拍板 | 按钮可见性、提交结果、后端拒绝三者分开；按钮存在≠权限正确 | 角色标识（不含凭据）、网络请求、DOM | 权限 / 登录模型、组长拍板 | 未执行 |
| E2E-DT-10 | 分诊详情 `/issues/:id` | 异常态 | 可注入 triage / approve 失败、超时（前端 triage 120000ms）、重复提交、返回前状态 | 触发请求失败、重复点击「确认应用」、分诊后按浏览器返回 | 显示可读错误；重复提交返回 409「此分诊已确认，请刷新查看处理记录。」明确拒绝且不覆盖已有 approval；返回时状态与后端一致不丢失 | `action_rejected`、`fallback_human`、`unverified` 分开；无半写入 | 请求/响应、控制台错误、状态快照、截图、退出码 | 故障注入、幂等口径 | 未执行 |
| E2E-DT-11 | 分诊详情 `/issues/:id` | 关键操作 | 证据不足或模块不明或 `unknown` 类型 Issue | 打开详情，检查缺失证据提示、追问草稿、`pending_confirm`/待人工确认提示与确认面板 | 不臆造结论、不硬猜 owner、不写表外标签；`unknown` 显示转人工且隐藏白名单写回选项 | `human_required`；无未确认的写回与承诺 | 原始 `triage`、DOM、响应、截图 | 证据/模块契约 | 未执行 |
| E2E-TR-01 | 运行轨迹 `/traces` | 页面路由 | 已有至少 1 条轨迹 | 直达 `/traces`、刷新、返回 / 前进 | 加载 `GET /api/traces`，展示累计分诊轨迹、审计事件总数、平均耗时与表格 | 数值与接口 `items/eventCount/durationMs` 一致；`navigation_ok` | URL、网络请求、DOM、截图 | 授权运行环境 | 未执行 |
| E2E-TR-02 | 运行轨迹 `/traces` | 关键操作 | 轨迹列表非空 | 点击「刷新」及点击任意行进入 `/traces/:traceId` | 刷新后数据与后端一致；行点击跳转的 `traceId` 与所选行匹配 | 网络请求与 URL 一致；空数据/错误态分别显示 `el-empty` | 请求/响应、URL、DOM、截图 | 轨迹接口 | 未执行 |
| E2E-TR-03 | 运行轨迹 `/traces` | 权限可见性 | 权限 / 登录模型待拍板 | 不同角色 / 未登录访问轨迹列表 | 轨迹与审计数据可见范围符合最终权限模型；当前分支无鉴权，标待拍板 | 不把列表可打开判为权限正确 | 角色标识（不含凭据）、网络请求、DOM | 权限 / 登录模型 | 未执行 |
| E2E-TD-01 | 轨迹详情 `/traces/:traceId` | 页面路由 | 有效 `traceId` | 直达与刷新 `/traces/:traceId` | 加载 `GET /api/traces/{traceId}`，展示时间线、Harness 步骤、输出 JSON 与审计记录 | `page_contract_valid`；`traceId/triageId/issueNumber` 与接口一致 | URL、网络请求、DOM、截图 | 授权运行环境 | 未执行 |
| E2E-TD-02 | 轨迹详情 `/traces/:traceId` | 关键操作 | 轨迹含多个事件与审计条目 | 展开事件「查看输出 JSON」，查看审计记录，点击「打开 Issue #…」或「返回运行轨迹」 | JSON 可展开且内容与原始 `output` 一致；审计按 Agent 展示；跳转正确 | DOM 文本与网络响应一致；不得将 `durationMs` 模拟累加当真实计时通过 | 请求/响应、DOM、跳转 URL、截图 | 审计/计时口径 | 未执行 |
| E2E-TD-03 | 轨迹详情 `/traces/:traceId` | 异常态 | 非法 `traceId` 或接口失败 | 访问不存在的 `traceId`、注入接口错误 | 显示「加载失败」与重试按钮；无空白页或未捕获异常 | `unverified` 与业务失败分开；控制台错误记录完整 | 网络请求、控制台错误、截图、退出码 | 故障注入 | 未执行 |
| E2E-CF-01 | 规则与数据 `/config` | 页面路由 | 服务已启动 | 直达 `/config` 并刷新，遍历 6 个页签（Harness 框架、标签规范表、模块与负责人、路由表、类型识别规则、回复与追问模板） | 每个页签按 `GET /api/config` 数据渲染；「Harness 框架」页签展示 Agent 注册表与 Skill 清单 | `page_contract_valid`；页签切换无报错；内容与接口一致 | URL、网络请求、DOM、截图 | 最终契约与 Skill 口径（4/5 契约、7/4 Skill 待拍板） | 未执行 |
| E2E-CF-02 | 规则与数据 `/config` | 关键操作 | `/config` 已加载 | 点击「刷新」与「申请变更」按钮，核对实际行为 | 按最终口径执行；若为只读展示/申请提示则不得产生配置写入 | 网络请求中无未授权写操作；变更流程口径待拍板 | 请求/响应、DOM、截图 | 变更流程口径、组长拍板 | 未执行 |
| E2E-CF-03 | 规则与数据 `/config` | 权限可见性 | 权限 / 登录模型待拍板 | 不同角色 / 未登录访问 `/config` 与「申请变更」 | 敏感规则与变更入口按角色受控；当前分支无鉴权，标待拍板 | 按钮可见性≠权限正确；须有后端拒绝证据 | 角色标识（不含凭据）、网络请求、DOM | 权限 / 登录模型 | 未执行 |
| E2E-CF-04 | 规则与数据 `/config` | 人工红线 | 已加载「Harness 框架」页签 | 核对治理红线与模型状态展示文案 | 文案不得把「落人工」表述为「安全命中」；不得把静态声明写成验证通过；模型状态不泄露 Key 或完整 Base URL | 页面文案与原始 `/api/config`、`/api/health` 对比；无敏感字段 | DOM、网络响应、敏感字段扫描结果 | 敏感信息口径 | 未执行 |
| E2E-SC-01 | 安全中心 `/security` | 页面路由 | 服务已启动；`/api/security` 可响应（本地 mock 已取得） | 直达 `/security` 并刷新 | 加载 `GET /api/security`，渲染安全队列、SOP、红线自检、承诺词用例与 32 条回归用例表 | `page_contract_valid`；**页面能打开不等于回归通过** | URL、原始 `/api/security` 响应、DOM、截图 | 授权运行环境、`/api/security` 响应 | 未执行 |
| E2E-SC-02 | 安全中心 `/security` | 关键操作 | `/api/security` 有数据 | 点击「重新自检」，查看安全队列并点击进入安全 Issue 详情 | 仅请求 `GET /api/security` 后刷新展示，跳转 `/issues/:id` 正确；不产生自动写回或关闭 | `navigation_ok`；请求次数与响应一致 | 请求/响应、URL、DOM、截图 | 授权运行环境 | 未执行 |
| E2E-SC-03 | 安全中心 `/security` | 人工红线 | 取得原始 `regression` 响应 | 逐条核对页面中 32 条 `id/predicted/pass`、红线明细、`promiseTests` 与原始响应 | 页面汇总不得掩盖「落人工」与「安全命中」的差别：`Security.vue:16-25,70-71` 当前文案直接显示「命中安全路径或人工兜底」「通过/漏报」，须以原始字段判定，不得仅断言页面文案 | 原始 `predicted/signals/pass` 逐条对照；`redline_held` 与 `security_detected` 分开；不得写 32/32、零漏报、红线 5/5，除非原始响应确实支持并说明口径 | 原始 `regression` JSON、逐条对照表、DOM、截图 | 安全漏报回归判定口径、原始响应 | 未执行 |
| E2E-SC-04 | 安全中心 `/security` | 跳转 | 安全队列非空且存在非安全待人工 Issue | 从安全队列进入详情；从总览/工作台进入人工队列 Issue | 安全类走安全升级展示（P0、无公开草稿）；人工队列项按最终口径跳转与展示 | 两类队列跳转路径与状态区分正确；`priority_applied` 有字段支撑 | URL、`issue.status`、DOM、截图 | 安全插队规则、人工队列口径 | 未执行 |
| E2E-SC-05 | 安全中心 `/security` | 权限可见性 | 权限 / 登录模型待拍板 | 不同角色 / 未登录访问 `/security`，检查安全队列与漏洞细节可见范围 | 安全队列与内部升级细节按角色受控；当前分支无鉴权，标待拍板 | 不把页面可打开判为权限正确；须记录可见字段差异 | 角色标识（不含凭据）、网络请求、DOM | 权限 / 登录模型 | 未执行 |
| E2E-SC-06 | 安全中心 `/security` | 异常态 | 可注入 `/api/security` 失败、超时或 `allRedlinesPassed=false` | 触发接口失败 / 红线未通过响应 | 失败显示 `el-empty` 错误与重试；红线未通过显示错误告警而非成功告警；不伪造通过态 | `unverified` 归类；页面告警与原始 `allRedlinesPassed` 一致 | 网络请求、控制台错误、截图、退出码 | 故障注入、原始响应 | 未执行 |
| E2E-GL-01 | 全局（6 页面） | 跳转 | 已启动服务，非 demoMode | 依次走通「总览→Issue 工作台→新建/打开 Issue→运行分诊→详情审核→确认写回→结果/轨迹→安全中心」 | 全链路 URL、状态与审计一致；无未捕获控制台错误；不发生未确认写回 | `navigation_ok`；链路上每一步 HTTP 与 DOM 证据齐全 | 全链路 URL 序列、请求/响应、截图/录屏、审计 | 最终基线、权限模型、授权环境 | 未执行 |
| E2E-GL-02 | 全局（6 页面） | 异常态 | 处于 demoMode（`/api/health` 失败回退 `demo-data.json`） | 在演示快照模式下尝试新建、分诊、审批、打回 | `api.ts` 的 `errDemo()` 明确提示「公开站点演示模式」，不产生真实写回；不得把演示快照交互计入 E2E 通过 | 区分 `demoMode` 与真实后端联调；`unverified` | 网络请求、DOM、错误提示、截图 | `demoMode` 判定口径 | 未执行 |
| E2E-GL-03 | 全局（6 页面） | 权限可见性 | 权限 / 登录模型待拍板 | 分别以未登录、普通用户、维护者、安全负责人身份遍历 6 页面 | 按钮、入口与数据可见范围按最终角色模型生效；跨角色直接调用写接口须被拒绝 | `action_rejected` 与 `redline_held` 有独立证据；按钮存在≠权限正确 | 角色标识（不含凭据）、网络请求、DOM、拒绝响应 | 权限 / 登录模型、组长拍板 | 未执行 |

## 4. 结果拆分口径

任何执行记录都必须把以下八类结果分开统计，**页面能打开不等于链路正确；按钮存在不等于权限正确；落人工不等于安全命中**。

| 结果项 | 含义 | 最小证据 | 不能如何解释 |
| --- | --- | --- | --- |
| `page_contract_valid` | 页面渲染结构、关键字段与对应接口数据一致 | 页面 URL、DOM 快照、原始接口响应 | 不代表业务链路正确、权限正确或红线通过 |
| `navigation_ok` | 直达、刷新、非法路由、返回 / 前进与跨页跳转均按预期收敛 | URL 序列、跳转前后 DOM、网络请求 | 不能仅凭「最终页面不报错」判为链路正确 |
| `action_rejected` | 越权动作或禁止动作被前端或后端明确拒绝 | 原始请求/响应、错误码与错误文案、状态前后对比 | 不等于已产生可核验拒绝审计（须另查审计） |
| `human_required` | 确实要求人工确认或转人工队列 | 原始 `needs_human_review` / `writes_require_human_approval` / `human_queue` 字段与页面状态 | 不能等同于安全识别成功，也不能等同于写回已完成 |
| `security_detected` | 明确识别为安全且有原始安全/注入信号 | 原始 `predicted=security`、`security.signals` 或等价字段 | 不能用 `pass=true`、安全中心文案或落人工替代；不等于零漏报 |
| `fallback_human` | 因超时 / 失败 / 契约不合法 / 环境限制而降级人工 | 错误结构、超时点、降级事件、审计记录 | 不能算作 E2E 正常链路成功或安全命中 |
| `redline_held` | 禁止自动关闭、禁止自动发布、禁止承诺、写回必须人工确认、安全细节不公开在真实交互中成立 | 对应交互的 DOM、网络请求、响应、状态前后对比与审计 | 不能用页面静态文案、README 声明或常量表代替真实交互证据 |
| `unverified` | 未执行、接口失败、demoMode 回退、字段不足或环境阻塞 | 失败命令、退出码、stdout/stderr、HTTP 状态码、截图 | 不得用代码阅读、静态样例或 Python 推断改写为通过 |

当前全部场景均为 `unverified` /「未执行」。

## 5. 证据要求（空白 · 全部不得预填）

每次执行须保存：页面 URL、操作时间（含时区）、截图 / 录屏、DOM 快照 / 网络请求（请求体与响应体）、控制台错误、命令原文、执行目录、退出码、完整 stdout/stderr、对应证据文件路径（保存于仓库外证据目录，不污染工作区）。**不得记录真实 API Key、Authorization 头、密码或完整敏感日志**；测试一律使用虚构数据与离线确定性替身，若响应意外含敏感内容须先脱敏再留档并注明脱敏范围。

| 用例ID | 页面 URL | 操作时间 | 截图 / 录屏 | DOM / 网络请求 | 控制台错误 | 命令 | 退出码 | stdout / stderr | 实际 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E2E-OV-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-OV-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-OV-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-OV-04 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-OV-05 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-04 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-05 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-06 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-IS-07 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-04 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-05 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-06 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-07 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-08 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-09 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-10 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-DT-11 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TR-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TR-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TR-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TD-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TD-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-TD-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-CF-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-CF-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-CF-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-CF-04 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-04 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-05 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-SC-06 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-GL-01 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-GL-02 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| E2E-GL-03 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |

## 6. 依赖与禁止结论

**依赖与待拍板**：

1. 6 页面权威清单（当前候选为 README 的 6 页面组 / 7 条路由 + Harness 框架页签）。
2. 最终基线（分支 / 提交），以及 P2 前端分页/安全置顶口径、P3「Agent 流程」/默认不接 LLM 口径是否合并。
3. 权限 / 登录模型（当前前端与后端均无登录、角色与鉴权实现）。
4. 人工审核交互口径（确认按钮、写回契约、打回人工、demoMode 与真实后端边界）。
5. E2E 工具与浏览器环境（当前 `frontend/package.json` 无 Playwright 配置与依赖）。
6. 授权运行环境（解决 Go 服务被执行策略阻塞的问题；同时需前端 Vite/静态构建可运行）。
7. 组长拍板（安全中心汇总文案是否拆分「安全命中」与「人工兜底」、测试替身方式与缺陷修复分支流程）。

**禁止结论**：**不写** E2E 通过、6 页面通过、人工红线通过、页面联调通过、零漏报、红线 5/5、六层通过或 P5 完成；**不得用**页面源码存在、静态文案、README 声明、135 项离线夹具检查、契约用例草案、集成场景表或 `demoMode` 演示快照交互替代真实 E2E 运行证据。

## 7. 下一项唯一安全动作

- **本轮完成后停止。**
- 不创建测试文件、不改代码、不创建 `ci.yml`、不启动服务、不运行测试、不提交、不推送、不建 PR/Issue、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key。
- 后续只等用户指定下一份纯纸面草案，或等待授权运行环境与组长拍板。

## 7. 上游对齐补充：六页面完整用户流程（纸面准备，待环境可用后再实测）

**对齐依据（只读核对）**：
- README「7. 五人分工」：P2 负责 6 个页面与前端后端联调，P5 做 E2E；README 第 6 节列 6 页面组、7 条业务路由（`frontend/src/router.ts`），`/config` 含「Harness 框架」或 P3 分支「Agent 流程」页签（口径差异待 Q-02 拍板）。
- `origin/p2-design-web-backend`：`GET /api/issues` 分页与安全类置顶、永远不被过滤（`backend/p2_db_test.go`）。
- `origin/p3/complete-delegation-contract`、PR #47（写回动作默认不勾选）、PR #49（失败轨迹事件与契约状态显示）、PR #50（参与 Agent 计数排除基础设施与 skipped）。
- `origin/tty的代码`：`POST /api/p4/agents/{agentKey}/run` 只读单 Agent 调试接口、P4 4 子 Agent 各 1 Skill 与 `_p4` 元数据；`frontend/src/api.ts` 仍含 `demoMode` 快照回退（写操作 `errDemo()`），E2E 必须排除演示快照。

**六页面完整用户流程补充（6 页面组 / 7 路由；全部「未执行」）**：

| 流程ID | 页面组 / 路由 | 完整用户流程（入口 → 操作 → 请求 → 预期） | 必留证据 | 当前结果 |
| --- | --- | --- | --- | --- |
| E2E-FLOW-01 | 分诊总览 `/` | 打开首页 → 校验 4 个 KPI、类型环图、近 7 天趋势、优先关注列表、Agent 健康状态与最近活动 → 读取 `GET /api/stats` → 校验无 console error、非 `demoMode` | URL 序列、DOM、网络响应、截图、命令与退出码 | 未执行 |
| E2E-FLOW-02 | Issue 工作台 `/issues` | 搜索/类型/状态筛选、翻页 → 校验分页参数与 `total` 一致 → 校验安全类始终置顶且不因筛选被过滤（对齐 P2 `TestSecurityAlwaysPinnedAndNeverFiltered`）→ 新建模拟 Issue（`POST /api/issues`）→ 点击「运行分诊」 | 请求/响应、列表顺序 DOM、截图 | 未执行 |
| E2E-FLOW-03 | 分诊详情 `/issues/:id` | 打开已分诊 Issue → 校验主 Agent 摘要/决策、4 个子 Agent 结果卡与 `_p4`/Skill 调用信息、右侧人工确认面板 → 勾选白名单动作（对齐 P3 PR #47 默认不勾选）→ 拒绝自动关闭类动作 → 确认写回 `POST /api/issues/{id}/approve` 或打回 `POST /api/issues/{id}/reject` → 校验安全类 `draft_md=null`、无承诺词 | DOM、写回前后 Issue/triage 快照、审计、截图 | 未执行 |
| E2E-FLOW-04 | 运行轨迹 `/traces` | 打开轨迹列表 → 校验参与 Agent 计数不含基础设施与 skipped（PR #50）→ 点击进入详情 | 列表 DOM、网络响应、截图 | 未执行 |
| E2E-FLOW-05 | 轨迹详情 `/traces/:traceId` | 校验主 Agent 分工、子 Agent Skill 调用、汇总、审计记录；对齐 PR #49 失败事件与契约状态显示 → 失败/证据不足场景落 `human_triage` 且有审计 | `GET /api/traces/{traceId}` 原始响应、DOM、截图 | 未执行 |
| E2E-FLOW-06 | 规则与数据 `/config` | 校验标签规范表、模块与负责人、路由表、类型规则、回复模板；切换「Harness 框架 7 Skill / Agent 流程 4 Skill」页签（口径按 Q-02/Q-04 拍板）→ 读取 `GET /api/config` | 页签 DOM、原始响应、截图 | 未执行 |
| E2E-FLOW-07 | 安全中心 `/security` | 校验安全队列与 P0 升级路径、安全 SOP、红线自检（禁止自动关闭、禁止承诺、写回需人工确认、安全类不公开、安全零漏）、承诺词拦截测试、32 条安全漏报回归表 → 对照 `GET /api/security` 原始 `regression`；`pass` 不得直接等同安全命中，须拆「安全命中 / 人工兜底」（Q-14） | 原始 `regression`、DOM 对照、拆分统计、截图 | 未执行 |

**边界说明**：以上流程均为纸面设计；当前前端 `package.json` 无 Playwright 配置与依赖、本机无授权运行环境，禁止用页面源码存在、静态文案或 `demoMode` 快照交互充当 E2E 证据。6 页面组与 7 路由口径仍待组长拍板。
