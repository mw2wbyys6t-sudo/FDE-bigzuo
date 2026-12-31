# 安全回归最小离线实测记录（草稿 · 启动失败中止）

> **历史记录说明**：本文是 2026-12-23 20:27 本地 `go run .` 失败的历史执行记录（原文与错误码保留不改）。2026-12-30 采用「导出 `origin/main` 至仓库外目录 + 显式编译后启动」方式已成功在本地 mock 取得 `/api/security` 响应与 164 条判定，见 `p5-evidence-index-and-execution-ledger-template-draft.md` 第 8 节与 `local-measured-records/`；本文结论仅适用于 2026-12-23 那次执行，不代表当前状态。


## 1. 草稿声明与结论边界

- **最终基线、工具链、契约口径均未拍板**；本件仅记录本轮（2026-12-23 20:27 +0800）真实执行过程与错误，不是测试报告，不是验收结论。
- 严格按 `docs/test/p5/security-regression-execution-gap-draft.md` 第 5、6、7 节执行；**因 Go 服务启动失败，按第 9 条保存真实错误并立即停止，未重试启动、未改写代码、未安装依赖、未联网、未调用真实 LLM、未读取或输出任何真实 API Key、未 commit/push/建 PR/Issue**。
- 当前分支：`p5-test-dev-wwn01`；HEAD：【待组长确认最终基线哈希后填充】。
- **本轮未取得 `GET /api/security` 响应，未产生 `regression` 对象，因此不得写「32/32 通过」「零漏报」「红线 5/5」**，也不能对 32 条样本或 `sec-13` 给出任何实测结论。
- `python tests/validate_fixtures.py` 此前的 135 项通过仅证明夹具离线结构校验通过，**不等于安全回归通过**；`/api/security` 的运行时自检**不等于 `go test`**。

## 2. 步骤 1：`go version`（PATH 中不可用）

- 执行命令：`go version`
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo`
- 开始时间：2026-12-23 20:27:32 +0800
- 结束时间：2026-12-23 20:27:32 +0800
- 退出码：`127`
- 完整 stdout：（空）
- 完整 stderr：
```
C:\Users\lenovo\.workbuddy\binaries\PortableGit\versions\1.3.0\bin\bash.exe: line 11: go: command not found
```

按第 2 条，Go 不在 PATH 时不得安装；经只读查找，工作区 `.tools/go/bin/go.exe` 已存在本地 Go 工具链（预先下载，本轮未安装任何东西），改用该可执行文件继续检查版本。

## 3. 步骤 1b：本地已有 Go 工具链版本检查

- 执行命令：`"C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/go/bin/go.exe" version`
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo`
- 开始时间：2026-12-23 20:27:39 +0800
- 结束时间：2026-12-23 20:27:40 +0800
- 退出码：`0`
- 完整 stdout：
```
go version go1.24.4 windows/amd64
```
- 完整 stderr：（空）

## 4. 步骤 3：以 `ISSUEPILOT_MODE=mock` 启动 Go 服务（失败）

