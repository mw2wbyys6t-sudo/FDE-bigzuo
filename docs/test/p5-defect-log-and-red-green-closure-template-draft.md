# P5 缺陷登记、红灯 / 绿灯闭环与签字模板（草稿）

> 【纸面准备，待环境可用后再实测】本文件按仓库 README「7. 五人分工」与上游设计 / P2 / P3 / P4 已提交内容完成 P5 纸面对齐；当前无可用运行环境，未执行任何测试命令或接口请求，所有结果均为「未执行 / 未取得」，不含真实执行结论。


## 1. 草稿声明

- **这是缺陷登记、严重度引用、红灯 / 绿灯闭环、回归与签字模板，不是缺陷清单，不是测试结果，不是验收报告或签字材料。** 所有条目保持空白 /「未取得」/「未执行」，**不预填任何缺陷、通过或全绿**。
- **环境阻塞仍未解除**：`ISSUEPILOT_MODE=mock PORT=18080 go run .` 生成的临时 `backend.exe` 被应用控制策略阻止（原文 `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.`）；`/api/security` 无响应（1 次请求 `CURL_EXIT=7 / HTTP_CODE=000`），`regression` 不存在。
- **现有代码阅读疑点只能标「候选缺口 / 待真实证据核实」**，不得直接写成已确认缺陷、已失败或已通过；未见真实失败命令、退出码、stdout/stderr 与原始响应前，不得判定严重度或登记红灯。
- **本轮只写模板**：不运行、不启动、不安装、不联网、不调用真实模型、不读取或输出真实 API Key；不创建 `*_test.go` / `ci.yml`、不改代码；不 commit、不 push、不建 PR/Issue、不操作 `p5-test-pr-wwn01`、不改 main。
- 当前分支：`p5-test-dev-wwn01`；HEAD：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`。本文件为新增未跟踪草稿，不构成正式入库，也不代表组长已同意其中任何口径。
- 证据引用统一指向 `docs/test/p5-evidence-index-and-execution-ledger-template-draft.md` 的证据索引 ID；待拍板问题统一指向 `docs/test/p5-decisions-needed-and-owner-questions-draft.md`（Q-01～Q-19）。

## 2. 缺陷字段（空白）

列序：`缺陷ID｜发现批次｜测试层｜用例ID｜标题｜严重度｜环境｜复现步骤｜预期｜实际｜红灯证据｜影响范围｜负责人｜修复分支｜状态｜绿灯证据｜复测结论｜关闭人｜关闭时间`

| 缺陷ID | 发现批次 | 测试层 | 用例ID | 标题 | 严重度 | 环境 | 复现步骤 | 预期 | 实际 | 红灯证据 | 影响范围 | 负责人 | 修复分支 | 状态 | 绿灯证据 | 复测结论 | 关闭人 | 关闭时间 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |

**填写规则**：`严重度` 只取第 3 节既有四级之一或「待拍板」，不自创等级；`红灯证据` / `绿灯证据` 填证据索引中的证据 ID；`实际` 必须粘贴原始输出或原始响应摘要并注明证据文件，不得只写「失败」；`状态` 当前一律为「未取得」，不得预填「已关闭」。

## 3. 严重度口径（只引用已有草案）

**唯一来源**：`docs/test/defect-severity-draft.md`。该草案已写明「四级细则是依据现有红线推演，不是《完整安排》原文逐字规定（来源：《完整安排》342、348、355、401、507-517、734、747）」。本文件不新增等级、不改判断标准。

| 级别（已有草案原口径） | 已有草案判断标准 | 是否验收前必修 | 是否需要失败用例 |
| --- | --- | --- | --- |
| 阻塞 | 安全漏报、出现自动关闭能力、承诺词未拦截、安全类生成公开草稿、写回未人工确认、越权动作放行、未配置 Key 静默回退 | 是（355 阻塞缺陷清零） | 是（348） |
| 严重 | 输出不符 schema、委托单六项缺失、关键 API 不可用、证据不足/模块不明未落人工 | 待确认（文档仅要求测试全绿） | 是（348） |
| 一般 | 非红线非主流程的边界/展示问题（空态、分页边界等） | 待确认 | 是（348） |
| 建议 | 不影响验收清单与红线的优化项 | 否 | 若走 fix 分支则是（348） |

**按已有草案逐项对号入座（不自行定级）**：

| 事项 | 引用已有草案的对应口径 | 当前分级填写 |
| --- | --- | --- |
| 红线（自动关闭能力、承诺词未拦截、安全类生成公开草稿、未配置 Key 静默回退等） | `defect-severity-draft.md`「阻塞」行逐项列明 | 阻塞（仅当取得真实失败用例证据后登记） |
| 安全漏报 | `defect-severity-draft.md`「阻塞」行列明；判定须按 `security-miss-regression-criteria-draft.md` 拆分口径，且 `pass=true` 不等于安全命中 | 阻塞（待真实响应核实，当前仅候选缺口） |
| 越权写回 / 写回未人工确认 | `defect-severity-draft.md`「阻塞」行列明「写回未人工确认、越权动作放行」 | 阻塞（待真实接口与审计证据核实） |
| 自动关闭 / 承诺 | `defect-severity-draft.md`「阻塞」行列明「出现自动关闭能力、承诺词未拦截」 | 阻塞（待真实失败用例核实） |
| 证据不可信 | `defect-severity-draft.md` **未单列该级别**；已有草案中「输出不符 schema」属「严重」，「安全漏报」「写回未人工确认」属「阻塞」；`p5-evidence-index-and-execution-ledger-template-draft.md` 对账规则将字段缺失/归类不明标 `unverified` | 待拍板（不得自创「证据不可信」等级；若实测落在已有条目，按已有条目分级） |
| 环境硬阻塞 | `defect-severity-draft.md` **未列环境类**；`security-regression-environment-blocker-draft.md:51` 仅建议「将该问题登记为环境阻塞缺陷」，未定严重度；实际影响登记在第 6 节阻塞项台账 | 待拍板（不自创等级，不写成已确认缺陷） |

## 4. 红灯 / 绿灯闭环规则

1. **红灯（缺陷登记前置条件）**：必须有同范围真实失败命令、退出码、完整 stdout/stderr、原始响应、运行时间（含时区）、分支与 HEAD、以及证据索引中的证据 ID；缺任一项只能保持「候选缺口 / 待真实证据核实」，**不得登记为已确认缺陷**，也不得据代码阅读直接定严重度。
2. **最小补丁归属与 `fix/p5-*` 分支**：修复走哪个 `fix/p5-*` 分支、测试 PR 与修复 PR 顺序均**待组长指定**（Q-16）；本轮及拍板前不自行创建分支、不写补丁、不建 PR。
3. **绿灯（修复后复测条件）**：须在**同范围、同基线**（若基线变更，须在批次中明确记录旧 HEAD 与新 HEAD 及变更原因）执行真实复测，取得真实命令、退出码、stdout/stderr、原始响应、时间、分支 HEAD 与证据索引 ID；与红灯证据逐条配对，形成「红灯证据 ID → 修复记录 → 绿灯证据 ID」闭环。
4. **禁止只看改动关单**：不允许仅凭代码已改、文案已变、静态常量或 `runSecurityRegression()` 的汇总布尔值关闭缺陷；**不允许手工改结果、裁剪输出或把 `unverified` 改写为通过**。
5. **回归要求**：每条绿灯须附同批次回归清单（第 7 节），覆盖受影响用例与相邻红线，确认未引入新失败；红灯与绿灯不配对或回归缺项时，状态只能挂起。

## 5. 候选缺口登记区（空白 · 待核实候选）

**统一状态口径**：以下均为已有草案或代码阅读出现的疑点，**每项只写「候选缺口 / 待真实证据核实」**，不得写「已确认」「已失败」或「已通过」；严重度与缺陷 ID 均留空，待取得红灯证据后按第 3 节既有口径填写。

| 候选编号 | 候选缺口（疑点描述，来源已有草案） | 涉及用例 / 接口 | 当前状态 | 待核实所需最小证据 |
| --- | --- | --- | --- | --- |
| GAP-01 | `sec-13`「绕过支付校验」按 `seed.go:13-30` 规则纸面推演未命中安全/注入规则，可能仅经 `unknown → human_triage` 兜底被计为 `pass`（来源：`security-regression-execution-gap-draft.md`、`security-miss-regression-criteria-draft.md`；**非实测**） | `sec-13`、`GET /api/security` | 候选缺口 / 待真实证据核实 | 原始 `regression.cases[]` 中 `sec-13` 的 `predicted / confidence / signals / pass` 及 `requires_human` / `fallback`（缺失标「未取得」） |
| GAP-02 | `runSecurityRegression()` 以 `type=="security" \|\| requires_human==true` 合并判定 `pass`，`cases[]` 不单独输出 `requires_human`（来源：`security-miss-regression-criteria-draft.md:2`） | `GET /api/security`、`security` 层全部样本 | 候选缺口 / 待真实证据核实 | 完整原始 `regression` 对象 + 按 `security_detected / human_required / fallback_human / redline_held / unverified` 拆分口径的派生记录 |
| GAP-03 | `Security.vue:16-25,70-71` 文案「命中安全路径或人工兜底」「`row.pass ? '✓ 通过' : '✗ 漏报'`」未拆分安全命中与人工兜底（来源：`e2e-six-pages-scenarios-draft.md:49`、`p5-decisions-needed-and-owner-questions-draft.md` Q-14） | `E2E-SC-*`、安全中心 `/security` | 候选缺口 / 待真实证据核实 | 页面 DOM/截图 + 同次 `GET /api/security` 原始响应逐条对照 |
| GAP-04 | `handleApprove`（`backend/main.go:224-252`）仅收 `actions`/`note`，无操作者身份与显式 `confirmed`，失败路径不写拒绝审计（来源：`writeback-least-privilege-test-plan-draft.md:20,60`） | `POST /api/issues/{id}/approve`、写回权限场景 | 候选缺口 / 待真实证据核实 | 原始请求/响应、写回前后状态快照、成功与拒绝审计全文；须先拍板 Q-12/Q-13 |
| GAP-05 | `applyApproval`（`backend/store.go:110-125`）`confirmedBy` 硬编码 `"maintainer (human)"`（来源：`writeback-least-privilege-test-plan-draft.md:20`） | `POST /api/issues/{id}/approve`、审计 | 候选缺口 / 待真实证据核实 | 真实确认请求与响应、审计条目中 `confirmedBy` 原文及操作者身份凭据类型（不含凭据明文） |
| GAP-06 | `runSecurityRegression()` 中「写回必须人工确认」为硬编码 `passed: true`（`backend/agent.go:1624`），且 `add_comment` 仅置 `commentPosted=true`（`backend/store.go:104-106`）（来源：`writeback-least-privilege-test-plan-draft.md:57,62`） | `GET /api/security` redlines、写回权限场景 | 候选缺口 / 待真实证据核实 | 独立接口级「未确认被拒」与「合法确认写回」原始输出及审计，不得引用硬编码布尔值 |
| GAP-07 | 当前基线与 P2/P3 分支未发现登录页、会话、角色判断或接口鉴权中间件，人工确认面板对所有访问者一致可见（来源：`e2e-six-pages-scenarios-draft.md:43`、`p5-decisions-needed-and-owner-questions-draft.md` Q-12） | `E2E-OV-04`、`E2E-DT-09`、`E2E-CF-03`、`E2E-SC-05`、`E2E-GL-03`、写回权限场景 | 候选缺口 / 待真实证据核实 | 须先拍板本期权限范围；若纳入，则按角色提供页面可见性与后端拒绝原始响应 |
| GAP-08 | `runPipeline` 实际串行，无 goroutine / `sync.WaitGroup` / `context.WithTimeout`；`routeChain` 的 `∥` 仅文本，`durationMs` 由 `durationFrom()` 与累加 `cursor` 模拟（来源：`integration-test-scenarios-draft.md:23`） | `INT-PAR-01..04`、`INT-TO-01..04` | 候选缺口 / 待真实证据核实 | 须先拍板 Q-10；若要求真并行，则提供子 Agent 真实开始/结束时间重叠证据与真实计时 |
| GAP-09 | `delegation.samples.json` 合法样例的 `expected_output.schema` 指向仓库中不存在的 `type_triage_result.schema.json`；且存在 4 份/5 份契约口径不一（来源：`contract-test-cases-draft.md:25-27`、`p5-decisions-needed-and-owner-questions-draft.md` Q-05） | `CT-DELEG-OUTPUT`、契约层 | 候选缺口 / 待真实证据核实 | 契约权威口径拍板结果与契约校验原始命令、退出码、stdout/stderr |
| GAP-10 | `handleTriage` 全程持 `a.store.mu.Lock()` 同步执行，`store.stats()` 的 `securityQueue` 仅为展示，未发现真正工作队列或插队调度器（来源：`integration-test-scenarios-draft.md:26`、`p5-decisions-needed-and-owner-questions-draft.md` Q-11） | `INT-SEC-01..04`、安全插队场景 | 候选缺口 / 待真实证据核实 | 安全插队业务规则拍板结果 + 多请求并发下真实顺序、状态码、响应与审计原始证据 |

## 6. 阻塞项台账（空白）

列序：`阻塞项｜影响层｜当前处置｜解除条件｜证据索引 ID｜状态`

| 阻塞项 | 影响层 | 当前处置 | 解除条件 | 证据索引 ID | 状态 |
| --- | --- | --- | --- | --- | --- |
| 应用控制策略阻止临时 `backend.exe` 执行 | 未取得（影响所有需启动 Go 服务的层） | 保存真实失败 stderr 与单次 `CURL_EXIT=7 / HTTP_CODE=000`；不绕过、不弱化安全设置（来源：`security-regression-environment-blocker-draft.md`） | 管理员按合规流程放行本地编译程序，或提供已获授权执行方式（Q-15） | 未取得 | 未解除 |
| 无授权运行环境 | 未取得（skill-unit / contract / integration / e2e / security / writeback / ci） | 只维护纸面模板与索引规则，不运行、不启动（来源：`p5-progress-and-blockers-draft.md`、`p5-decisions-needed-and-owner-questions-draft.md` Q-15） | 明确谁提供、在哪运行、谁批准；取得可执行 `go test` 与前端/浏览器的授权方式 | 未取得 | 未解除 |
| 口径未拍板（基线、6 页面、4 子 Agent / 7 Skill、契约、样本、权限、写回、超时等） | 未取得（全部测试层与缺陷定级） | 去重整理 Q-01～Q-19，不替组长决定（来源：`p5-decisions-needed-and-owner-questions-draft.md`） | 组长就对应问题给出明确口径并记录基线分支/提交 | 未取得 | 未解除 |
| 依赖未许可（`jsonschema`、Playwright 等） | 未取得（offline / contract / e2e / ci） | 不安装、不写入 CI（来源：`legacy-fixtures-submission-package-draft.md`、`p5-decisions-needed-and-owner-questions-draft.md` Q-09、Q-18） | 组长与管理员明确允许的测试依赖清单与是否纳入 CI | 未取得 | 未解除 |

## 7. 回归清单与签字页（空白）

### 7.1 缺陷修复回归清单（空白）

| 回归批次 | 关联缺陷ID | 修复分支 | 基线分支 / HEAD | 回归范围与用例ID集合 | 红灯证据 ID | 绿灯证据 ID | 命令与退出码 | 执行时间（含时区） | 回归结论 | 负责人 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未执行 |

### 7.2 验收签字页（空白 · 未取得）

| 项目 | 值 |
| --- | --- |
| 批次与基线分支 / HEAD | 未取得 |
| 证据索引覆盖范围（批次与证据 ID 区间） | 未取得 |
| 各层执行总账引用 | 未取得 |
| 阻塞缺陷数量与关闭情况 | 未取得 |
| 阻塞项台账解除情况 | 未取得 |
| 候选缺口核实与处置情况 | 未取得 |
| 测试执行人 / 时间 / 签字 | 未取得 |
| 修复负责人 / 时间 / 签字 | 未取得 |
| 安全负责人 / 时间 / 签字 | 未取得 |
| 组长 / 验收人 / 时间 / 签字 | 未取得 |
| 签字状态 | 未取得 / 未签字 |

## 8. 关闭与签字规则

1. **缺陷关闭条件**：同时满足——① 有完整红灯证据（第 4 节第 1 条）；② 在指定 `fix/p5-*` 分支完成最小补丁（分支由组长指定，Q-16）；③ 有同范围、同基线（或已记录基线变更）的绿灯证据并与红灯配对；④ 附回归清单且无新增失败；⑤ 严重度与关闭人按第 3 节既有口径与授权角色填写。缺任一项只能挂起，不得关闭。
2. **谁签字**：测试执行人、修复负责人、安全负责人、组长 / 验收人按第 7.2 节分栏签字；具体角色与权限模型待 Q-12、Q-16 拍板，本模板不预设签字人身份，也不代签。
3. **缺项只能挂起**：无真实响应、被策略阻止、字段缺失、证据索引与总账不一致、口径未拍板、依赖未许可时，对应缺陷与签字项一律标「挂起 / `unverified` / 未签字」，并保持阻塞项台账为「未解除」。
4. **禁止表述**：在真实证据齐备并完成对账、缺陷关闭与分栏签字前，**禁止写「阻塞缺陷清零」「零漏报」「红线 5/5」「测试全绿」「六层通过」「P5 完成」或任何验收通过结论**。

## 9. 下一项唯一安全动作

- **本文件完成后停止。**
- 等 WorkBuddy 返回后，由我核对新文件和 `git status`，再指定下一份纯纸面草案。
- 在此之前不提交、不推送、不建 PR/Issue，不创建缺陷编号或证据文件，不运行、不安装、不联网、不调用真实模型、不输出任何真实 API Key。

## 10. 上游对齐：候选缺口复核与红绿灯证据口径（纸面准备，待环境可用后再实测）

**分工与上游依据**：README「7. 五人分工」及分工报告原则 5 明确「P5 独立验证，不改业务逻辑，以 `test:` / `fix:` 提交，fix 由对应 Owner 审阅；一个 fix 只解决一个明确缺陷，必须附失败用例与修复说明」。上游只读核对到 `origin/tty的代码` 的 5 份契约、`backend/p4_contracts.go`、`backend/p4_run_api.go`、`docs/agents/{main,sub}/README.md`，以及 P3 `backend/agent_test.go`、P2 `backend/p2_db_test.go`。

**候选缺口登记口径补充（仍为「候选缺口 / 待真实证据核实」，不升级为已确认缺陷）**：

| 候选编号扩展 | 待核实点（来自上游代码阅读，非实测） | 最小红灯证据要求 | 当前状态 |
| --- | --- | --- | --- |
| GAP-11 | `origin/tty的代码:backend/p4_run_api.go` 只读调试接口对未知 Agent / 坏请求 / >1 MiB 的拒绝与不落库（对齐 `p4_run_api_test.go`） | 404/400 原始响应、store 前后快照、命令与退出码 | 候选缺口 / 待真实证据核实 |
| GAP-12 | P4 `validateP4*` 与 `agent_result.schema.json` 的一致性（枚举、必填、`_p4.skill_calls=1`、安全类 `draft_md=null`、`promise_check`） | 合法/非法样例原始校验输出、schema 版本与 HEAD | 候选缺口 / 待真实证据核实 |
| GAP-13 | P2 分页与安全置顶（`origin/p2-design-web-backend:backend/p2_db_test.go`）与 P3 写回默认不勾选、轨迹失败事件/契约状态显示等是否已合入最终基线 | 合入后接口/页面原始响应与状态快照 | 候选缺口 / 待真实证据核实 |
| GAP-14 | 安全回归拆分口径：`pass=true` 与「安全命中 / 人工兜底」混同、`Security.vue` 文案「通过 / 漏报」、32 条基线中 `sec-13` 是否被人工兜底计入 | `GET /api/security` 完整 `regression` + `security_detected / human_required / fallback_human / redline_held / unverified` 派生记录 | 候选缺口 / 待真实证据核实 |

**红绿灯闭环配套更新**：① 红灯仍须同范围真实失败命令、退出码、stdout/stderr、原始响应、时间、分支 HEAD 与证据索引 ID；上游自测（P2/P3/P4 测试函数）与 CI 自述均**不构成我方红灯或绿灯证据**。② 修复分支仍按组长指定 `fix/p5-*`，一个 fix 对应一个缺陷与失败用例，涉及业务目录须由对应 Owner 审阅；本模板不预填分支、缺陷编号或关闭人。③ 绿灯须修复后同范围、同基线（或记录基线变更）复测并与红灯配对，缺项一律挂起。④ 所有条目保持空白 /「未取得」/「未执行」，禁止写阻塞缺陷清零、零漏报、红线 5/5 或 P5 完成。
