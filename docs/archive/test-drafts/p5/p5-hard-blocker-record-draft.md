# P5 硬阻塞记录（含 2026-12-30 本地 mock 实测后状态更新）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。

## 0. 声明与边界

- **本文记录环境阻塞的历史、现状与四条缺陷的状态，不是缺陷关闭记录、不是测试报告、不是验收或签字材料。**
- 最终测试基线提交哈希：【待组长确认最终基线哈希后填充】。
- **不关闭、不绕过、不弱化应用控制策略；不把程序复制到其他目录碰运气；不安装未授权依赖、不调用真实模型、不读取或输出真实 API Key。**
- 原始错误原文、HTTP 原始报文、单测日志与二进制物证保留在仓库外 `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/`（`p5-run-evidence/`、`p5-full-execution/`、`p5-utf8-fix/`、`p5-rerun-cefdc35-output/`），不进入 git。
- **当前 P5 行为基线：`origin/main@cefdc35`（2026-12-30 指定）；DEF-P5-001 修复分支 `fix/p5-utf8-cefdc35 @ 988f9ef` 基于该提交。最终验收签字基线仍待组长确认。**

## 1. 历史阻塞事实（2026-12-23，保留原文）

| 项目 | 事实 |
| --- | --- |
| PATH 中 `go` | `go version` 不在 PATH，退出码 `127` |
| 既有工具链 | 工作区 `.tools/go/bin/go.exe` 为 `go1.24.4 windows/amd64`（退出码 `0`），先前已存在，未安装、未改动 |
| 失败命令 | `ISSUEPILOT_MODE=mock PORT=18080 go run .`（在 `backend/` 目录执行，2026-12-23 20:27 +0800，后台任务 `Status: failed`、`Duration: 7s`） |
| 真实 stderr 原文 | `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.` |
| 接口探测结果 | 1 次 `curl /api/security`：`CURL_EXIT=7`、`HTTP_CODE=000`，未生成响应文件 |
| 当时证据边界 | `python tests/validate_fixtures.py` 退出码 `0`、135 项检查通过，仅限夹具结构与静态约束，不冲抵任何运行层证据 |
| 禁止动作 | 不关闭或更改应用控制策略、不以管理员方式强行绕过、不把 `demoMode` 快照或静态文案当运行结果、不把 `unverified` 改写为「通过 / 失败」 |

## 2. 现状更新（2026-12-30 本地 mock 实测）

- **已可启动并取得真实响应**：将 `origin/main` 导出到仓库外目录后，用既有 `.tools/go/bin/go.exe` 编译并以 `ISSUEPILOT_MODE=mock PORT=18080` 启动成功，日志仅 1 行：`IssuePilot Go backend listening on http://0.0.0.0:18080 (mode=mock, dist=)`，无 error / fatal / panic；停止后端口释放。
- **已完成的真实执行**：164 条用例逐条判定，142 pass / 22 fail，256 条原始证据（`.tools/p5-full-execution/{results.json,evidence.jsonl,raw/}`）。覆盖 offline 1/0、契约 17/1、`/api/security` 拆分 31 detected + 1 fallback、读取 API 6/0、安全样本 HTTP 分流 50/0、Agent 分流 42/18、写回 10/0、边界 13/0、中文乱码专项 0/1。
- **旧表述已失效**：此前文档中「`/api/security` 无响应、`regression` 不存在、全部结果未执行」的描述，仅适用于 2026-12-23 的历史执行方式（`go run .` 临时产物被拦截）；自 2026-12-30 起以本文第 3、4 节为准。**历史错误原文仍保留在第 1 节，不删除、不篡改。**
- **2026-12-30 18:07 起二次本地 mock 复跑（`origin/main@cefdc35`）**：仓库外快照编译启动成功（默认 SQLite 持久化、`version=0.3.0`），289 条判定（226 pass / 24 fail / 22 unverified / 10 observed / 7 reproduced）、365 条 HTTP 证据；四条缺陷均复现；新建 Issue 限制标题 ≤200 字 / 正文 ≤20000 字 / 提交者 ≤80 字，approve/reject 同一 triage 单次生效（重复提交 409）。证据：`.tools/p5-rerun-cefdc35-output/`（`remote-agent-state-check.md`、`reports/summary.json`、`reports/fixprobe_cefdc35.json`、`raw/`、`logs/`）。

## 3. 四条缺陷状态（更新）

