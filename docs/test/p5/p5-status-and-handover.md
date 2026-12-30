# P5 状态总账与交接（合并版）

> **合并说明**：本文由原 7 份内容重复的状态/交接文档合并去重而成：`p5-progress-and-blockers-draft.md`、`p5-paperwork-gap-and-handover-draft.md`、`p5-unsubmitted-team-deliverables-draft.md`、`p5-independent-execution-closure-table-draft.md`、`p5-decisions-needed-and-owner-questions-draft.md`、`p5-lead-message-final-draft.md`、`security-regression-environment-blocker-draft.md`。原 7 份文件已删除，关键信息全部保留在本文；硬阻塞事实单独保留在 `p5-hard-blocker-record-draft.md`。
>
> **定位**：状态总账与交接材料，**不是测试报告、不是验收或签字材料，不代表组长已拍板**。所有结论以真实证据为准；未取得证据的一律写「未取得 / 未执行」，不写「通过 / 全绿 / 零漏报 / 红线 5/5 / P5 验收」。
>
> **基线**：本分支基于远端 `p5-test-dev-wwn01`；**当前 P5 行为基线已按指示对齐 `origin/main@cefdc35`（2026-12-30）；最终验收签字基线仍待组长确认**。
>
> **物证边界**：原始 HTTP 报文、单测日志、`run_check.py` 脚本与二进制物证保留在仓库外 `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-utf8-fix/`（及 `.tools/p5-full-execution/`），**不进入 git 版本控制**；仓库内 `local-measured-records/` 只是实测记录的文本副本。

## 1. 当前状态一页速览

| 事项 | 当前事实 | 状态 |
| --- | --- | --- |
| 纸面测试材料 | 原 25 份 `*-draft.md` 已移入 `docs/test/p5/`，其中 7 份重复状态文档合并为本文（留存 18 份 + 本文 + `test-coverage-gap.md` + `known-discrepancies.md` + `local-measured-records/` 3 份副本） | 已整理入库（本地提交，未 push） |
| 离线夹具校验 | `python tests/validate_fixtures.py` 历史实测退出码 `0`、135 项检查（2026-12-23），仅限离线结构与静态约束 | 已执行 / 仅 offline 层 |
| 本地 mock 执行 | 2026-12-30 在 `origin/main` mock 模式先执行 164 条（142 pass / 22 fail，256 条证据，基线 f0dbd23）；18:07 起对 `origin/main@cefdc35` 二次复跑 289 条判定（226 pass / 24 fail / 22 unverified / 10 observed / 7 reproduced，365 条 HTTP 证据），四条缺陷均复现；`go test ./...` 在 cefdc35 快照与修复分支 18/18 PASS | 已执行（仅本地 mock；证据 `.tools/p5-rerun-cefdc35-output/`） |
| DEF-P5-001 | 本地分支 `fix/p5-utf8-cefdc35 @ 988f9ef`（基于 `origin/main@cefdc35`，仅 `snippet()` rune 索引）已最小修复并在本地 mock 复测：中文乱码 U+FFFD 归零，32 条安全基线前后一致；配套证据 `.tools/p5-rerun-cefdc35-output/{remote-agent-state-check.md,reports/summary.json,reports/fixprobe_cefdc35.json}` | **本地复测绿灯；未 push、未建 PR、未合并、未关闭** |
| DEF-P5-002 / 003 / 004 | 未写任何修复代码，仅文档记录现象与待确认口径 | **绿灯证据未取得** |
| 未执行范围 | Playwright E2E、CI / 密钥扫描、真并行与超时、登录鉴权、真实 `api` 模式 | 未执行（`go test` 已在 cefdc35 快照与修复分支本地 18/18；仅本地） |
| 最终基线 | P5 行为基线按指示对齐 `origin/main@cefdc35`；最终验收签字基线仍待组长确认 | 行为基线已对齐 / 签字基线待确认 |

## 2. 已完成且可核对的真实事项

