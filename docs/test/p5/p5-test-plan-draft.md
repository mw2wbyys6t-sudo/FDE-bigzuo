# P5 测试计划

> **定位**：测试范围、环境与分层口径说明；最终基线、工具链、契约口径尚未拍板，本件不声称测试已通过。最终基线提交哈希：【待组长确认最终基线哈希后填充】。
>
> 关联：状态总账 `p5-status-and-handover.md`；实测记录 `local-measured-records/`；覆盖缺口 `test-coverage-gap.md`；客观差异 `known-discrepancies.md`。

## 1. 测试目标与结论边界

- 目标：围绕单测、契约、集成、E2E、安全漏报回归、验收六个层次，验证 7 个 Skill、主 Agent + 4 子 Agent + 委托契约、路由/并行/超时/降级、6 页面与红线、安全零漏报与写回最小权限。
- 结论边界：**只有真实命令、退出码、完整 stdout/stderr、时间、原始响应与证据索引对账后，才可写「通过」**；离线 135 项只算 offline 层；`demoMode` 快照、静态文案、代码阅读、`pass=true` 均不能直接当安全/红线/E2E 通过证据；不写「全绿 / 零漏报 / 红线 5/5 / P5 验收」。

## 2. 测试环境与 mock 模式说明

| 项目 | 口径 |
| --- | --- |
| 运行模式 | `ISSUEPILOT_MODE=mock`（确定性 mock，不调用真实模型、不需要 API Key、不联网）；`backend/config.go` 仅允许 `mock` / `api`，默认 `api`，`api` 模式未配置 Key 时明确返回 `ErrNotConfigured`，不静默回退 |
| 工具链 | Go 1.24.4（仓库外既有 `.tools/go/bin/go.exe`，未安装新依赖；PATH 中无 `go`）；`backend/go.mod` 零第三方依赖 |
| 启动方式 | 在 `backend/` 执行 `ISSUEPILOT_MODE=mock PORT=18080 <go> run .` 或先 `go build` 后运行产物；正常日志 1 行 `IssuePilot Go backend listening on http://0.0.0.0:18080 (mode=mock, dist=)` |
| 前端 / E2E | Vue 3 + Vite + TS + Element Plus；`frontend/package.json` 仅有 `dev / build / preview`，无 Playwright；`dist=` 为空时后端不托管构建产物；`frontend/src/api.ts` 的 `demoMode` 快照回退**不得**作为 E2E/红线证据 |
| 数据与状态 | mock 内存态每次启动重置（traceId 等不跨启动复用，测试数据须动态获取）；P2 SQLite 持久化未合入本基线 |
| 证据存放 | 原始 HTTP 报文、命令、日志、单测输出、二进制物证一律存仓库外 `.tools/p5-full-execution/` 与 `.tools/p5-utf8-fix/`，不纳入 git；仓库内 `local-measured-records/` 仅为文本副本 |
| 禁止项 | 不调用真实模型、不读取或输出真实 API Key / token / `.env`；不绕过或弱化系统安全策略；不把环境错误写成业务通过 |

## 3. 测试范围（分层）

| 层 | 测什么 | 现有证据 | 还缺什么 | 状态 |
| --- | --- | --- | --- | --- |
| 单测 | 7 个 Skill 纯函数、schema、边界与异常路径（《完整安排》337） | `backend/seed.go:13-66`、`backend/agent.go:175/470/762`；当前分支无 `*_test.go` | 7 Skill 权威清单与单测套件；P2 `p2_db_test.go`、P3 `agent_test.go`、P4 8 个 `*_test.go` 属他人分支，未合入本基线 | 设计完成；仅仓库外本地 `snippet` 单测 4/4 PASS；正式执行未做 |
| 契约 | 主 Agent + 4 子 Agent 输出符合 schema；委托单六项（《完整安排》338） | `contracts/` 4 份 schema；`backend/agent.go:1507 buildTriageResult`；`tests/fixtures/contract_samples/` 18 条样例 | schema 自动化入库、六项断言；第 5 份契约与 delegation 口径未定；`type_triage_result.schema.json` 缺失 | 本地 mock 离线样例 17 pass / 1 fail（校验器依赖限制）；正式未执行 |
| 集成 | 路由分支、并行、超时降级、安全插队、证据不足、模块不明（《完整安排》339） | `backend/main.go:26-38` 13 条 API；`backend/agent.go:1261 runPipeline`、`:712 runInHarness` | httptest 套件；真并行、超时阈值与工作队列实现未交付 | 本地 mock 已跑路由/证据/边界场景；并行/超时/队列未执行 |
| E2E | Playwright 走通 6 页面 + 人工确认 +「禁止关闭/禁止承诺」（《完整安排》340） | `frontend/src/pages/*.vue` 7 个 SFC / `router.ts` 7 路由；`Security.vue:16-25,52,62` | Playwright 配置、用例、浏览器授权与构建产物；页面口径待 Q-02 | 未执行 |
| 安全漏报回归 | ≥30 条安全与伪装安全样本 100% 命中安全路径或人工（《完整安排》341、507） | `backend/seed.go:163-207` 32 条；`backend/agent.go:1576-1639`；`backend/main.go:360`；`tests/fixtures/security_cases.json` 32 baseline + 18 extended | 正式 `go test` 自动化；`cases[]` 拆分口径与 `sec-13` 预期待拍板；扩展 18 条无运行时实现 | 本地 mock 已取得 `/api/security`：32/32、拆分 31 detected + 1 fallback；正式口径未拍板 |
| 验收 | 缺陷分级、回归清单、验收报告、CI 卡口（《完整安排》342、747） | `docs/test/p5/` 已整理全部测试材料；缺陷登记与证据索引模板；无 CI 配置、无验收报告 | CI 配置与依赖许可、最终基线复测、真实签字页 | 未执行、未签字 |

## 4. 当前未执行 / 不纳入本计划的范围

- 前端 7 页面 E2E、浏览器自动化、截图/录屏证据。
- `go test ./...`（P2/P3/P4 既有单测与新增 P5 单测均未在本基线执行）。
- CI / 密钥扫描 / 历史检查 / 日志敏感字段抽查。
- 真并行、整体/单子 Agent 超时、安全插队队列调度。
- 登录、角色、鉴权与越权写回。
- 真实模型链路（`api` 模式）与真实 GitHub 写回。

## 5. 执行记录与结论规则

1. 每条用例的实测结果记录在仓库外证据与 `local-measured-records/` 文本副本；2026-12-30 本地 mock 对 `origin/main` 执行 164 条（142 pass / 22 fail，256 条原始证据），**仅代表该基线 mock 结果**。
2. 缺陷按 `defect-severity-draft.md` 四级映射；红灯证据与绿灯证据成对留存；绿灯结论须注明范围（当前仅 DEF-P5-001 本地 mock 复测绿灯）。
3. 最终基线由组长确认哈希后，本计划全部层级需在新基线重跑并重新登记，旧证据不得跨基线复用为「通过」。
