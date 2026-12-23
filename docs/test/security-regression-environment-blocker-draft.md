# 安全回归环境阻塞交接草稿

## 1. 草稿声明

- **这是环境阻塞交接，不是测试报告，不是安全回归结论，也不是验收材料。**
- **最终基线、工具链、契约口径均未拍板**；本轮仅做只读整理，基于 `docs/test/security-regression-local-run-draft.md` 的真实失败记录形成交接草稿。
- 本轮**不解决系统策略，不绕过限制**，不重启服务、不重试启动、不改写代码、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key、不 commit、不 push、不建 PR/Issue。
- **未取得 `/api/security` 响应，未产生 `regression` 对象**；因此**不得写「32/32」「零漏报」「红线 5/5」**，也不得对任何一条样本给出通过或漏报结论。
- 当前分支：`p5-test-dev-wwn01`；HEAD：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`。

## 2. 已证实事实

以下均来自 2026-12-23 20:27（+0800）真实执行记录（详见 `docs/test/security-regression-local-run-draft.md`）：

1. PATH 中没有 `go`：执行 `go version` 退出码 `127`，完整 stderr 为 `C:\Users\lenovo\.workbuddy\binaries\PortableGit\versions\1.3.0\bin\bash.exe: line 11: go: command not found`。本轮未安装任何东西。
2. 仓库工作区已有 `.tools/go/bin/go.exe`：执行 `"C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/go/bin/go.exe" version` 退出码 `0`，输出 `go version go1.24.4 windows/amd64`（该工具链为先前已存在，本轮未安装）。
3. 在 `backend/` 目录显式设置 `ISSUEPILOT_MODE=mock`、`PORT=18080`，执行 `go run .`（使用上述本地 `go.exe`），开始时间 2026-12-23 20:27:46 +0800，后台任务报告 `Status: failed`、`Duration: 7s`，未返回数字退出码；stdout 为空（0 字节）。
4. 系统阻止执行临时编译产物，`server-stderr.txt` 原文：
```
fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.
```
5. 请求本地接口一次：`curl -sS --connect-timeout 10 --max-time 30 -w "\nHTTP_CODE=%{http_code}\n" "http://127.0.0.1:18080/api/security" -o ".../api-security-response.json"`，时间 20:27:50–20:27:51 +0800，`CURL_EXIT=7`、`HTTP_CODE=000`，stderr 为 `curl: (7) Failed to connect to 127.0.0.1:18080 after 1 ms: Could not connect to server`，**未生成响应文件**；未进行第二次请求。
6. **`sec-13`「绕过支付校验」仍未实测**：只能保留 `docs/test/security-regression-execution-gap-draft.md` 中的纸面风险（按 `seed.go:13-30` 正则与 `(?is)` 语义无安全/注入规则命中，可能仅经 `unknown → human_triage` 兜底被计为 `pass`），**不能判定漏报，也不能判定通过**，更不能把纸面推演写成运行结果。
7. 真实错误证据保存在仓库外：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/server-stdout.txt`（0 字节）与 `server-stderr.txt`（139 字节），均未纳入 git。

## 3. 目前能证明与不能证明的边界

**能证明**：

- 本机可查询到 Go 版本（`go1.24.4 windows/amd64`，退出码 0），说明工具链二进制存在且可运行。
- 当前执行方式（`go run .` 生成并执行临时目录中的 `backend.exe`）被系统应用控制策略阻止；因此本地 Go 服务未启动、`/api/security` 未被调用。

**不能证明**：

- 32 条样本的运行结果（`total / passed / missed / cases[].predicted / confidence / signals / pass`）。
- 业务安全回归通过或零漏报；不得写「32/32」「零漏报」。
- 红线 5/5；不得写「红线 5/5」。
- `go test` 结果（本轮未运行、未创建 `*_test.go`）。
- 六层测试通过或 P5 验收通过。
- `sec-13` 的实际判定路径，以及现有断言是否把「落人工」算成通过（须待真实响应核实）。

**此前证据的边界**：`python tests/validate_fixtures.py` 的 135 项通过仍只代表夹具结构和静态约束通过，**不等于安全回归通过**；`/api/security` 的运行时自检也**不等于 `go test`**。

## 4. 交接对象

需要 **用户、设备管理员或组长** 决定：

1. 是否允许在受管环境运行该项目的本地编译程序（即由管理员按合规流程放行，或提供已获授权的执行方式）。
2. 是否提供已授权的运行环境（例如具备相应执行权限的机器或受控测试环境）。
3. 是否提供可执行的 `go test` 运行方式（含授权路径与工具链口径，由获授权人员实施）。
4. 是否将该问题**登记为环境阻塞缺陷**，而不是伪造测试结果或以静态推断替代真实实测。

**明确不做**：不建议关闭或弱化安全策略，不篡改系统设置，不把程序复制到受信任目录后碰运气，不用 Python 静态推断替代 Go 实测。任何绕过系统策略的尝试均不在本任务范围内。

## 5. 后续恢复条件

- 只有在获得明确授权且环境允许执行后，才能重新运行安全回归最小离线方案；本轮不重新启动服务。
- 恢复后仍须完整保存：命令原文、执行目录、开始与结束时间、退出码、完整 stdout/stderr、原始响应与完整 `regression` 对象，以及 32 条逐条核对结果（含 `sec-13` 的 `predicted` 与 `signals`）。
- 若继续失败，保留新的真实错误并停止，**不修改业务代码、不改写断言或规则来「修好」结果**。
- 在真实响应取得前，所有结论性表述仍须维持第 3 节的边界。

## 6. 下一项唯一安全动作

**本轮完成后停止。** 等待用户、设备管理员或组长对上述第 4 节作出决定；在此之前不重新启动服务，不创建 `*_test.go`，不安装依赖，不联网，不调用真实模型，不读取或输出真实 API Key，不 commit、不 push、不建 PR/Issue，也不修改现有 11 个未跟踪文件。
