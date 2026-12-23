# P5 硬阻塞记录（待执行 / 待授权版 · 纯纸面草稿）

## 0. 声明与边界

- **这是如实记录环境硬阻塞的纯纸面草稿，不是缺陷关闭记录、不是测试结果、不是验收或签字材料。**
- 当前分支 `p5-test-dev-wwn01`，HEAD `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`。
- **不关闭、不绕过、不弱化应用控制策略；不复制程序到别的路径碰运气；不安装、不联网、不启动服务、不运行测试、不调用真实模型、不读取或输出真实 API Key、不提交、不推送、不建 PR/Issue。**

## 1. 阻塞事实（保存真实错误原文）

| 项目 | 事实 |
| --- | --- |
| PATH 中 `go` | `go version` 不在 PATH，退出码 `127` |
| 既有工具链 | 工作区 `.tools/go/bin/go.exe` 为 `go1.24.4 windows/amd64`（退出码 `0`），先前已存在，**本轮未安装、未改动** |
| 失败命令 | `ISSUEPILOT_MODE=mock PORT=18080 go run .`（在 `backend/` 目录执行，仅做过一次离线实测） |
| 真实 stderr 原文 | `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.` |
| 接口探测结果 | 1 次 `curl /api/security`：`CURL_EXIT=7`、`HTTP_CODE=000`，未生成响应文件 |
| 接口状态 | `/api/security` **无响应**；`regression` 对象**不存在**；`sec-13`「绕过支付校验」只有纸面推演风险，无实测结论 |
| 既有离线证据边界 | `python tests/validate_fixtures.py` 曾退出码 `0`、135 项检查通过，仅限夹具结构与静态约束，**不冲抵任何运行层证据** |

## 2. 影响范围

| 受影响层 | 具体影响 |
| --- | --- |
| skill-unit | 无法编译/执行 Go 单测，7 个 Skill 权威清单亦未拍板 |
| contract | 无法运行可执行契约校验；4/5 份契约口径待 Q-05 |
| integration | 无法启动 Go 服务与执行 `runPipeline` / 受控故障注入 |
| e2e | 无法启动前后端服务与浏览器走通 7 条路由；无 Playwright 配置与环境授权 |
| security | 无法取得 `GET /api/security` 原始 `regression`，32 条基线、5 红线与 `sec-13` 全为 `unverified` |
| writeback | 无法执行 `POST /api/issues/{id}/approve` 与拒绝审计接口级断言 |
| ci | 无授权运行环境、无 CI 配置与依赖许可，卡口与密钥扫描未执行 |
| 缺陷红/绿灯 | 无真实红灯命令、退出码、stdout/stderr，FIX-01～FIX-03 仅文本草稿，无法配对绿灯 |

## 3. 当前处置与禁止动作

- 仅保存既有真实错误原文与单次探测结果，并登记于 `p5-progress-and-blockers-draft.md`、`security-regression-environment-blocker-draft.md`、`p5-defect-log-and-red-green-closure-template-draft.md` 第 6 节与本文。
- **禁止**：关闭或更改应用控制策略、把编译产物复制到其他目录重试、以管理员方式强行绕过、改用未经授权的工具链、把 `demoMode` 快照或静态文案当作运行结果、把 `unverified` 改写为「通过 / 失败」。
- 本轮只做仓库外备份与纸面收口材料，**未重新执行任何 Go 命令或接口请求**（上述失败命令为先前已保存的真实实测记录）。

## 4. 解除条件（须管理员与组长）

| 条件 | 依据 |
| --- | --- |
| 由设备管理员按合规流程放行本地编译程序执行，或提供已获授权的执行环境（具备相应权限的机器或受控测试环境） | `security-regression-environment-blocker-draft.md:48-51`、Q-15 |
| 组长明确「谁提供、在哪运行、谁批准」，并给出可执行的 `go test` 与前端/浏览器工具链口径 | Q-15、Q-18 |
| 组长与管理员批准所需测试依赖清单（`jsonschema`、Playwright 等）及是否纳入 CI | Q-09、Q-18 |
| 组长拍板最终基线（Q-01）及 Q-02～Q-19 中与各层相关的权威口径 | `p5-independent-execution-closure-table-draft.md` |

## 5. 状态

- **阻塞状态：未解除（当前硬阻塞）。**
- 解除前所有测试项状态保持「未执行 / unverified」；不得写「测试全绿」「32/32」「零漏报」「红线 5/5」「六层通过」「阻塞清零」「P5 完成」或任何签字结论。