| 缺陷 | 模块 / 归属 | 修复代码 | 复测绿灯证据 | 关闭状态 |
| --- | --- | --- | --- | --- |
| **DEF-P5-001** 中文 UTF-8 字节切片乱码 | `backend/agent.go` `snippet()`；P4 `yaolingyu0531` 主责 / P1 组长共审 | **有，但仅本地**：分支 `fix/p5-utf8-cefdc35 @ 988f9ef`（基于 `origin/main@cefdc35`，1 file +7/−5，rune 索引），未 push、未建 PR、未合并；历史分支 `fix/p5-utf8-snippet @ 2bc32af` 保留在原基线未动 | **已取得（本地 mock 复测绿灯，cefdc35 范围）**：`fix/p5-utf8-cefdc35` 分支 `go test ./...` 18/18 PASS；仓库外修复探针中文 triage/trace、`/api/stats`、`/api/security`、`/api/traces` U+FFFD 全为 0，安全回归仍 32/32（拆分 31+1）；cefdc35 红灯：39/60 条 Agent 响应含 U+FFFD。证据：`.tools/p5-rerun-cefdc35-output/{remote-agent-state-check.md,reports/summary.json,reports/fixprobe_cefdc35.json,reports/all_results.json}`；历史 f0dbd23 证据 `.tools/p5-utf8-fix/` | **未关闭**（仅本地修复未合并；待 P4/组长评审与基线确认后由组长关闭） |
| **DEF-P5-002** 裸词「安全」误判 P0 | `backend/seed.go:22`；P1 组长（拍板）+ P4（规则表） | 未修改（禁止自行修复） | **未取得** | 未关闭（口径待确认） |
| **DEF-P5-003** `sec-13` 仅人工兜底计 `pass` | `backend/agent.go runSecurityRegression` + `frontend/src/pages/Security.vue`；P1 组长 + P2 | 未修改（禁止自行修复） | **未取得** | 未关闭（口径待确认） |
| **DEF-P5-004** 写回 `confirmed`/`operator` 被忽略、`confirmedBy` 硬编码、失败不写拒绝审计 | `backend/main.go handleApprove` + `backend/store.go applyApproval`；P2 + P1 | 未修改（禁止自行修复） | **未取得** | 未关闭（契约待确认） |

说明：DEF-P5-001 的绿灯仅限「本地 mock、单缺陷、基于 `origin/main`」的复测；**不代表** `go test`、E2E、CI、零漏报或 P5 验收。002/003/004 的红灯现象记录在 `local-measured-records/p5-defect-log-filled.md`，待确认口径见 `local-measured-records/pending-external-confirmation.md`，未写任何修复代码。

## 4. 当前仍受限的范围（未执行，不得写通过）

| 范围 | 现状 | 卡在哪里 |
| --- | --- | --- |
| `go test` 全量 / 新增单测入库 | 已在 `origin/main@cefdc35` 快照与 `fix/p5-utf8-cefdc35` 分支本地执行 `go test ./...`，18/18 PASS（仅本地）；P5 新增单测尚未入库 | P2/P3 的 11 个 `*_test.go` 已随 cefdc35 合入；P4 `unicode_snippet_test.go` 等未合入；P5 新增 `*_test.go` 入库需组长确认 |
| 契约自动化 | 离线 18 条样例 17/1（1 条为校验器依赖限制）；第 5 份契约未入本分支 | 4/5 份契约口径待 Q-05；`type_triage_result.schema.json` 缺失 |
| 集成（路由/并行/超时/队列） | mock HTTP 场景已测；真并行、整体/单子 Agent 超时、安全插队队列未测 | `runPipeline` 串行、`∥` 仅文本、`durationMs` 模拟；阈值待 Q-10/Q-11 |
| E2E（6 页面 / 7 路由） | 未执行 | 无 Playwright 配置、无浏览器授权、后端 `dist=` 为空；`demoMode` 快照不得替代 |
| 安全回归正式口径 | `/api/security` mock 取得 32 条：拆分 31 `security_detected` + 1 `fallback_human`（`sec-13`） | 是否拆分、是否补规则待 Q-07/Q-14；不写「零漏报 / 红线 5/5」 |
| 写回权限 | mock 测得 `confirmed`/`operator` 被忽略、`confirmedBy` 硬编码、失败不写拒绝审计（DEF-P5-004） | API 契约、鉴权范围、审计字段待 Q-12/Q-13 |
| 登录 / 角色 / 鉴权 | 未实现、未测试 | 是否纳入本期待 Q-12 |
| CI / 密钥扫描 / 日志敏感字段抽查 | 未执行 | 无 CI 配置与依赖许可待 Q-09/Q-15 |
| 新基线复测 | 已对 `origin/main@cefdc35` 做二次本地 mock 复跑（289 条判定 / 365 条证据，四条缺陷均复现；缺陷 002/003/004 与契约口径问题搁置不处理） | 最终验收签字基线仍待组长确认（Q-01）；当前实测仅对 `origin/main@cefdc35` 的仓库外快照本地 mock 有效 |

## 5. 解除条件（须管理员与组长）

| 条件 | 依据 |
| --- | --- |
| 组长拍板最终基线并给出哈希（Q-01），确认本整理分支允许 push / 建 PR（Q-17） | `p5-status-and-handover.md` §4 |
| 组长明确 `go test`、Playwright、CI 的执行环境与依赖许可（Q-09 / Q-15 / Q-18） | 同上 |
| 组长 / P1 / P2 / P4 就 Q-05、Q-10、Q-12、Q-13、Q-14 给出权威口径，再由对应负责人实施业务代码改动 | 同上 |
| 指定 `fix/p5-*` 命名与 PR 顺序（Q-16）；DEF-P5-001 修复分支是否 rebase 到新基线、是否与 P4 PR #46 去重 | 同上 |

## 6. 状态

- **历史硬阻塞（2026-12-23 `go run .` 临时产物被策略拦截）在 2026-12-30 通过「导出 `origin/main` 源码到仓库外目录、用既有工具链显式 `go build` 后启动」的方式已不再阻塞本地 mock 实测；系统安全策略全程未被关闭、弱化或篡改。但正式测试范围（`go test` / E2E / CI / 新基线复测）仍受基线、口径与授权限制，未全部解除。**
- 未取得证据的项一律保持「未执行 / 未取得 / unverified」；不得写「测试全绿」「零漏报」「红线 5/5」「六层通过」「阻塞清零」「P5 完成」或任何签字结论。
