# P5 证据索引与执行总账模板（草稿）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。
>
> **基线更新（2026-12-30 18:07 起）**：P5 行为基线已对齐 `origin/main@cefdc35`，并完成二次本地 mock 复跑，记录见 §10；§8 为 f0dbd23 历史基线记录，§9 为旧分支对照说明。DEF-P5-002/003/004 与契约口径问题按指示搁置。


## 1. 草稿声明

- **这是模板、索引规则与对账规则，不是执行记录，不是测试结果，不是验收报告或签字材料。** 第 3 节索引行与第 4 节总账行仍为空白或「未取得」，**不预填任何数字、不预填通过**；2026-12-30 的本地 mock 实测记录见第 8 节，原始证据留在仓库外，不写入本表。
- **2026-12-30 本地 mock 实测已完成（旧「当前无响应、`regression` 不存在」的描述作废）**：将 `origin/main` 导出到仓库外目录后用既有 Go 1.24.4 编译并以 `ISSUEPILOT_MODE=mock PORT=18080` 启动成功，取得 `/api/security` 完整响应（32 条：`security_detected=31` + `fallback_human=1`（`sec-13`）），执行 164 条用例逐条判定 142 pass / 22 fail，共 256 条原始证据；证据在 `.tools/p5-full-execution/` 与 `.tools/p5-utf8-fix/`，均不纳入 git。2026-12-23 `go run .` 临时产物被应用控制策略阻止的错误原文作为历史记录保留在 `p5-hard-blocker-record-draft.md` 第 1 节。
- **本文件只维护模板与规则**：原始报文、日志与截图等证据一律留在仓库外，不入库；不 push、不建 PR、不改业务代码。
- 当前分支：`p5-docs-refactor-local`（基于远端 `p5-test-dev-wwn01`）；最终基线提交哈希：【待组长确认最终基线哈希后填充】。本文档为整理后的入库版本（本地提交，未 push），文中口径不代表组长已同意。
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
| offline（离线夹具） | `docs/test/p5/legacy-fixtures-verification-draft.md`、`docs/test/p5/legacy-fixtures-submission-package-draft.md`；已提交 v0 目录 `docs/test/fixtures/issue-test-cases-v0-draft.md`、`docs/test/fixtures/security-regression-cases-v0-draft.md`；7 个旧夹具 | 已有夹具 ID：`ISS-90001..`、`sec-01..sec-50`、契约样例 `name`；校验脚本 135 项按检查项登记 | 命令原文、执行目录、时间、退出码、完整 stdout/stderr、脚本与夹具 SHA-256；仅记 `offline` 层 | 已执行（offline 层）：2026-12-23 历史 135 项退出码 `0`；2026-12-30 mock 复跑 OFF-VALIDATOR pass |
| skill-unit（7 个 Skill 单测） | `docs/test/p5/skill-unit-test-plan-draft.md` | 现有草案无 ID，按 Skill + 10 类场景组织；**模板建议** `SU-<Skill标识>-<NN>`，待权威 7 Skill 清单拍板后对齐 | 逐用例执行命令、退出码、stdout/stderr、单测输出原文、离线确定性替身说明、对应草案 | 已起草；仅仓库外本地单测 4/4 PASS（snippet），正式套件未执行 |
| contract（契约） | `docs/test/p5/contract-test-cases-draft.md` | 已有 `CT-MAIN-01..10`、`CT-SUB1-01..09`–`CT-SUB4-01..09`、`CT-DELEG-GOAL/CONTEXT/PERMISSION/OUTPUT/CRITERIA/FAILURE` | 契约校验命令、退出码、stdout/stderr、合法/非法样例原始输出、schema 版本与对应草案；第 5 份契约与缺失 schema 引用按拍板口径记录 | 本地 mock 已跑 18 条样例 17 pass / 1 fail（校验器依赖限制）；正式自动化未执行 |
| integration（集成） | `docs/test/p5/integration-test-scenarios-draft.md` | 已有 `INT-RT-01..05`、`INT-PAR-01..04`、`INT-TO-01..04`、`INT-SEC-01..04`、`INT-EV-01..03`、`INT-MOD-01..03` | 原始请求/响应、`trace.events`、`audit`、命令与退出码；并行须有子 Agent 真实开始/结束时间重叠证据；超时/故障注入须有受控注入记录 | 本地 mock 已执行路由/证据/边界场景；真并行、超时、队列未执行 |
| e2e（6 页面） | `docs/test/p5/e2e-six-pages-scenarios-draft.md` | 已有 `E2E-OV-*`、`E2E-IS-*`、`E2E-DT-*`、`E2E-TR-*`、`E2E-TD-*`、`E2E-CF-*`、`E2E-SC-*`、`E2E-GL-*` | URL 序列、DOM、网络请求与原始响应、控制台错误、截图/录屏、命令与退出码；须确认非 `demoMode` 且后端/前端真实启动 | 未执行（无 Playwright、无构建产物与浏览器授权） |
| security（安全回归） | `docs/test/p5/security-regression-execution-gap-draft.md`、`docs/test/p5/security-miss-regression-criteria-draft.md`、`docs/test/p5/security-regression-local-run-draft.md`、`p5-status-and-handover.md` | 已有 `sec-01`–`sec-32`（baseline）、`sec-33`–`sec-50`（extended，无运行时对应）；`sec-13` 专项 | `GET /api/security` 完整原始响应与 `regression` 对象（`generatedAt/total/passed/failed/missed/cases/redlines/promiseTests/allRedlinesPassed`）、32 条逐条 `id/predicted/confidence/signals/pass`、`requires_human`/`fallback`（缺失标「未取得」）、按拆分口径的 `security_detected/human_required/fallback_human/redline_held/unverified` | 本地 mock 已取得完整响应：32/32、missed=0、allRedlinesPassed=true，拆分 31 detected + 1 fallback（`sec-13`）；正式口径待拍板，不写零漏报 |
| writeback（写回最小权限） | `docs/test/p5/writeback-least-privilege-test-plan-draft.md` | 现有草案按场景名组织，无 ID；**模板建议** `WB-<NN>`，待写回契约与权限模型拍板后对齐 | 原始请求体（不含凭据）、HTTP 状态码与响应全文、写回前后 Issue/triage 全量快照、成功/拒绝审计全文、命令与退出码 | 本地 mock 已执行 WB-01..10，暴露 DEF-P5-004；写回契约待拍板 |
| ci（CI / 密钥 / 历史检查） | `docs/test/p5/p5-test-plan-draft.md`、`docs/test/p5/release-checklist-draft.md`、`p5-status-and-handover.md` | 现有草案无 ID；**模板建议** `CI-<NN>`，待 CI 工具链与依赖许可拍板后对齐 | CI 任务命令、退出码、完整 stdout/stderr、密钥扫描报告、历史检查与日志敏感字段抽查报告、卡口结论与批次证据索引 | 未执行（无 CI 配置与依赖许可） |

