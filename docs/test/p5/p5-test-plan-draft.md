# P5 测试计划

> **定位**：测试范围、环境与分层口径说明；本件不声称测试已通过。**当前 P5 行为基线：`origin/main@cefdc35`（2026-12-30 指定；DEF-P5-001 修复分支 `fix/p5-utf8-cefdc35` 基于该提交）；最终验收签字基线仍以组长确认为准**。
>
> 关联：状态总账 `p5-status-and-handover.md`；实测记录 `local-measured-records/`；覆盖缺口 `test-coverage-gap.md`；客观差异 `known-discrepancies.md`。

## 1. 测试目标与结论边界

- 目标：围绕单测、契约、集成、E2E、安全漏报回归、验收六个层次，验证 7 个 Skill、主 Agent + 4 子 Agent + 委托契约、路由/并行/超时/降级、6 页面与红线、安全零漏报与写回最小权限。
- 结论边界：**只有真实命令、退出码、完整 stdout/stderr、时间、原始响应与证据索引对账后，才可写「通过」**；离线 135 项只算 offline 层；`demoMode` 快照、静态文案、代码阅读、`pass=true` 均不能直接当安全/红线/E2E 通过证据；不写「全绿 / 零漏报 / 红线 5/5 / P5 验收」。

## 2. 测试环境与 mock 模式说明

| 项目 | 口径 |
| --- | --- |
| 运行模式 | `ISSUEPILOT_MODE=mock`（确定性 mock，不调用真实模型、不需要 API Key、不联网）；`backend/config.go` 仅允许 `mock` / `api`，**默认 `mock`**（`normalizeMode` 将空值/非法值归为 `mock`，仅显式 `api` 走远端模型）；`api` 模式未配置 Key 时明确返回 `ErrNotConfigured`，不静默回退 |
| 工具链 | Go 1.24.4（仓库外既有 `.tools/go/bin/go.exe`，未安装新依赖；PATH 中无 `go`）；`backend/go.mod` 依赖 `modernc.org/sqlite v1.34.5`（纯 Go SQLite 驱动，CGO_ENABLED=0 可编译） |
| 启动方式 | 在 `backend/` 执行 `ISSUEPILOT_MODE=mock PORT=18080 <go> run .` 或先 `go build` 后运行产物；正常启动日志 2 行：`SQLite persistence enabled: <db 路径>` 与 `IssuePilot Go backend listening on http://0.0.0.0:18080 (mode=mock, dist=)`；`GET /api/health` 返回 `version=0.3.0` 与 `storage.engine=sqlite` |
| 前端 / E2E | Vue 3 + Vite + TS + Element Plus；`frontend/package.json` 仅有 `dev / build / preview`，无 Playwright；`dist=` 为空时后端不托管构建产物；`frontend/src/api.ts` 的 `demoMode` 快照回退**不得**作为 E2E/红线证据 |
| 数据与状态 | **默认启用 SQLite 持久化**：默认库文件为工作目录下 `issuepilot.db`，可用 `ISSUEPILOT_DB` 指定路径；设为 `memory` / `:memory:` 或初始化失败时退回内存存储；mock 模式首次初始化会预置样例 Issue 并预分诊，数据跨重启保留（traceId 等仍须动态获取） |
| 证据存放 | 原始 HTTP 报文、命令、日志、单测输出、二进制物证一律存仓库外 `.tools/p5-rerun-cefdc35-output/`（最新 cefdc35 复跑）、`.tools/p5-full-execution/` 与 `.tools/p5-utf8-fix/`（历史 f0dbd23），不纳入 git；仓库内 `local-measured-records/` 仅为历史文本副本 |
| 禁止项 | 不调用真实模型、不读取或输出真实 API Key / token / `.env`；不绕过或弱化系统安全策略；不把环境错误写成业务通过 |

## 3. 测试范围（分层）