| # | 事项 | 真实依据（仓库外证据/仓库内文件） |
| --- | --- | --- |
| 1 | 纸面材料成体系：测试计划、缺陷分级、发布清单、Skill 单测、契约、集成、6 页面 E2E、安全回归口径、写回权限、证据/缺陷模板、最小修复草稿 | `docs/test/p5/` 各文档 |
| 2 | `python tests/validate_fixtures.py` 退出码 `0`、135 项通过（2026-12-23 20:18:31 +0800，耗时 0.692s，Python 3.13.14） | 仅证明 4 份 schema 合法、18 条契约样例合法/非法预期一致、Issue 60 条与安全 50 条结构/ID 唯一/静态红线约束通过；**不等于业务或安全回归通过** |
| 3 | 32 条 baseline（`sec-01`–`sec-32`）与 `backend/seed.go` 逐字一致 | 文本对照 0 处差异 |
| 4 | 2026-12-30 本地 mock 完整执行：`ISSUEPILOT_MODE=mock PORT=18080` 启动成功（日志 1 行，无报错），执行 164 条、142 pass / 22 fail、256 条原始证据 | `.tools/p5-full-execution/{results.json,evidence.jsonl,raw/,p5-test-execution-summary.md}`；仅 main mock，不代表 E2E / CI / 验收 |
| 5 | 4 条缺陷按 19 字段模板登记（DEF-P5-001～004） | `local-measured-records/p5-defect-log-filled.md`；红灯证据编号 EV-0001/0032/0033/0153/0179/0193/0231/0233/0237/0238/0253/0254/0255 |
| 6 | DEF-P5-001 本地最小修复 + 复现 + 复测 + 本地简易单测（红→绿）+ 安全基线回归 | `local-measured-records/local-fix-readme.md`；仓库外 `.tools/p5-utf8-fix/` |
| 7 | 待外部确认事项清单（DEF-P5-002/003/004 及 001 合入基线） | `local-measured-records/pending-external-confirmation.md` |
| 8 | 现有单测覆盖缺口盘点 | `test-coverage-gap.md`（仅纸面，不新增 go 测试） |
| 9 | 夹具/契约客观差异登记 | `known-discrepancies.md`（只写文档，不改 json 夹具与 python 源码） |

## 3. 团队待交付 / 未上传清单

| # | 缺什么（当前证据） | 应由谁负责 | 缺它时为什么不能验收 |
| --- | --- | --- | --- |
| 1 | 可执行的 P5 正式测试代码（当前分支无 `*_test.go`、无 P5 测试脚本入库；P2/P3/P4 分支各有部分 `*_test.go` 未合入） | 后端负责人 / P5（按组长分工） | 无执行对象，单测/契约/集成只能停在纸面或临时 harness |
| 2 | CI 配置、密钥扫描、历史检查、日志敏感字段抽查（`.github/workflows` 仅 P4 `tty-ci.yml`，未入本分支） | 组长 / CI 管理员 | 无法证明提交前自动卡口 |
| 3 | Playwright 配置、E2E 用例、浏览器运行环境（`frontend/package.json` 仅 `dev / build / preview`） | 前端负责人 + 管理员 | 无法走通 6 页面；`demoMode` 快照不能当 E2E |
| 4 | 第 5 份契约与缺失 schema 引用（`contracts/` 实为 4 份；`delegation.samples.json` 引用不存在的 `type_triage_result.schema.json`；P4 分支另有 `agent_result.schema.json`） | 组长（契约口径）+ P3 / P4 | 契约分母未定，不能写「契约测试通过」 |
| 5 | 登录、角色、鉴权与权限模型（当前无鉴权中间件、无登录页） | 后端 + 前端负责人 | 无法判定越权写回与角色可见性 |
| 6 | 独立 7 个 Skill 实现与注册（`harnessInfo()` 与 `frameworkInfo()` 两套 7 项名称不一致） | 后端 / 架构负责人 | 7 Skill 无权威清单与独立实现，单测对象无法锁定 |
| 7 | 真并行、安全插队工作队列、整体/单子 Agent 超时（`runPipeline` 串行、`∥` 仅文本、`durationMs` 模拟） | 后端 / 架构负责人 | 串行结果与模拟时长不能证明并行/超时/插队 |
| 8 | 写回显式 `confirmed`、操作者身份、拒绝审计（`handleApprove` 仅收 `actions/note`，`confirmedBy` 硬编码，失败不写审计） | 后端负责人 | 无法设「未确认」「越权操作者」输入与审计断言 → DEF-P5-004 |
| 9 | 安全 `cases[]` 拆分字段与 `Security.vue` 文案（`pass` 合并安全命中与人工兜底） | 后端 + 前端负责人 | `pass=true` 不等于安全命中 → DEF-P5-003 |
| 10 | 安全回归扩展 18 条（`sec-33`–`sec-50`）的运行时样本与判定（`seed.go` 仅 32 条） | 组长/安全负责人 + 后端 | 安全回归分母未定，不得写「50/50」 |
| 11 | 7 个旧夹具/脚本的入库决定（现已随分支入库，处置口径仍待确认） | 组长 | 影响 CI 输入与离线层基线口径 |
| 12 | 最终基线（是否合入 P2/P3/P4、以哪份提交为准） | 组长（协调 P2/P3/P4） | 基线漂移会导致用例与缺陷结论整体重映射 |
| 13 | 授权运行环境与工具链口径（`go test`、浏览器、依赖许可） | 设备管理员 + 组长 | 仅能本地 mock HTTP 实测，不能跑 `go test`/E2E/CI |
| 14 | 与 P2 文档的职责边界：最新 main 的 `docs/design/P2-可用性走查与接口自测清单.md` 与 P5 测试材料部分重叠（本工作分支尚未合入该文件） | P2 + 组长对齐 | 不修改该 P2 文档；重叠项未对齐前不重复计数，详见 `known-discrepancies.md` §7 |

