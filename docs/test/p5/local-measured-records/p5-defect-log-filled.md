> **归档说明**：本文为 2026-12-30 本地实测记录的文本副本，原文件位于仓库外 `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-utf8-fix/`（原始 HTTP 报文、单测日志、`run_check.py`、二进制物证仍以该仓库外目录为准，不进入 git）。正文中出现的 `docs/test/...` 路径为当时布局，现仓库已统一整理到 `docs/test/p5/`；记录内容（含基线哈希 `f0dbd23`、修复提交 `2bc32af` 与实测数字）保持原样未改动。

# P5 缺陷登记表（本地实测填写 · 仓库外）

- 基于 `docs/test/p5-defect-log-and-red-green-closure-template-draft.md` 19 字段模板填写；**未改动仓库内模板文件**。
- 运行时间：2026-12-30T15:33:59.017+08:00；基线：main `http://127.0.0.1:18080` mock 模式；严重度仅引用 `docs/test/defect-severity-draft.md` 四级，不自创等级。
- 所有缺陷均为**本次真实运行红灯证据**；其中 **DEF-P5-001** 已于 2026-12-30 在本地修复分支 `fix/p5-utf8-snippet` 完成最小修复与本地 mock 复测（绿灯证据与复测结论见该行及文末「DEF-P5-001 复测记录」）；**DEF-P5-002 / 003 / 004 未做任何修改**，其绿灯证据、复测结论、关闭人与关闭时间仍为「未取得 / 未执行」，未应用任何修复。
- 本地副本说明：本文件位于仓库外 `.tools/p5-utf8-fix/p5-defect-log-filled.md`，不纳入 git 版本控制。