| 层 | 测什么 | 现有证据 | 还缺什么 | 状态 |
| --- | --- | --- | --- | --- |
| 单测 | 7 个 Skill 纯函数、schema、边界与异常路径（《完整安排》337） | `origin/main@cefdc35` 已有 11 个 `backend/*_test.go`（18 个顶层 Test 函数，含子测试共 27 个 RUN），含 P2 `p2_db_test.go`、P3 `agent_test.go` 等；`backend/seed.go`、`backend/agent.go` 实现仍在 | 7 Skill 权威清单与 P5 单测套件；P4 `unicode_snippet_test.go` 等未合入 cefdc35；P5 新增单测未入库 | 2026-12-30 在 cefdc35 快照与 `fix/p5-utf8-cefdc35` 分支本地 `go test ./...` 18/18 PASS；另仓库外 `snippet` 单测 4/4 PASS；正式 P5 套件入库未做 |
| 契约 | 主 Agent + 4 子 Agent 输出符合 schema；委托单六项（《完整安排》338） | `contracts/` 4 份 schema；`backend/agent.go:1507 buildTriageResult`；`tests/fixtures/contract_samples/` 18 条样例 | schema 自动化入库、六项断言；第 5 份契约与 delegation 口径未定；`type_triage_result.schema.json` 缺失 | 本地 mock 离线样例 17 pass / 1 fail（校验器依赖限制）；正式未执行 |
| 集成 | 路由分支、并行、超时降级、安全插队、证据不足、模块不明（《完整安排》339） | `backend/main.go` 14 条 API；`backend/agent.go` 的 `runPipeline` / `runInHarness`；`backend/*_test.go` 11 个文件 | P5 集成自动化套件；真并行、单子 Agent/整体超时与工作队列实现未交付 | 本地 mock 已跑路由/证据/边界/写回场景（cefdc35 复跑：集成补充 10 通过 / 10 unverified）；并行/超时/队列未执行 |
| E2E | Playwright 走通 6 页面 + 人工确认 +「禁止关闭/禁止承诺」（《完整安排》340） | `frontend/src/pages/*.vue` 7 个 SFC / `router.ts` 7 路由；`Security.vue:16-25,52,62` | Playwright 配置、用例、浏览器授权与构建产物；页面口径待 Q-02 | 未执行 |
| 安全漏报回归 | ≥30 条安全与伪装安全样本 100% 命中安全路径或人工（《完整安排》341、507） | `backend/seed.go:163-207` 32 条；`backend/agent.go:1576-1639`；`backend/main.go:360`；`tests/fixtures/security_cases.json` 32 baseline + 18 extended | 正式 `go test` 自动化；`cases[]` 拆分口径与 `sec-13` 预期待拍板；扩展 18 条无运行时实现 | 本地 mock 已取得 `/api/security`：32/32、拆分 31 detected + 1 fallback；正式口径未拍板 |
| 验收 | 缺陷分级、回归清单、验收报告、CI 卡口（《完整安排》342、747） | `docs/test/p5/` 已整理全部测试材料；缺陷登记与证据索引模板；无 CI 配置、无验收报告 | CI 配置与依赖许可、最终基线复测、真实签字页 | 未执行、未签字 |

## 4. 已执行范围与当前未执行 / 不纳入本计划的范围

- 已执行（仅本地、仓库外/快照）：离线夹具 135 项；`go test ./...` 18/18 PASS（`origin/main@cefdc35` 快照与 `fix/p5-utf8-cefdc35` 分支）；`ISSUEPILOT_MODE=mock` 本地 HTTP 复跑（`cefdc35`：289 条判定 / 365 条原始证据）。
- 前端 7 页面 E2E、浏览器自动化、截图/录屏证据。
- P5 新增 `*_test.go` 入库与 CI / 密钥扫描 / 历史检查 / 日志敏感字段抽查。
- 真并行、单个子 Agent / 整体超时、安全插队队列调度。
- 登录、角色、鉴权与越权写回。
- 真实模型链路（`api` 模式）与真实 GitHub 写回。

## 5. 执行记录与结论规则

1. 每条用例的实测结果记录在仓库外证据与 `local-measured-records/` 文本副本；2026-12-30 本地 mock 对 `origin/main` 执行 164 条（142 pass / 22 fail，256 条原始证据），**仅代表该基线 mock 结果**。
2. 缺陷按 `defect-severity-draft.md` 四级映射；红灯证据与绿灯证据成对留存；绿灯结论须注明范围（当前仅 DEF-P5-001 本地 mock 复测绿灯）。
3. 最终验收基线由组长确认哈希后，本计划全部层级需在该基线重跑并重新登记，旧证据不得跨基线复用为「通过」。
4. 2026-12-30 18:07 起已对 `origin/main@cefdc35`（仓库外快照）做二次本地 mock 复跑：289 条判定（226 pass / 24 fail / 22 unverified / 10 observed / 7 reproduced）、365 条 HTTP 证据；四条缺陷均复现。DEF-P5-001 修复分支为 `fix/p5-utf8-cefdc35 @ 988f9ef`（基于 cefdc35，仅改 `snippet()`），快照修复探针与修复分支均验证 U+FFFD 清零、安全回归 32 条原始结果仍为 32/32（拆分 31+1）。配套证据：`.tools/p5-rerun-cefdc35-output/remote-agent-state-check.md`、`reports/summary.json`、`reports/fixprobe_cefdc35.json`。以上仅代表 cefdc35 mock，不代表 E2E/验收。