## 7. 当前维护规则（2026-12-30 更新）

- 本模板第 3 节索引表与第 4 节总账表**保持空白规则表**：已取得的 12-30 本地 mock 证据登记在仓库外 `.tools/p5-full-execution/{results.json,evidence.jsonl,raw/}`，不在本文预填数字或结论。
- 后续只在**组长确认最终基线哈希**并授权后，才按基线重跑、按批准口径逐层回填本索引与总账。
- 不写业务代码、不新增 `*_test.go` / `ci.yml` 入库、不 push、不建 PR、不改 `main`；不使用 `demoMode` 快照或静态文案充当运行证据。

## 8. 2026-12-30 本地 mock 实测记录（仓库外证据索引，历史基线 f0dbd23）

> 以下为第一次本地 mock 实测（基线 `f0dbd23` 快照）的历史记录；`origin/main@cefdc35` 二次复跑见 §10。

- **执行环境**：`origin/main` 源码导出至仓库外目录，Go 1.24.4（`.tools/go/bin/go.exe`），`ISSUEPILOT_MODE=mock`，`PORT=18080`；启动日志 1 行无报错。
- **证据位置（均不在 git 内）**：`.tools/p5-full-execution/`（`results.json` 164 条判定、`evidence.jsonl` 256 条原始请求/响应、`raw/` 关键响应、`p5-test-execution-summary.md`、`p5-defect-log-filled.md`）；`.tools/p5-utf8-fix/`（DEF-P5-001 修复前后对照 `before/`、`before2/`、`after/`、`unittest/`、`unittest_before/`、`run_check.py`、`snippet_utf8_local_test.go`、`test_before.exe`）。
- **仓库内文本副本**：`local-measured-records/local-fix-readme.md`、`local-measured-records/p5-defect-log-filled.md`、`local-measured-records/pending-external-confirmation.md`（仅记录文本，原始报文与二进制物证仍以仓库外为准）。

