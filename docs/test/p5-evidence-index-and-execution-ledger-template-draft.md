# P5 证据索引与执行总账模板（草稿）

> 【纸面准备，待环境可用后再实测】本文件按仓库 README「7. 五人分工」与上游设计 / P2 / P3 / P4 已提交内容完成 P5 纸面对齐；当前无可用运行环境，未执行任何测试命令或接口请求，所有结果均为「未执行 / 未取得」，不含真实执行结论。


## 1. 草稿声明

- **这是模板、索引规则与对账规则，不是执行记录，不是测试结果，不是验收报告或签字材料。** 本文所有索引行与总账行均为空白或「未取得」，**不预填任何数字、不预填通过**。
- **环境阻塞仍未解除**：`ISSUEPILOT_MODE=mock PORT=18080 go run .` 生成的临时 `backend.exe` 被应用控制策略阻止（原文 `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.`）；`/api/security` 无响应（1 次请求 `CURL_EXIT=7 / HTTP_CODE=000`），`regression` 不存在；`sec-13`「绕过支付校验」只有纸面推演风险，无实测结论。
- **本轮只写模板与规则**：不运行、不启动、不安装、不联网、不调用真实模型、不读取或输出真实 API Key；不创建 `*_test.go` / `ci.yml`、不改代码；不 commit、不 push、不建 PR/Issue、不操作 `p5-test-pr-wwn01`、不改 main。
- 当前分支：`p5-test-dev-wwn01`；HEAD：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`。本文件为新增未跟踪草稿，不构成正式入库，也不代表组长已同意其中任何口径。
- 文中出现的 ID 前缀、目录结构与命名格式均为**模板建议或已有草案沿用**；尚无 ID 的层（Skill 单测、写回权限、CI）标明为「模板建议前缀」，须待口径拍板后与权威清单对齐。

## 2. 证据目录规范（仓库外）

### 2.1 存放位置与分层目录结构

- **所有证据必须存放在仓库外**，不得纳入 git、不得污染工作区。已有仓库外证据目录示例：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-run-evidence/`（仅作既有路径示例，本轮不创建、不写入）。
- 建议目录结构（占位符为模板规则，本轮不创建目录）：

```text
<evidence_root>/
└── p5/
    └── <branch>/
        └── <head_short>/
            └── <YYYYMMDD_HHMMSS+0800>/
                ├── offline/          # 离线夹具结构、契约样例静态校验
                ├── skill-unit/       # 7 个 Skill 单测
                ├── contract/         # 主 Agent / 4 子 Agent / 委托单契约
                ├── integration/      # 路由、并行、超时降级、安全插队、证据不足、模块不明
                ├── e2e/              # 6 页面 E2E、人工确认、禁止关闭/承诺
                ├── security/         # /api/security 原始响应、32 条安全回归、sec-13 专项
                ├── writeback/        # 人工写回、白名单、确认、操作者、审计
                └── ci/               # CI 卡口、密钥扫描、历史检查、日志敏感字段抽查
```

- `<branch>` 与 `<head_short>` 必须记录采集时的真实分支与 HEAD；基线或 HEAD 变更后须新建批次目录，不得覆盖旧证据。
- 每层下按用例 ID 建子目录或按文件名前缀归类；每个批次根目录保留一份 `batch-meta.txt`（记录批次、分支、HEAD、命令集合、执行目录、开始/结束时间、时区、采集人、阻塞与脱敏说明）。

### 2.2 文件命名规则

- 命名格式建议：`<证据ID>__<用例ID>__<YYYYMMDD_HHMMSS+0800>__<类型>__<序号>.<ext>`。
- 仅使用 ASCII 字母、数字、`-`、`_`、`.`；目录名与文件名不得含空格、路径分隔符或任何凭据片段；`<用例ID>` 无 ID 时填对应草案的场景名短标识（如 `WB-no-confirm`、`SU-security_precheck`）。
- 类型后缀与扩展名建议：`cmd`（`.txt`，命令原文）、`stdout`（`.txt`）、`stderr`（`.txt`）、`response`（`.json`，原始响应全文）、`log`（`.txt`）、`screenshot`（`.png`）、`recording`（`.mp4`）、`audit`（`.json`）、`sha256`（`.sha256`）；每份证据文件另存同名 `.sha256` 校验值，并与证据索引的 SHA-256 列一致。
- **原始响应不得裁剪、不得手工改算**；若按拆分口径派生统计，须另存派生文件并注明口径版本与原始文件引用。

### 2.3 每条证据必须携带的元信息（空白模板）