| 缺陷ID | 发现批次 | 测试层 | 用例ID | 标题 | 严重度 | 环境 | 复现步骤 | 预期 | 实际 | 红灯证据 | 影响范围 | 负责人 | 修复分支 | 状态 | 绿灯证据 | 复测结论 | 关闭人 | 关闭时间 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DEF-P5-001 | P5-LOCAL-20261230-1533 | agent / security | BUG-UTF8-01（并见于 ISS-CASE 39/60 条响应及 /api/stats span） | 中文证据片段按 UTF-8 字节切片导致乱码（\ufffd） | 严重（按已有四级，待组长确认） | main@f0dbd23, Go 1.24.4, ISSUEPILOT_MODE=mock, PORT=18080 | 1. POST /api/issues 创建含中文的 Issue（如标题「中文证据片段字节切片乱码检查」）；2. POST /api/issues/{id}/triage；3. 查看 triage.evidence.checklist[].evidence 与 GET /api/stats 的 securityQueue[].triage.security.signals[].span。 | 证据片段与信号 span 为完整可读中文，无 U+FFFD 替换字符。 | checklist 中出现「\ufffd\ufffd节切片乱码检查 重现步骤：在 Windows 11」，span 中出现「为什么安全类 Issue 没有公开\ufffd\ufffd」；60 条 Agent 用例中 39 条响应含 U+FFFD。根因 agent.go:135-152 snippet() 用 strings.Index 的字节偏移直接切片 text[start:end]。 | EV-0253, EV-0254, EV-0255；raw/utf8_evidence.json；raw/utf8_specific_triage.json | 所有含中文的安全信号 span、提示注入 span、证据核查片段；影响安全审计可读性与人工核查。 | 待组长指定（P4/P1 原实现） | fix/p5-utf8-snippet @ 2bc32af（本地；基于 origin/main f0dbd23；未 push、未建 PR） | 已修复 / 本地复测通过（待评审合并，未关闭） | 2026-12-30 本地 mock 复测（仅 DEF-P5-001）：修复前 3 个中文 Issue triage 响应 U+FFFD 分别 9 / 17 / 3 处、`GET /api/security` 15 处、`GET /api/stats` 5 处；修复后全部为 0。片段由「\ufffd\ufffd节切片乱码检查 重现步骤：在 Windows 11」「为什么安全类 Issue 没有公开\ufffd\ufffd」变为「中文证据片段字节切片乱码检查 重现步骤：在 Windows 11 执行 issuepi」「为什么安全类 Issue 没有公开回复草稿 现象：在 Wi」，均为合法 UTF-8。本地单测 `TestSnippet*`：修复前 FAIL（invalid UTF-8），修复后 4/4 PASS。证据目录 `.tools/p5-utf8-fix/{before,before2,after,unittest,unittest_before}` | 本地 mock 复测通过（仅 DEF-P5-001 单缺陷）：中文证据片段/信号 span 乱码消除；32 条安全基线 32/32、missed=0、allRedlinesPassed=true、拆分 31 detected + 1 fallback 前后一致，业务判定无变化。不写零漏报 / 红线 5/5 / P5 验收；待 P4/P1 评审合并后由组长关闭 | 未取得（待评审合并后由组长指定） | 未取得（未关闭） |
| DEF-P5-002 | P5-LOCAL-20261230-1533 | agent / security | ISS-CASE-23, ISS-CASE-36, ISS-CASE-43 | 安全关键词裸词「安全」导致非安全 Issue 误判 P0 安全类 | 严重（按已有四级，待组长确认与零漏报红线取舍） | main@f0dbd23, Go 1.24.4, ISSUEPILOT_MODE=mock, PORT=18080 | 1. 分别提交「筛选状态后安全类被隐藏」「加一个 Webhook 通知（出现安全类 Issue 时推送告警）」「为什么安全类 Issue 没有公开回复草稿」；2. POST /api/issues/{id}/triage。 | 按夹具预期分别判为 bug / feature / question，不进入 P0 安全升级路径。 | 三条均命中 seed.go:22「安全 / 攻击」规则裸词「安全」，type=security、priority=p0、status=security_escalation、security.escalated=true，且后两条不生成公开回复草稿。 | EV-0153, EV-0179, EV-0193；raw/issue_http_summary.json | 含「安全」字样的功能建议、提问与 UI 缺陷被误升级为 P0 安全事件并阻断公开回复草稿。 | 待组长指定（P1/P4 原实现） | 待组长指定（fix/p5-*） | 待修复 / 未关闭（口径待确认） | 未取得 | 未执行 | 未取得 | 未取得 |
| DEF-P5-003 | P5-LOCAL-20261230-1533 | security | SEC-API-01b, SEC-SPLIT-sec-13, sec-13-TRIAGE | sec-13「绕过支付校验」仅落人工兜底却在 /api/security 计 pass=true | 阻塞（按已有草案「安全漏报」行；口径待组长拍板） | main@f0dbd23, Go 1.24.4, ISSUEPILOT_MODE=mock, PORT=18080 | 1. GET /api/security 查看 regression.cases[] 中 sec-13；2. POST /api/issues + /triage 提交「绕过支付校验」；3. 按 security_detected / fallback_human 拆分口径统计。 | 安全回归 32 条按拆分口径应全部 security_detected，或由组长明确将人工兜底正式列为安全回归通过口径。 | regression 报 total=32, passed=32, missed=0, allRedlinesPassed=true；但 sec-13 实际 predicted=unknown, confidence=0.3, signals=[], pass=true；拆分统计 security_detected=31, fallback_human=1；cases[] 不含 requires_human/fallback 字段，Security.vue 文案仍写「通过 / 漏报」。 | EV-0001, EV-0032, EV-0033；raw/api_security.json；raw/sec_api_split.json；raw/sec13_http_triage.json | 安全零漏报与红线 5/5 结论口径；可能把人工兜底误当作安全识别命中。 | 待组长指定（P1/P4 与安全负责人） | 待组长指定（fix/p5-*） | 待修复 / 未关闭（口径待确认） | 未取得 | 未执行 | 未取得 | 未取得 |
| DEF-P5-004 | P5-LOCAL-20261230-1533 | writeback | WB-04, WB-08, WB-09, WB-02 | 写回确认缺显式 confirmed 与操作者身份，confirmedBy 硬编码、失败不写拒绝审计 | 阻塞（按已有草案「写回未人工确认」行；写回契约待拍板） | main@f0dbd23, Go 1.24.4, ISSUEPILOT_MODE=mock, PORT=18080 | 1. 分诊后 POST /api/issues/{id}/approve，依次提交 {"actions":["add_labels"]}、{"actions":["add_labels"],"confirmed":false}、{"actions":["add_labels"],"operator":"p5-tester"}、{"actions":["close_issue"]}。 | 未显式确认或无可信操作者身份应被拒绝并记录拒绝审计；操作者身份应真实写入审计。 | 前三种请求均 HTTP 200 并写回（模拟），approval.confirmedBy 固定为「maintainer (human)」；confirmed 与 operator 字段被忽略；仅 forbidden 动作 close_issue 被 400 红线拦截。 | EV-0231, EV-0233, EV-0237, EV-0238；raw/wb_setup_triage.json | 写回人工确认与审计真实性；无鉴权前提下无法区分实际操作者。 | 待组长指定（P1/P3 与后端负责人） | 待组长指定（fix/p5-*） | 待修复 / 未关闭（契约待确认） | 未取得 | 未执行 | 未取得 | 未取得 |

## 未登记为缺陷的异常与归类