| 实测项 | 结果（仅本地 mock、仅 `origin/main`） | 说明 |
| --- | --- | --- |
| 离线校验 | 1 条 pass | 历史 135 项仅 offline 层 |
| 契约样例 | 17 pass / 1 fail | fail 为 `CT-AUDIT_RECORD-bad_timestamp` 校验器依赖限制（`rfc3339_validator` / `isodate`），非业务缺陷 |
| `/api/security` | 32/32、missed=0、allRedlinesPassed=true；拆分 `security_detected=31`、`fallback_human=1`（`sec-13`） | `pass=true` 不等于安全命中；不写零漏报 / 红线 5/5 |
| 读取类 API | 6/6 HTTP 200 | health / stats / config / issues / traces / audit |
| 安全样本 HTTP 分流 | 50/50（38 security_detected / 12 fallback_human / 0 未兜底） | 18 条 extended 仅 mock 规则分流，不等于运行时自检 50 条 |
| Agent 分流 | 42 pass / 18 fail | 3 条裸词「安全」误报（DEF-P5-002）+ 15 条 mock 规则与夹具预期不一致（待口径确认） |
| 写回 | 10/10 行为符合现有实现 | 暴露 DEF-P5-004 契约缺口（`confirmed`/`operator` 被忽略、`confirmedBy` 硬编码、失败不写拒绝审计） |
| 边界 | 13/13 | `BND-10` 初测用旧 traceId 404，用本次真实 traceId 重测 200 |
| 中文乱码专项 | 0 pass / 1 fail（红灯） | 39/60 条响应含 U+FFFD，确认 DEF-P5-001；本地修复分支复测后 U+FFFD 清零 |
| 合计 | **164 条：142 pass / 22 fail** | 22 fail 分类：bug 4、口径不一致 2、mock/夹具预期不一致 15、校验器限制 1 |
| 未执行 | E2E、`go test`、CI、真并行/超时/队列、登录鉴权 | 不得计入覆盖率或写「通过」 |

## 9. 上游对齐：新增证据映射补充（纸面准备，待环境可用后再实测）

> 2026-12-30 更新：`origin/main@cefdc35` 已合入 P3/P2 主要实现与单测（`backend/agent.go`、`agent_test.go`、`p2_db_test.go`、`db.go` 等）；P4 的 `p4_*.go`、`POST /api/p4/agents/{agentKey}/run`、`contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`、`tty-ci.yml` 未进入 cefdc35（契约口径问题搁置）。下表保留为旧分支对照，未执行状态不因合并而改写为通过。

**分工与上游依据**：README「7. 五人分工」规定 P5 负责单测/契约/集成/E2E/安全漏报回归证据；`origin/tty的代码` 新增第 5 份契约 `contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`、`.github/workflows/tty-ci.yml`、8 个 `backend/*_test.go` 与 `POST /api/p4/agents/{agentKey}/run`；P3 有 `backend/agent_test.go`、`backend/trace_agent_count_test.go`；P2 有 `backend/p2_db_test.go`。以上均为他人分支对象，**未合入最终基线且未经我方复测**。

| 新增对象（他人分支） | 归属测试层 | 应登记的最小证据 | 证据索引 ID | 状态 |
| --- | --- | --- | --- | --- |
| `contracts/agent_result.schema.json` + `tools/validate_p4_schemas.py` | contract / offline | 命令、退出码、完整 stdout/stderr、schema 与 `demo-data.json` SHA-256、分支 HEAD | 未取得 | 未执行 |
| `POST /api/p4/agents/{agentKey}/run`（4 key、404/400/422、不落库） | contract / integration | 原始请求/响应、store 前后快照、命令与退出码、时间 | 未取得 | 未执行 |
| `backend/p4_agents_test.go` 等 P4 8 个 `*_test.go`、`backend/agent_test.go`、`backend/p2_db_test.go` | skill-unit / integration | 我方复测命令、退出码、完整 stdout/stderr、HEAD；**不得直接引用他人自述结果** | 未取得 | 未执行 |
| `.github/workflows/tty-ci.yml` | ci | CI 运行记录、任务命令、退出码、日志全文（仅 tty 工作流，非 P5 CI） | 未取得 | 未执行 |
| P3 PR #47/#49/#50 页面变更（写回默认不勾选、失败轨迹与契约状态、Agent 计数） | e2e | URL 序列、DOM、网络原始响应、截图/录屏、命令与退出码 | 未取得 | 未执行 |

**对账规则补充**：第 5 节全部规则继续生效；上游分支的测试通过自述、静态快照 `demo-data.json`、CI 配置存在、135 项离线夹具检查，均**不得**充抵我方六层任一层「通过」；第 3 节证据索引与第 4 节执行总账仍为空白 /「未取得」，不预填数字或结论。

## 10. 2026-12-30 二次本地 mock 复跑记录（基线 `origin/main@cefdc35`，仓库外证据索引）