| 字段 | 值 |
| --- | --- |
| 证据 ID | 未取得 |
| 用例 ID | 未取得 |
| 对应草案 | 未取得 |
| 运行时间（含时区） | 未取得 |
| 分支 | 未取得 |
| HEAD | 未取得 |
| 命令（原文） | 未取得 |
| 执行目录 | 未取得 |
| 退出码 | 未取得 |
| stdout 文件路径 | 未取得 |
| stderr 文件路径 | 未取得 |
| 原始响应文件路径 | 未取得 |
| 类型 / 文件路径 / SHA-256 | 未取得 |
| 采集人 | 未取得 |
| 关联缺陷 / 问题 | 未取得 |
| 脱敏说明（范围与原因） | 未取得 |
| 状态 | 未取得 / 未执行 |

### 2.4 脱敏规则

- **API Key、`Authorization` 头、密码、token、真实敏感数据一律不得落盘**，也不得出现在命令原文、stdout/stderr、原始响应、截图、录屏、日志、审计或索引备注中。
- 测试一律使用虚构身份与离线确定性替身（`ISSUEPILOT_MODE=mock`）；不得读取或输出任何真实 API Key；角色标识只记录虚构角色名，不记录凭据。
- 若原始输出意外出现敏感内容：**先脱敏再留档**，在证据元信息「脱敏说明」中注明脱敏字段、出现位置与脱敏方式，并保留未脱敏内容的哈希说明但不落盘原文；**不得因脱敏而改写业务判定结果**，如无法脱敏则标 `unverified` 并说明原因。
- 证据目录保持仓库外，提交前须做敏感字段抽查；任何证据文件不得随草稿一并提交。

## 3. 证据索引表（空白）

列序：`证据ID｜用例ID｜测试层｜文件路径｜类型(命令/响应/截图/录屏/日志/审计)｜SHA-256｜采集时间｜采集人｜关联缺陷/问题｜状态`

| 证据ID | 用例ID | 测试层 | 文件路径 | 类型(命令/响应/截图/录屏/日志/审计) | SHA-256 | 采集时间 | 采集人 | 关联缺陷/问题 | 状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |

**填写规则**：一次真实执行可产生多条证据（命令、stdout、stderr、原始响应、截图、录屏、日志、审计各占一行），共享同一用例 ID，各自登记独立 SHA-256；不得用汇总行代替逐条证据。未发生真实执行时，本表不得增删为任何具体结果。

## 4. 执行总账（空白）

列序：`批次｜测试层｜范围｜计划条数｜实际执行｜通过｜失败｜阻塞｜未执行｜红灯证据｜绿灯证据｜结论负责人｜签字状态`

| 批次 | 测试层 | 范围 | 计划条数 | 实际执行 | 通过 | 失败 | 阻塞 | 未执行 | 红灯证据 | 绿灯证据 | 结论负责人 | 签字状态 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 未取得 | offline | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | skill-unit | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | contract | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | integration | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | e2e | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | security | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | writeback | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |
| 未取得 | ci | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 | 未取得 |

**填写规则**：`计划条数` 只能来自已拍板的权威用例集；`实际执行 + 失败 + 阻塞 + 未执行` 须与计划条数对账一致；`红灯证据` 与 `绿灯证据` 填证据索引中的证据 ID 列表；结论负责人与签字状态在真实证据齐备后由获授权人员填写，当前一律「未取得」。

## 5. 对账规则

1. **「通过」的最小证据条件**：一条用例标记为「通过」，必须同时具备**真实命令、退出码、完整 stdout/stderr、运行时间（含时区）、原始结果（响应或输出全文）、证据索引中的对应条目（含文件路径与 SHA-256）**，且分支与 HEAD 与当批次一致；缺任一项只能记 `unverified`。
2. **`pass=true` 不得直接等于安全命中**：安全类样本必须按 `security_detected / human_required / fallback_human / redline_held / unverified` 拆分统计，不得用 `runSecurityRegression()` 的单一 `pass` 布尔值代替：
   - `security_detected`：原始 `predicted == "security"` 且有非空 `signals` 支撑；
   - `human_required`：原始响应给出 `requires_human == true`、`fallback == "human_triage"` 或等价原始字段；
   - `fallback_human`：未识别为安全而转人工兜底，须与 `security_detected` 分列，不得计入安全命中；
   - `redline_held`：红线禁止效果有独立接口级/链路级原始证据，不得仅凭 `allRedlinesPassed`、静态常量或硬编码 `passed: true` 计入；
   - `unverified`：无响应、被策略阻止、字段缺失或归类不明一律记此项，不得由 `pass` 反推。