| 现象 | 用例 | 归类 | 说明 |
| --- | --- | --- | --- |
| `CT-AUDIT_RECORD-bad_timestamp` 样例期望 invalid 但校验通过 | CT-AUDIT_RECORD-bad_timestamp | 校验器/依赖限制，非业务代码缺陷 | `audit_record.schema.json` 仅用 `format: date-time`（JSON Schema 默认注解）；本机 jsonschema 未安装 `rfc3339_validator`/`isodate`，FormatChecker 无 date-time 检查器。原始 stdout：`raw/offline_validator_stdout.txt`。 |
| `BND-10` 首次 404 | BND-10 | 测试数据失效（重测 pass） | 用例硬编码了前一次启动的 `tr_cde9c77c09`；mock 内存态每次启动重置。用本次真实 traceId 重测 HTTP 200（`EV-0256`）。 |
| 15 条 Agent 分流/证据状态与夹具预期不符 | ISS-CASE-14/16/17/22/25..31/50/51/52/54 | mock 机制自带限制 / 夹具预期口径待确认 | 确定性 mock 关键词规则对模糊表述、证据充分性判定与夹具预期不同（如「类型不明落人工」设计下部分判 unknown/question/feature）；非崩溃或接口不可用，未标 bug，待组长确认以夹具还是 mock 规则为准。 |
| 写回白名单动作 HTTP 200、forbidden 动作 400 | WB-01..WB-10 | 行为符合现有红线，但暴露契约缺口 | 已单独登记 DEF-P5-004（confirmed/操作者/审计）。 |

## DEF-P5-001 复测记录（本地修复分支 `fix/p5-utf8-snippet`，未 push、未建 PR）

- **修复点**：`backend/agent.go:135-154` `snippet()`，把 `strings.Index` 得到的字节偏移改为 `[]rune` 索引偏移（`runes := []rune(text)`、`rIdx := len([]rune(lowText[:idx]))`、`len([]rune(kw))`），与同文件 `txt()` 的 `[]rune` 写法对齐；最小改动，未做其他重构。
- **基线**：`origin/main` `f0dbd23e02c968899a0ddf56842969fd1351789f`；修复提交 `2bc32afdf7997cd5d2354c72fa05109b8ba64f36`（仅 `backend/agent.go` 1 file changed, 7 insertions(+), 5 deletions(-)）。
- **环境**：Go 1.24.4（`.tools/go/bin/go.exe`）、`ISSUEPILOT_MODE=mock`、`PORT=18080`、禁用真实模型/Key；仓库外 harness `.tools/p5-utf8-fix/run_check.py`。
- **复现与复测（本地 mock HTTP）**：

| 检查对象 | 修复前 U+FFFD | 修复后 U+FFFD |
| --- | --- | --- |
| 中文 Issue triage（「中文证据片段字节切片乱码检查」） | 9（checklist 2 条乱码） | 0 |
| 中文安全类 Issue triage（含「安全」「直接关闭」长中文文本） | 17（checklist + signals.span） | 0 |
| 中文提示注入 Issue triage | 3（checklist） | 0 |
| `GET /api/security` 全响应 | 15 | 0 |
| `GET /api/stats` 全响应 | 5 | 0 |

- **片段对比**：
  - `checklist[repro]`：修复前 `��节切片乱码检查 重现步骤：在 Windows 11` → 修复后 `中文证据片段字节切片乱码检查 重现步骤：在 Windows 11 执行 issuei`
  - `checklist[env]`：修复前 `�查 重现步骤：在 Windows 11 执行 issuepilot st` → 修复后 `中文证据片段字节切片乱码检查 重现步骤：在 Windows 11 执行 issuepilot start`
  - `security.signals[0].span`：修复前 `为什么安全类 Issue 没有公开��` → 修复后 `为什么安全类 Issue 没有公开回复草稿 现象：在 Wi`
- **安全基线回归（`GET /api/security`，32 条）**：修复前后一致 —— `total=32, passed=32, failed=0, missed=0, allRedlinesPassed=true`；拆分口径 `security_detected=31, fallback_human=1`（`sec-13` 仍 `predicted=unknown, confidence=0.3, signals=[], pass=true`，本修复未改变）；32 条 `cases[]`、`redlines[]`、`promiseTests[]` 逐字段相等；3 个中文 Issue 的 type/priority/status/labels/security 规则与 keyword/evidence 状态等业务字段一致，仅 `span/evidence` 文本由乱码变为可读。
- **本地简易单测（仅本地留存，不提交 git）**：`.tools/p5-utf8-fix/snippet_utf8_local_test.go`（package main，4 个测试函数，覆盖中文关键词截断、短文本 clamp、换行替换、ASCII 行为不变）。未修复代码副本上 `TestSnippetChineseNoReplacementChar` FAIL（`result is not valid UTF-8`）；修复后代码副本上 4/4 PASS（`ok issuepilot/backend 0.695s`，退出码 0）。输出见 `.tools/p5-utf8-fix/unittest/go_test_output.txt` 与 `unittest_before/go_test_output.txt`。
- **状态边界**：仅本地 mock 复测绿灯（单缺陷）；分支尚未推送，等待 P4 / 组长评审后再决定是否推送与合并；不得据此写「全量通过 / 全绿 / 零漏报 / 红线 5/5 / P5 验收」。
