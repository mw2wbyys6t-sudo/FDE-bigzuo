# P5 测试计划草稿

> **草稿**：最终基线、工具链、契约口径尚未拍板；本件仅草稿，不得声称测试已通过。

| 层 | 测什么 | 现有证据 | 还缺什么 | 状态 |
|---|---|---|---|---|
| 单测 | 7 个 Skill 纯函数、schema、边界与异常路径（《完整安排》337） | `backend/seed.go:13-66`、`backend/agent.go:175/470/762`；无 `*_test.go` | 7 Skill 单测套件、边界/异常用例；P2 `p2_db_test.go`、P3 `agent_test.go` 属他人分支已有、尚未合并 | A（设计）/ B、E（执行） |
| 契约 | 主 Agent + 4 子 Agent 输出符合 schema；委托单六项（《完整安排》338） | `contracts/` 4 份 schema；`backend/agent.go:1507 buildTriageResult` | schema 自动化校验、合法/非法/边界样例、六项断言；第 5 份契约与 P3 简化委托单口径未定 | A（模板）/ B、C、D/E |
| 集成 | 路由分支、并行、超时降级、安全插队、证据不足、模块不明（《完整安排》339） | `backend/main.go:26-38` 13 条 API；`backend/agent.go:1261 runPipeline`、`:712 runInHarness` | httptest 集成套件与降级/人工兜底断言；P2 SQLite、P3 委托校验属他人分支已有、尚未合并 | A / B、C、D、E |
| E2E | Playwright 走通 6 页面 + 人工确认 +「禁止关闭/禁止承诺」（《完整安排》340） | `frontend/src/pages/*.vue`；`Security.vue:16-25,52,62` | Playwright 配置与用例；需 P2 前端与后端合并 | A / B、C、D、E |
| 安全漏报回归 | ≥30 条安全与伪装安全样本 100% 命中安全路径或人工（《完整安排》341、507） | `backend/seed.go:163-207` 32 条；`backend/agent.go:1576-1639`；`backend/main.go:360` | `go test` 自动化与独立夹具、注入对抗套件 | A（目录）/ B、C |
| 验收 | 缺陷分级、回归清单、验收报告、CI 卡口（《完整安排》342、747） | 无 `docs/test/`、无 CI、无报告 | 全部验收产出 | A / B、C、D、E |