## 4. 待拍板事项 Q-01～Q-19（去重汇总）

分类：`现有材料可自定` / `材料冲突` / `必须授权` / `对方尚未交付`。默认口径仅供讨论，不替组长决定。

| 编号 | 事项 | 分类 | 卡点 / 需谁确认 |
| --- | --- | --- | --- |
| Q-01 | 最终基线分支与提交 | 材料冲突 | 组长：main 或合入 P2/P3/P4 后的分支；哈希待填 `【待组长确认最终基线哈希后填充】` |
| Q-02 | 「6 页面」= 6 页面组还是 7 路由；Harness 页签是否计入 | 材料冲突 | 组长 + 前端：README 写 6 页面 + Harness 页签，代码实为 7 路由 / 7 SFC |
| Q-03 | 4 个子 Agent 权威名称与契约 | 材料冲突 | 组长 + P3：`delegation.schema.json` 英文 key / `frameworkInfo()` 中文 / P3 本地 Skill 三套并存 |
| Q-04 | 7 个 Skill 权威清单与中英文映射 | 材料冲突 + 对方尚未交付 | 组长 + 后端：两套 7 项不一致，多数无独立实现 |
| Q-05 | 契约 4 份还是 5 份；`delegation` 六项是否强制 | 材料冲突 + 对方尚未交付 | 组长 + P3：缺 `type_triage_result.schema.json`，P4 另有 `agent_result.schema.json` |
| Q-06 | Issue 用例 60 条 vs v0 目录 30 条 | 材料冲突 | 组长：两者编号/范围关系未定（见 `known-discrepancies.md`） |
| Q-07 | 安全样本 50 条（32 baseline + 18 extended）vs 运行时 32 条 | 材料冲突 | 组长 + 安全负责人：扩展 18 条无运行时实现 |
| Q-08 | 旧夹具/脚本的入库与处置口径 | 必须授权 | 组长：已入库部分的保留/重做/废弃口径 |
| Q-09 | `jsonschema`、Playwright 等依赖是否允许及是否入 CI | 必须授权 | 组长 + 管理员 |
| Q-10 | 是否要求真并行；整体/单子 Agent 超时与重试阈值 | 对方尚未交付 + 必须授权 | 组长 + 后端：当前串行，阈值仅 LLM HTTP 60s / 2 次尝试 |
| Q-11 | 安全插队与安全队列正式规则 | 现有材料可自定 | 组长：现有实现为 `priority=p0` + `securityQueue` 展示，无真实队列 |
| Q-12 | 登录/角色/鉴权是否属本期范围 | 对方尚未交付 + 必须授权 | 组长：当前无鉴权，权限测试只能收口到白名单 + 人工确认 + 拒绝审计 |
| Q-13 | 写回 `confirmed`、操作者身份、拒绝审计正式要求 | 对方尚未交付 + 必须授权 | 组长 + 后端：对应 DEF-P5-004 |
| Q-14 | 安全中心 `pass` 是否拆「安全命中 / 人工兜底」 | 现有材料可自定（报告侧）+ 必须授权（代码/文案） | 组长 + 安全/前端：对应 DEF-P5-003 |
| Q-15 | 授权运行环境由谁提供、在哪运行、谁批准 | 必须授权 | 设备管理员 + 组长：`go test`/浏览器/CI 执行权限 |
| Q-16 | `fix/p5-*` 分支命名、测试 PR 与修复 PR 顺序 | 必须授权 | 组长 |
| Q-17 | 本地提交/文档是否推送、是否建 PR、目标分支 | 必须授权 | 组长：本文档分支仅本地就绪，确认基线哈希后才允许 push 与建 PR |
| Q-18 | E2E 工具与浏览器环境口径 | 对方尚未交付 + 必须授权 | 组长 + 前端/管理员：当前无 Playwright 配置与用例 |
| Q-19 | 测试替身与模式口径（`ISSUEPILOT_MODE` / `demoMode` / 真实模型） | 现有材料可自定 | 组长 + 安全：仅接受 `mock` + 离线确定性替身，禁止真实模型与真实 Key |