- 执行命令：
```
mkdir -p "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence" && echo "SERVER_START=$(date '+%Y-%m-%d %H:%M:%S %z')" && cd "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo/backend" && env ISSUEPILOT_MODE=mock PORT=18080 "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/go/bin/go.exe" run . > "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/server-stdout.txt" 2> "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/server-stderr.txt"
```
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo/backend`
- 环境变量：`ISSUEPILOT_MODE=mock`、`PORT=18080`（本地回环访问 `127.0.0.1:18080`）
- 开始时间：2026-12-23 20:27:46 +0800（`SERVER_START` 输出）
- 结束时间：2026-12-23 20:27:53 +0800 左右（后台任务报告 Duration: 7s，Status: failed）
- 退出码：后台任务仅返回 `Status: failed`、`Duration: 7s`，**未返回具体数字退出码**；未重试启动。
- 完整 stdout（`server-stdout.txt`）：（空，0 字节）
- 完整 stderr（`server-stderr.txt`）：
```
fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.
```

失败性质：`go run .` 已编译生成 `backend.exe`，但操作系统应用控制策略阻止执行该临时编译产物；**未发生端口冲突、未产生服务日志、未加载业务代码逻辑**。按第 9 条，保存真实错误并停止，不改写代码、不更换输出路径重试。

## 5. 步骤 4：`GET /api/security` 请求（连接失败）

- 执行命令：
```
cd "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo" && echo "REQ_START=$(date '+%Y-%m-%d %H:%M:%S %z')" && curl -sS --connect-timeout 10 --max-time 30 -w "\nHTTP_CODE=%{http_code}\n" "http://127.0.0.1:18080/api/security" -o "C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/api-security-response.json"; echo "CURL_EXIT=$?"; echo "REQ_END=$(date '+%Y-%m-%d %H:%M:%S %z')"
```
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo`
- 开始时间：2026-12-23 20:27:50 +0800
- 结束时间：2026-12-23 20:27:51 +0800
- 退出码：`CURL_EXIT=7`，`HTTP_CODE=000`
- 完整 stdout：
```
REQ_START=2026-12-23 20:27:50 +0800
HTTP_CODE=000
CURL_EXIT=7
REQ_END=2026-12-23 20:27:51 +0800
--- SERVER STDOUT ---
--- SERVER STDERR ---
--- RESPONSE SIZE ---
```
- 完整 stderr：
```
curl: (7) Failed to connect to 127.0.0.1:18080 after 1 ms: Could not connect to server
wc: 'C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/api-security-response.json': No such file or directory
```
（末尾 `wc` 报错为同一命令中检查响应文件大小所致，因未生成响应文件。）
- 请求次数：**1 次**，未进行第二次重试。

## 6. 原始响应与完整 `regression` 对象

- 原始响应文件：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/api-security-response.json` —— **未生成**（连接失败，HTTP_CODE=000）。
- 完整 `regression` 对象：**未取得**。
- 保存的真实证据文件（均在仓库外，未纳入 git）：
  - `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/server-stdout.txt`（0 字节）
  - `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/server-stderr.txt`（139 字节，内容见第 4 节）

## 7. 32 条逐条核对与 `sec-13` 重点核实

- **`total / passed / missed / redlines / promiseTests / allRedlinesPassed`：全部未取得**，无响应可核对。
- **32 条 `id / predicted / confidence / signals / pass`：全部未取得**，逐条核对无法进行；`sec-01`–`sec-32` 无实测记录。
- **`sec-13`「绕过支付校验」重点核实：未能实测核实**。仅保留 `docs/test/p5/security-regression-execution-gap-draft.md` 中的纸面推演（按 `seed.go:13-30` 正则与 `(?is)` 语义，无安全/注入规则命中，可能仅经 `unknown → human_triage` 兜底被计为 `pass`）；该推演**不是运行结果**，不能据此判定 `sec-13` 实际 `predicted`、`signals` 或 `pass`。
- 因无响应，不得写「32/32 通过」「零漏报」「红线 5/5」，也不得写「已把落人工算成通过」或「未把落人工算成通过」的实测结论。

## 8. 本轮文件变更与合规状态

- 新增文件（未跟踪）：`docs/test/p5/security-regression-local-run-draft.md`（本文件）。
- 未修改任何已有文件；未修改 Go 业务代码；未创建 `*_test.go`；未安装依赖；未联网；未调用真实 LLM；未读取、复制或输出任何真实 API Key；未 commit、未 push、未建 PR/Issue。
- 仓库外证据目录 `.tools/p5-run-evidence/` 仅保存启动 stdout/stderr 两个文本文件，不属于仓库内容。

## 9. 下一项唯一安全动作

**本轮到此停止。** 阻塞点是环境层面的应用控制策略：`An Application Control policy has blocked this file.`（阻止执行 `go run` 生成的临时 `backend.exe`）。在获得明确授权解决该执行策略（或由用户指定可执行的本地 Go 二进制/运行方式）之前，不再重试启动、不改写代码、不安装任何东西，也不以 Python 静态推断替代真实运行结果。
