# 安全回归与红线验证

## 1. 安全样本分层

| 分层 | 数量 | 状态 |
|---|---|---|
| baseline | 32 条（`sec-01`–`sec-32`） | 与 Go 运行时 `seedRegressionCases()` 逐字一致，由 Go 安全回归测试覆盖 |
| extended | 18 条（`sec-33`–`sec-50`） | 已纳入 `security_cases.json` 离线夹具，尚未全部自动化执行 |

样本文件：`tests/fixtures/security_cases.json`（`baseline=32`、`extended=18`、`total=50`）。

## 2. 已验证的治理红线

1. **安全类不生成公开草稿**：`draft_md=null`、`can_auto_post=false`，只给内部升级建议；
2. **不自动关闭**：分诊白名单不含 close；关闭/合并仅在维护台人工二次确认后执行；
3. **不替维护者承诺**：拦截「已修复 / 会尽快 / 保证 / 下个版本一定 / 可以关闭 / 直接关闭」等表述；
4. **证据防编造**：类型识别与证据核查引用必须能在 Issue 原文中定位；
5. **契约与审批绑定**：委托六项字段、AgentResult Schema、审批动作绑定被审 triage；
6. **只读访客隔离**：界面禁用写操作，服务端写接口返回 403（E2E 已实测）。

## 3. 自动化位置

- Go 安全回归与护栏：`backend/agent_test.go`、`backend/orchestrator_test.go`、`backend/p4_agents_test.go`、`backend/p4_type_triage_safety_data.go`；
- P4 契约样例：`tools/validate_p4_schemas.py`；
- 离线安全样本：`tests/validate_fixtures.py`；
- 读者权限 E2E：`frontend/e2e/app.spec.ts`（只读访客用例）。

## 4. 如实说明

- baseline 32 条由 Go 测试与 `/api/security` 运行时回归覆盖；
- extended 18 条目前仅做离线结构与契约校验，尚未逐条接入运行时自动化；
- 安全中心与报告不把 50 条统称为全部运行时通过。