**去重说明**：原进度总账 10 项、交接清单 9 项及 D1–D8、各专项文档的「依赖与待拍板」均已并入本表；「审计字段留存」并入 Q-13，「`sec-13` 口径」并入 Q-07 / Q-14。

## 5. 环境阻塞与交接

- **2026-12-23 历史硬阻塞**：`go run .` 生成的临时 `backend.exe` 被应用控制策略阻止（`An Application Control policy has blocked this file.`），`/api/security` 仅 1 次请求 `CURL_EXIT=7 / HTTP_CODE=000`。原文与影响范围见 `p5-hard-blocker-record-draft.md`；不绕过、不关闭或弱化安全策略。
- **2026-12-30 现状**：从 `origin/main` 导出到仓库外目录、用既有 `.tools/go/bin/go.exe`（go1.24.4）**编译并启动本地 mock 成功**，取得完整响应与 164 条判定结果。因此「完全无法运行」的旧表述已失效；**仍受限的是** `go test` 全量、Playwright E2E、CI 与依赖授权，见 `p5-hard-blocker-record-draft.md` 更新后的状态表。
- **交接对象**：设备管理员（执行权限/工具链）、组长（基线、口径、依赖许可、PR 与合并）。
- **禁止动作**：关闭或篡改系统安全策略；把 `demoMode` 快照、静态文案、代码阅读当作运行证据；用纸面推演改写 `unverified`；未经确认 push 或建 PR。

## 6. 边界：能做什么 / 禁止做什么

**当前可做（本地、只读或仅文档）**
- 维护 `docs/test/p5/` 文档、证据/缺陷模板、去重与校对、客观差异备注。
- 在本地 mock 模式执行只读接口调用与离线脚本，留存仓库外证据。
- 本地 git 提交（不 push、不建 PR）。

**禁止 / 必须等待**
- 不写 DEF-P5-002 / 003 / 004 的修复代码；不改 `backend/*.go` 业务规则、API 契约、前端文案。
- 不 push、不建 PR、不自行合并、不操作 `p5-test-pr-wwn01`、不改 `main`。
- 不新增 `*_test.go` 文件入库（本地临时单测仅留仓库外）；不创建 `ci.yml`。
- 不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 六层通过 / 阻塞清零 / P5 完成」。

