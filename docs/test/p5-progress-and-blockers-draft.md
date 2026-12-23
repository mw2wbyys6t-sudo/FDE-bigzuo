# P5 当前进度与阻塞总账（草稿）

## 1. 草稿声明

- **这不是验收报告，不是签字材料，不是测试通过结论。** 最终基线、工具链与契约口径均未拍板。
- 本轮新建前的 **12 个未跟踪文件**（以及本文件）均仍是**待审草稿或证据**，不等于正式入库，不构成 P5 测试基线。
- 当前分支：`p5-test-dev-wwn01`；**P5 唯一本地提交仍为 `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`**（`docs (test): add P5 first-batch planning drafts`，仅含 5 份计划类草稿）；**未 push、未建 PR/Issue**，未操作 `p5-test-pr-wwn01`，未直接改 main。
- 本轮只依据当前真实记录整理，不运行服务、不运行测试、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key，不补造任何结果。

## 2. 已完成的真实事项

1. **第一批 5 份计划类草稿已形成本地提交**：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`，`5 files changed, 115 insertions(+)`，文件为 `docs/test/p5-test-plan-draft.md`、`docs/test/defect-severity-draft.md`、`docs/test/release-checklist-draft.md`、`tests/fixtures/issue-test-cases-v0-draft.md`、`tests/fixtures/security-regression-cases-v0-draft.md`。
2. **7 个旧夹具与验证记录已完成只读核对和待审说明**：`docs/test/legacy-fixtures-verification-draft.md` 记录运行基线、真实证据、静态核对、红线与凭据扫描、7 个文件运行前后 SHA-256；`docs/test/legacy-fixtures-submission-package-draft.md` 给出 8 个候选文件与下一份候选文件的待审提交包说明（拟用提交信息 `test: add offline fixture validation package draft`，未执行）。
3. **`python tests/validate_fixtures.py` 曾真实退出码 `0`、135 项检查通过**：2026-12-23 20:18:31 +0800，耗时 0.692 秒，`Python 3.13.14`，脚本 SHA-256 `25504669bac5e92d70d97c6f7f8c39ab1e1a20ace77059be1ffc51e917173557`，stdout 为「P5 夹具校验：135 项检查 | 契约 4 份 | 契约样例 18 条 | Issue 用例 60 条 | 安全对抗样例 50 条 / PASS：全部通过」，stderr 为空。**该结果仅限离线结构与静态约束**，不代表业务安全回归或验收通过。
4. **32 条基线样本与 `seed.go` 标题、正文逐字一致**：`backend/seed.go:163-207` 的 32 条与 `tests/fixtures/security_cases.json` 中 `group=baseline` 的 `sec-01`–`sec-32` 逐字比对 0 处差异；已提交 v0 目录 32 行标题与 `seed.go:165-196` 一一对应。
5. **已完成安全回归执行缺口分析**：`docs/test/security-regression-execution-gap-draft.md` 逐条对照 32 条，明确执行链路（`GET /api/security` → `handleSecurity` → `runSecurityRegression` → `classifyIssueMock`）、最小离线执行方案、必跑命令与接口、必留证据和正式化风险；纸面推演发现 `sec-13`「绕过支付校验」未命中安全/注入规则，可能仅经 `unknown → human_triage` 兜底被计为 `pass`。
6. **已真实确认本地 Go 工具链为 `go1.24.4 windows/amd64`**：PATH 中 `go version` 退出码 `127`（`go: command not found`）；工作区已有 `.tools/go/bin/go.exe`，执行 `version` 退出码 `0`，输出 `go version go1.24.4 windows/amd64`，本轮及上轮均未安装任何依赖。
7. **已形成启动失败与环境阻塞记录**：`docs/test/security-regression-local-run-draft.md` 保存完整命令、目录、时间、退出码、stdout/stderr 与真实错误；`docs/test/security-regression-environment-blocker-draft.md` 形成环境阻塞交接草稿。

## 3. 当前硬阻塞

- `go run .`（`ISSUEPILOT_MODE=mock`、`PORT=18080`）生成的临时 `backend.exe` 被系统应用控制策略阻止，原文：
  `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.`
- **`/api/security` 未取得响应，`regression` 对象不存在**：仅请求本地接口 1 次，`CURL_EXIT=7`、`HTTP_CODE=000`，未生成响应文件；后台任务 `Status: failed`、`Duration: 7s`，stdout 为空。
- **`sec-13` 只有纸面风险，没有实测结论**：不能判定漏报，也不能判定通过，亦不能判定现有断言是否把「落人工」算成通过。
- **明确禁止的绕过行为**：不得重试绕过策略、不得关闭或弱化安全设置、不得篡改系统设置、不得把程序复制到其他目录碰运气、不得用 Python 静态推断代替 Go 实测。

## 4. P5 未完成事项清单（逐项均不得标完成）

| # | 未完成事项 | 状态 |
| --- | --- | --- |
| 1 | 7 个 Skill 单测 | 未执行 |
| 2 | 主 Agent、4 个子 Agent 与委托单六项契约测试 | 未执行 |
| 3 | 路由、并行、超时降级、安全插队、证据不足、模块不明集成测试 | 未执行 |
| 4 | 6 页面 Playwright E2E、人工确认、禁止关闭、禁止承诺 | 未执行 |
| 5 | 至少 30 条安全漏报回归的真实执行 | 未执行（32 条基线亦无实测响应） |
| 6 | CI、密钥扫描、历史检查、日志敏感字段抽查 | 未执行 |
| 7 | 写回最小权限测试：未确认被拒、越权被拒、审计留痕 | 未执行 |
| 8 | `ci.yml`、`fix/p5-*` 最小补丁、先红灯后绿灯 | 未创建、未执行 |
| 9 | 离线全量测试、阻塞清零、验收报告与签字 | 未执行、未签字 |

## 5. 待组长或相关人员拍板

1. 最终基线（以哪条分支/提交作为 P5 测试基线）。
2. Go + Vue 或其他工具链口径。
3. 契约是 4 份还是 5 份（仓库现有 `contracts/*.schema.json` 为 4 份，文档称 5 份）。
4. delegation 字段和失败口径。
5. 60 条与 30 条 Issue 的关系（`issue_cases.json` 60 条与已提交 v0 目录 30 条）。
6. 50 条与 32 条安全样本的关系（`security_cases.json` 32 基线 + 18 扩展、运行时自检 32 条、v0 目录 32 条）。
7. 是否允许 `jsonschema` 进入 CI。
8. 7 个旧夹具保留、重做或废弃（上一轮结论仍为「仍不能决定」）。
9. 已提交 5 份草稿是否推送及后续 PR 流程。
10. 授权运行环境或合规放行（解决当前应用控制策略阻塞）。

## 6. 当前禁止结论

- **不写**：测试全绿、32/32、零漏报、红线 5/5、六层通过、阻塞清零、P5 完成或验收通过。
- **不把** 135 项静态夹具检查、代码阅读、接口设计或运行时自检代码存在，写成测试通过。
- `python tests/validate_fixtures.py` 的 135 项通过 = 离线夹具结构与静态约束通过；`/api/security` 的运行时自检 ≠ `go test`。在没有真实响应前，一切回归数字均无实测支撑。

## 7. 下一项唯一安全动作

- **本轮完成后停止。** 不启动服务、不创建 `*_test.go`、不改 Go 代码、不 commit、不 push、不建 PR/Issue、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key。
- 后续只等待用户明确选择：**继续做哪一项纯纸面 P5 材料**，或**等待环境与口径决定**。