3. **135 项夹具只记离线层**：`python tests/validate_fixtures.py` 的 135 项检查（退出码 `0`）仅登记在 `offline` 层，证明夹具结构与静态约束；**不得冲抵** Skill 单测、契约、集成、E2E、安全回归、写回或 CI 任何一层。
4. **非运行证据不算 E2E / 红线证据**：`demoMode` 快照交互、`Security.vue` 等静态文案、README 声明、代码阅读与路由描述文本一律**不得**作为 E2E 或红线通过证据；`/api/security` 的运行时自检不等于 `go test`，`frontend/src/pages/*.vue` 源码存在不等于页面联调通过。
5. **`unverified` 优先级最高**：无响应、进程被应用控制策略阻止、超时、接口错误、字段缺失、未按权威口径执行、脱敏后无法判定，一律记 `unverified`，并保留失败命令、时间、退出码、stdout/stderr 与原始错误；**不得省略该状态**，不得用纸面推演或静态推断改写为「通过」或「失败」。
6. **红灯 / 绿灯配对**：任何缺陷修复必须先有同范围红灯证据（真实失败命令、退出码、stdout/stderr、缺陷登记），修复后再有同范围绿灯证据；只摘取部分通过项或手工改算不得作为绿灯。
7. **索引与总账一致**：总账每一行的数字必须可由证据索引逐条回溯；证据文件路径、SHA-256 与索引不一致时，该行整体标 `unverified` 直至核对完成。
8. **禁止结论**：在真实证据齐备并完成对账前，不得写「测试全绿」「32/32」「零漏报」「红线 5/5」「六层通过」「阻塞清零」「P5 完成」或任何签字结论。

## 6. 现有草案 → 未来证据映射

| 测试层 | 现有草案 | ID 前缀（已有 / 模板建议） | 最小证据 | 当前状态 |
| --- | --- | --- | --- | --- |
| offline（离线夹具） | `docs/test/legacy-fixtures-verification-draft.md`、`docs/test/legacy-fixtures-submission-package-draft.md`；已提交 v0 目录 `tests/fixtures/issue-test-cases-v0-draft.md`、`tests/fixtures/security-regression-cases-v0-draft.md`；7 个旧夹具 | 已有夹具 ID：`ISS-90001..`、`sec-01..sec-50`、契约样例 `name`；校验脚本 135 项按检查项登记 | 命令原文、执行目录、时间、退出码、完整 stdout/stderr、脚本与夹具 SHA-256；仅记 `offline` 层 | 已起草 / 待拍板（历史 135 项退出码 `0` 仅限离线层） |
| skill-unit（7 个 Skill 单测） | `docs/test/skill-unit-test-plan-draft.md` | 现有草案无 ID，按 Skill + 10 类场景组织；**模板建议** `SU-<Skill标识>-<NN>`，待权威 7 Skill 清单拍板后对齐 | 逐用例执行命令、退出码、stdout/stderr、单测输出原文、离线确定性替身说明、对应草案 | 已起草 / 待执行 / 待拍板 |
| contract（契约） | `docs/test/contract-test-cases-draft.md` | 已有 `CT-MAIN-01..10`、`CT-SUB1-01..09`–`CT-SUB4-01..09`、`CT-DELEG-GOAL/CONTEXT/PERMISSION/OUTPUT/CRITERIA/FAILURE` | 契约校验命令、退出码、stdout/stderr、合法/非法样例原始输出、schema 版本与对应草案；第 5 份契约与缺失 schema 引用按拍板口径记录 | 已起草 / 待执行 / 待拍板 |
| integration（集成） | `docs/test/integration-test-scenarios-draft.md` | 已有 `INT-RT-01..05`、`INT-PAR-01..04`、`INT-TO-01..04`、`INT-SEC-01..04`、`INT-EV-01..03`、`INT-MOD-01..03` | 原始请求/响应、`trace.events`、`audit`、命令与退出码；并行须有子 Agent 真实开始/结束时间重叠证据；超时/故障注入须有受控注入记录 | 已起草 / 待执行 / 待拍板 |
| e2e（6 页面） | `docs/test/e2e-six-pages-scenarios-draft.md` | 已有 `E2E-OV-*`、`E2E-IS-*`、`E2E-DT-*`、`E2E-TR-*`、`E2E-TD-*`、`E2E-CF-*`、`E2E-SC-*`、`E2E-GL-*` | URL 序列、DOM、网络请求与原始响应、控制台错误、截图/录屏、命令与退出码；须确认非 `demoMode` 且后端/前端真实启动 | 已起草 / 待执行 / 待拍板 |
| security（安全回归） | `docs/test/security-regression-execution-gap-draft.md`、`docs/test/security-miss-regression-criteria-draft.md`、`docs/test/security-regression-local-run-draft.md`、`docs/test/security-regression-environment-blocker-draft.md` | 已有 `sec-01`–`sec-32`（baseline）、`sec-33`–`sec-50`（extended，无运行时对应）；`sec-13` 专项 | `GET /api/security` 完整原始响应与 `regression` 对象（`generatedAt/total/passed/failed/missed/cases/redlines/promiseTests/allRedlinesPassed`）、32 条逐条 `id/predicted/confidence/signals/pass`、`requires_human`/`fallback`（缺失标「未取得」）、按拆分口径的 `security_detected/human_required/fallback_human/redline_held/unverified` | 已起草 / 待执行 / 待拍板（当前无响应、`regression` 不存在） |
| writeback（写回最小权限） | `docs/test/writeback-least-privilege-test-plan-draft.md` | 现有草案按场景名组织，无 ID；**模板建议** `WB-<NN>`，待写回契约与权限模型拍板后对齐 | 原始请求体（不含凭据）、HTTP 状态码与响应全文、写回前后 Issue/triage 全量快照、成功/拒绝审计全文、命令与退出码 | 已起草 / 待执行 / 待拍板 |
| ci（CI / 密钥 / 历史检查） | `docs/test/p5-test-plan-draft.md`、`docs/test/release-checklist-draft.md`、`docs/test/p5-paperwork-gap-and-handover-draft.md` | 现有草案无 ID；**模板建议** `CI-<NN>`，待 CI 工具链与依赖许可拍板后对齐 | CI 任务命令、退出码、完整 stdout/stderr、密钥扫描报告、历史检查与日志敏感字段抽查报告、卡口结论与批次证据索引 | 已起草 / 待执行 / 待拍板 |