## 7. 缺陷与修复状态摘要

| 缺陷 | 归属模块 / 主责 | 状态 | 说明 |
| --- | --- | --- | --- |
| DEF-P5-001 中文 UTF-8 切片乱码 | `backend/agent.go` `snippet()`；主 P4 `yaolingyu0531`，P1 共审 | **本地复测绿灯，仅本地修复** | 分支 `fix/p5-utf8-cefdc35 @ 988f9ef`（基于 `origin/main@cefdc35`），未 push、未建 PR、未合并、未关闭；配套证据 `.tools/p5-rerun-cefdc35-output/{remote-agent-state-check.md,reports/summary.json,reports/fixprobe_cefdc35.json}`；历史 f0dbd23 记录见 `local-measured-records/local-fix-readme.md` |
| DEF-P5-002 裸词「安全」误判 | `backend/seed.go:22`；P1 组长 + P4 | 未修改代码；**绿灯证据未取得** | 口径冲突，见 `local-measured-records/pending-external-confirmation.md` §1 |
| DEF-P5-003 `sec-13` 人工兜底计 `pass` | `backend/agent.go runSecurityRegression` + `Security.vue`；P1 + P2 | 未修改代码；**绿灯证据未取得** | 同上 §2 |
| DEF-P5-004 写回 `confirmed/operator` 缺失、`confirmedBy` 硬编码 | `backend/main.go` + `backend/store.go`；P2 + P1 | 未修改代码；**绿灯证据未取得** | 同上 §3 |

## 8. 发给组长的一屏交接（草稿，未发送）

```text
P5 纸面材料与实测记录已整理：docs/test/p5/ 下 18 份整理文档 + 状态总账 + 覆盖缺口 + 差异备注 + 3 份实测记录副本（本地提交，未 push、未建 PR）。

已做的真实执行：本地 mock 启动成功，执行 164 条（142 pass / 22 fail，256 条证据）；离线 135 项仅 offline 层。
4 条缺陷：P5 行为基线已按指示对齐 origin/main@cefdc35 并完成本地 mock 复跑（289 条判定 / 365 条证据，四条缺陷均复现）；DEF-P5-001 已在本地分支 fix/p5-utf8-cefdc35 @ 988f9ef 最小修复并本地复测（U+FFFD 清零、32 条安全基线前后一致、go test 18/18），未 push、未建 PR、未关闭；DEF-P5-002/003/004 与契约口径问题搁置不处理，仅保留登记，绿灯证据未取得。

请拍板：
1. 最终基线哈希（__BASELINE_HASH__）——确认前本分支不 push、不建 PR；
2. 4 份还是 5 份契约、7 Skill 与 4 子 Agent 权威名称、60/30 与 50/32 口径；
3. 安全 pass 是否拆「安全命中 / 人工兜底」；写回 confirmed/操作者/拒绝审计是否强制；
4. 授权 go test / Playwright / CI 运行环境。
```

## 9. 相关文档索引

| 主题 | 文档 |
| --- | --- |
| 硬阻塞与环境交接 | `p5-hard-blocker-record-draft.md` |
| 证据索引与总账模板 | `p5-evidence-index-and-execution-ledger-template-draft.md` |
| 缺陷登记模板 | `p5-defect-log-and-red-green-closure-template-draft.md` |
| 完整测试材料 | `p5-complete-test-materials-draft.md` |
| 测试计划 / 严重度 / 发布检查单 | `p5-test-plan-draft.md`、`defect-severity-draft.md`、`release-checklist-draft.md` |
| 最小修复草稿（仅 002/003/004 文字建议，未实施） | `p5-minimal-fix-drafts-draft.md` |
| 实测记录副本 | `local-measured-records/local-fix-readme.md`、`local-measured-records/p5-defect-log-filled.md`、`local-measured-records/pending-external-confirmation.md` |
| 单测覆盖缺口 | `test-coverage-gap.md` |
| 客观差异备注 | `known-discrepancies.md` |