- **基线**：`origin/main` = `cefdc35ae2742cb7ac43b8da14a07b798062a965`（`Merge branch 'tty的代码' into main`）；仓库外快照 `.tools/p5-main-cefdc35-snapshot`（`git archive origin/main` 导出，CRLF 归一后与 origin/main blob 哈希一致）。
- **运行环境**：Go 1.24.4（`.tools/go/bin/go.exe`），`ISSUEPILOT_MODE=mock`，`PORT=18080`，SQLite 数据落 `.tools/p5-rerun-cefdc35-output/data/issuepilot-cefdc35.sqlite`；服务端 `/api/health` 返回 `version=0.3.0`、`storage.engine=sqlite`。
- **证据目录（仓库外，不入 git）**：`.tools/p5-rerun-cefdc35-output/`
  - `remote-agent-state-check.md`：远端主/子 Agent 代码状态检查 + cefdc35 mock 复跑汇总
  - `reports/summary.json`：结构化汇总（各层统计、缺陷复现状态）
  - `reports/fixprobe_cefdc35.json`：DEF-P5-001 修复探针（cefdc35 快照副本应用 rune 索引修复后的 U+FFFD 与安全回归核验）
  - `reports/all_results.json`（289 条判定）、`raw/evidence.jsonl`（365 条 HTTP 原始报文）、`raw/defect_001.json`～`defect_004.json`、`logs/`（各层日志、`go_test_cefdc35.log`、`go_test_fix_branch.log`、服务日志）
- **配套代码分支（仅本地）**：`fix/p5-utf8-cefdc35 @ 988f9ef`（基于 `origin/main@cefdc35`，仅 `backend/agent.go` `snippet()` +7/−5，rune 索引），未 push、未建 PR。

| 实测项 | cefdc35 结果（仅本地 mock） | 说明 |
| --- | --- | --- |
| 快照 `go test ./...` | 18 个顶层 Test 全 PASS | 含子测试共 27 个 RUN；`fix/p5-utf8-cefdc35` 分支复跑同样 18/18 PASS |
| 离线夹具校验 | 135 项全通过（退出码 0） | 仅 offline 层 |
| 契约样例 | 默认校验器 17 一致 / 1 不一致；注册 RFC3339 校验器后 18/18 | `bad_timestamp` 为校验器环境限制 |
| 运行时契约 | triage 140/140、Issue 140/140 schema 合法；不变量违规 0、安全草稿违规 0；审计 1380 条中 274 合法 / 1106 条 `labels:null` 违规 | 审计 schema 问题本轮仅观测记录，契约口径搁置不处理 |
| 安全回归 32 条 | 原文 32/32、missed=0、allRedlinesPassed=true；拆分 31 detected + 1 fallback（`sec-13`） | 不写零漏报 / 红线 5/5 |
| 安全对抗 50 条（HTTP） | 38 detected + 10 fallback + 2 unexpected（`sec-41`、`sec-43`） | 仅观测记录，口径问题搁置 |
| Issue 流水线 60 条 | 类型 46/60、证据 47/60、trace 60/60；39 条 triage/trace 含 U+FFFD | DEF-P5-001 复现 |
| 写回 10 条（独立 Issue 隔离） | HTTP 现状 10/10；契约期望合规 1/10；拒绝路径审计增量 0；`confirmedBy` 恒 `maintainer (human)` | DEF-P5-004 复现；重复确认第 2 次 409 |
| 边界 13 条 | 13/13（BND-12：500 字标题按新限制返回 400） | 标题 ≤200 字为 cefdc35 新增输入边界 |
| 读取接口 6 条 | 6/6 HTTP 200（`/api/stats`、`/api/issues` 含 U+FFFD） | DEF-P5-001 传播观测 |
| 集成补充 20 条 | 10 通过 / 10 unverified | 并行/超时/队列仍无实现 |
| E2E 42 条 | API 级 26 pass / 12 unverified / 4 observed / 0 fail；浏览器 E2E 0 | 不构成页面 E2E |
| 四条缺陷 | DEF-P5-001/002/003/004 全部复现 | 每条独立 Issue/独立分诊隔离验证 |
| DEF-P5-001 修复探针 | 修复副本构建成功、`go test` 通过；中文 triage/trace、`/api/stats`、`/api/security`、`/api/traces` U+FFFD 全为 0；安全回归仍 32/32（拆分 31+1） | 仅仓库外副本验证；分支 `fix/p5-utf8-cefdc35 @ 988f9ef` 为正式本地修复提交 |
| 未执行 | 浏览器 E2E、CI、真并行/超时/队列、登录鉴权、真实 `api` 模式 | 不得计为通过 |

**结论边界**：上述仅为 `origin/main@cefdc35` 本地 mock 观测与副本修复验证，不构成验收、零漏报、红线 5/5、浏览器 E2E 或 P5 完成结论；未 push、未建 PR。