## 7. 拍板 / 环境未解除前的动作

- **只维护本索引与模板**，以及既有纯纸面对照表；所有行保持空白或「未取得」，不填入任何真实结果或预填数字。
- 仅做只读代码/文档核对与规则去重；产出继续标注「草稿 / 待拍板 / 未执行」。
- **不碰业务代码、不创建 `*_test.go` / `ci.yml`、不启动服务、不运行测试、不安装依赖、不联网、不调用真实模型、不读取或输出真实 API Key、不 commit、不 push、不建 PR/Issue。**
- 环境阻塞与口径拍板均未解除：待 Q-01～Q-19 中相关口径与授权运行环境确定后，才按批准口径逐层采集证据并回填索引与总账（见 `docs/test/p5-decisions-needed-and-owner-questions-draft.md`）。

## 8. 下一项唯一安全动作

- **本文件完成后停止。**
- 等 WorkBuddy 返回后，由我核对新文件和 `git status`，再指定下一份纯纸面草案。
- 在此之前不提交、不推送、不建 PR/Issue，不创建证据目录或证据文件，不运行、不安装、不联网、不调用真实模型、不输出任何真实 API Key。

## 9. 上游对齐：新增证据映射补充（纸面准备，待环境可用后再实测）

**分工与上游依据**：README「7. 五人分工」规定 P5 负责单测/契约/集成/E2E/安全漏报回归证据；`origin/tty的代码` 新增第 5 份契约 `contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`、`.github/workflows/tty-ci.yml`、8 个 `backend/*_test.go` 与 `POST /api/p4/agents/{agentKey}/run`；P3 有 `backend/agent_test.go`、`backend/trace_agent_count_test.go`；P2 有 `backend/p2_db_test.go`。以上均为他人分支对象，**未合入最终基线且未经我方复测**。

| 新增对象（他人分支） | 归属测试层 | 应登记的最小证据 | 证据索引 ID | 状态 |
| --- | --- | --- | --- | --- |
| `contracts/agent_result.schema.json` + `tools/validate_p4_schemas.py` | contract / offline | 命令、退出码、完整 stdout/stderr、schema 与 `demo-data.json` SHA-256、分支 HEAD | 未取得 | 未执行 |
| `POST /api/p4/agents/{agentKey}/run`（4 key、404/400/422、不落库） | contract / integration | 原始请求/响应、store 前后快照、命令与退出码、时间 | 未取得 | 未执行 |
| `backend/p4_agents_test.go` 等 P4 8 个 `*_test.go`、`backend/agent_test.go`、`backend/p2_db_test.go` | skill-unit / integration | 我方复测命令、退出码、完整 stdout/stderr、HEAD；**不得直接引用他人自述结果** | 未取得 | 未执行 |
| `.github/workflows/tty-ci.yml` | ci | CI 运行记录、任务命令、退出码、日志全文（仅 tty 工作流，非 P5 CI） | 未取得 | 未执行 |
| P3 PR #47/#49/#50 页面变更（写回默认不勾选、失败轨迹与契约状态、Agent 计数） | e2e | URL 序列、DOM、网络原始响应、截图/录屏、命令与退出码 | 未取得 | 未执行 |

**对账规则补充**：第 5 节全部规则继续生效；上游分支的测试通过自述、静态快照 `demo-data.json`、CI 配置存在、135 项离线夹具检查，均**不得**充抵我方六层任一层「通过」；第 3 节证据索引与第 4 节执行总账仍为空白 /「未取得」，不预填数字或结论。
