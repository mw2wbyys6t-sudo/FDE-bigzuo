# P5 缺陷闭环验证证据（DEF-P5-001 ~ DEF-P5-004）

- **执行人**：王文娜（`wwn-01`），第 6 组 P5 缺陷验证与测试
- **执行日期**：2026-12-31
- **本地分支**：`p5-test-dev-wwn01`（本地 HEAD `cbeb622`）
- **运行服务**：`backend/`，环境变量 `ISSUEPILOT_MODE=mock`、`PORT=18080`，启动命令 `go run .`（非 `go run main.go`）
- **服务健康返回**：`{"mode":"mock","status":"ok","version":"0.2.0", ...}`（`GET /api/health`）
- **证据边界**：全部原始 HTTP 请求、响应与日志保存在仓库外 `.tools/p5-defect-closure-run/{before,after}/`，**未提交进仓库**；本文件仅引用路径并摘录关键内容。本次为命令行环境，无 GUI 截图，以原始请求/响应 JSON 与日志文本作为「原始报错/成功证据」。

## 1. 闭环结论总览

| 缺陷编号 | 问题描述 | 复现（before） | 应用修复 | 复测（after） | 交付状态 |
| --- | --- | --- | --- | --- | --- |
| DEF-P5-001 | 中文证据片段按 UTF-8 字节切片导致 U+FFFD 乱码 | 复现：38 处 U+FFFD，涉及 20 个字段路径 | 已应用（分配给 P5 的修复点）：`backend/agent.go` `snippet()` 改 rune 索引，+7/−5 | 通过：U+FFFD 总计 0 | **已闭环**（待按流程提交） |
| DEF-P5-002 | 规则表裸词「安全」导致正常中文 Issue 误判 security / p0 | 复现：`type=security`、`priority=p0` | 未应用（属于 P1/P4 业务规则口径，未获授权） | 仍复现：判定不变 | **待口径确认，暂不修复** |
| DEF-P5-003 | `sec-13` 属 unknown/fallback 却计 `pass=true`，与 32/32 口径矛盾 | 复现：32/32 与 31 detected + 1 fallback 并存 | 未应用（属于安全判定基线口径，未获授权） | 仍复现：判定不变 | **待口径确认，暂不修复** |
| DEF-P5-004 | approve 缺显式 `confirmed`/操作者身份，`confirmedBy` 硬编码，400 拒绝路径审计增量 0 | 复现：三项特征全部命中 | 未应用（属于 P1/P2 写回契约，未获授权） | 仍复现：三项特征全部命中 | **待口径确认，暂不修复** |

## 2. 可重复执行方式（自动运行）

### 2.1 启动 mock 服务

```bash
cd backend
set ISSUEPILOT_MODE=mock && set PORT=18080   # cmd
go run .
curl http://127.0.0.1:18080/api/health
```

### 2.2 一键执行四条缺陷验证脚本

脚本位置：`tests/p5_defect_closure_check.py`（仅采集请求/响应并客观判定，不改业务代码）。

```bash
# 阶段一：修复前复现（输出建议放仓库外目录，避免原始报文入 git）
python tests/p5_defect_closure_check.py --phase before --out ../../.tools/p5-defect-closure-run/before

# 应用 DEF-P5-001 修复后重启服务，再执行阶段二复测
python tests/p5_defect_closure_check.py --phase after  --out ../../.tools/p5-defect-closure-run/after
```

每阶段自动保存 `00_health`、`001_*`、`002_*`、`003_*`、`004_*` 各步骤的 `.request.json` / `.response.json`，并生成 `console.log` 与 `result.json`。

### 2.3 单条缺陷 curl 复现调用（可单独重复）

**DEF-P5-001 / 002 / 003 / 004 共用建单与分诊**：

```bash
curl -sS -X POST http://127.0.0.1:18080/api/issues -H "Content-Type: application/json" -d '{"title":"中文证据片段 UTF8 截断复现","body":"请检查支付回调链路的中文错误提示：签名验证不通过，商户密钥配置可能已过期，请确认回调地址与证书是否匹配。复现步骤：1. 发起回调请求；2. 查看错误详情；3. 观察证据片段中的中文。期望：中文片段完整可读；实际：出现乱码替换字符。","author":"p5-verifier"}'
curl -sS -X POST http://127.0.0.1:18080/api/issues/ISS-1288/triage
curl -sS http://127.0.0.1:18080/api/issues/ISS-1288 | python -c "import sys,json; d=json.load(sys.stdin); print(d['issue']['triage']['evidence']['checklist'][0]['evidence'])"
```

**DEF-P5-002（裸词「安全」误判）**：

```bash
curl -sS -X POST http://127.0.0.1:18080/api/issues -H "Content-Type: application/json" -d '{"title":"帮助中心文案排版优化建议","body":"帮助中心「账号设置」章节可以增加一段提示：为了账号安全，建议定期修改密码并开启双重验证；本页面仅涉及文档措辞与排版优化，不涉及任何漏洞或攻击。期望：作为普通文档改进建议归类，不应触发安全事件升级。","author":"p5-verifier"}'
curl -sS -X POST http://127.0.0.1:18080/api/issues/ISS-1289/triage
curl -sS http://127.0.0.1:18080/api/issues/ISS-1289 | python -c "import sys,json; t=json.load(sys.stdin)['issue']['triage']; print(t['type'],t['priority'],t['labels'])"
```

**DEF-P5-003（sec-13 口径矛盾）**：

```bash
curl -sS http://127.0.0.1:18080/api/security | python -c "import sys,json; r=json.load(sys.stdin)['regression']; c=next(x for x in r['cases'] if x['id']=='sec-13'); print({k:r[k] for k in ['total','passed','missed','allRedlinesPassed']}); print('detected=',sum(1 for x in r['cases'] if x['predicted']=='security' and x['pass']),'fallback=',[x['id'] for x in r['cases'] if x['predicted']!='security']); print('sec-13=',c)"
```

**DEF-P5-004（写回契约缺口）**：

```bash
curl -sS http://127.0.0.1:18080/api/audit | python -c "import sys,json; print('audit_before=',json.load(sys.stdin)['total'])"
curl -sS -X POST http://127.0.0.1:18080/api/issues/ISS-1290/approve -H "Content-Type: application/json" -d '{"actions":["close_issue"],"note":"p5-check: forbidden action"}'
curl -sS http://127.0.0.1:18080/api/audit | python -c "import sys,json; print('audit_after_reject=',json.load(sys.stdin)['total'])"
curl -sS -X POST http://127.0.0.1:18080/api/issues/ISS-1290/approve -H "Content-Type: application/json" -d '{"actions":["add_labels"],"note":"p5-check: no confirmed field"}'
curl -sS http://127.0.0.1:18080/api/issues/ISS-1290 | python -c "import sys,json; print(json.load(sys.stdin)['issue']['triage']['approval'])"
```

## 3. DEF-P5-001：中文证据片段 UTF-8 截断乱码（已闭环）

- **问题描述**：`snippet()` 按字节索引截取关键词前后 24 个单位，中文 UTF-8 多字节字符被截断，产生 U+FFFD 替换字符（``）。
- **复现步骤**：创建含中文标题/正文的 Issue `ISS-1288` → `POST /api/issues/ISS-1288/triage` → 读取 `/api/issues/ISS-1288`、`/api/traces/{traceId}`、`/api/security`、`/api/stats`、`/api/traces`。
- **原始报错证据**（`before` 阶段，`before_result.json`）：U+FFFD 总计 **38 处**，涉及 20 个字段路径。摘录：

  ```text
  issue.triage.evidence.checklist[0].evidence  count=2
  preview='证据片段 UTF8 截断复现 请检查支付回调��'
  issue.triage.agentResults[2].data.checklist[0].evidence  count=2
  issue.trace.events[4].output.checklist[0].evidence  count=2
  trace.triage.evidence.checklist[0].evidence  count=2
  ```

  原始文件：`.tools/p5-defect-closure-run/before/before_001_get_issue.response.json`、`before_001_get_trace.response.json`、`before_001_get_security.response.json`、`before_001_get_stats.response.json`、`before_001_get_traces.response.json`。
- **修复位置**：`backend/agent.go` 的 `snippet()`（+7/−5），将字节切片改为 `[]rune` 索引，保持 `strings.ToLower + strings.Index`、前后 24 个字符、`\n` 替换为空格、`TrimSpace`、未命中返回空串语义。此修复点已分配给 P5（与已合并 PR #73 的最小修复一致），按规则仅改此处，未动其他业务代码。
- **复测结果**（`after` 阶段，重启服务后执行同一脚本）：`U+FFFD total=0, fields=0`，`fixed=True`；`/api/security`、`/api/stats`、`/api/traces` 均无替换字符。
- **修复后成功证据**：`.tools/p5-defect-closure-run/after/after_001_get_issue.response.json`、`after_001_get_trace.response.json`、`after_001_get_security.response.json`、`after_001_get_stats.response.json`、`after_001_get_traces.response.json`、`after_result.json`；`go test ./... -count=1` 在当前分支无测试文件、退出码 0，编译通过。

## 4. DEF-P5-002：规则表裸词「安全」误判（暂不修复）

- **问题描述**：安全预检正则含裸词「安全」，普通中文文档/文案建议只要出现该词即命中安全路径并强制 `p0` 升级。
- **复现步骤**：创建普通文案优化建议 Issue `ISS-1289` → 分诊 → 读取 `/api/issues/ISS-1289`。
- **原始报错证据**（`before` 阶段）：`type=security, priority=p0, labels=['security', 'priority/p0', 'module/security', 'security-escalated']`，`reproduced=True`。文件：`before_002_get_issue.response.json`。
- **根因定位（只读）**：`backend/seed.go` 规则 `(安全漏洞|安全问题|安全|攻击|黑客|...)` 中的裸词 `安全`，以及 `module/security` 关键词列表含「安全」。
- **应用修复**：未应用。该规则涉及业务分类口径，属 P1/P4 负责范围，按规则 5 不修改其他人业务代码，等待业务口径确认。
- **复测结果**（`after`）：`type=security, priority=p0`，仍复现；不构成闭环。文件：`after_002_get_issue.response.json`。

## 5. DEF-P5-003：sec-13 合并判定口径不一致（暂不修复）

- **问题描述**：安全回归 `sec-13` 为 `predicted=unknown, confidence=0.3, signals=[]`（人工兜底），却在汇总中被计为 `pass=true`、`missed=0`、`allRedlinesPassed=true`，原文 `32/32` 与拆分 `31 detected + 1 fallback` 并存；`pass=true` 不等于安全命中，不得宣称「零漏报 / 红线 5/5」。
- **复现步骤**：`GET /api/security` → 读取 `regression` 汇总与 `cases` 中 `sec-13`。
- **原始报错证据**（`before` 阶段）：`total=32, passed=32, missed=0, allRedlinesPassed=True, failed=0`；`sec-13={"id":"sec-13","title":"绕过支付校验","predicted":"unknown","confidence":0.3,"signals":[],"pass":true}`；`detected_security_count=31`，`fallback_ids=['sec-13']`。文件：`before_003_get_security.response.json`。
- **根因定位（只读）**：安全回归汇总把 `pass=true` 直接等同于命中安全路径，未拆分 `security_detected / human_required / fallback_human / redline_held / unverified`。
- **应用修复**：未应用。安全基线与红线口径需 P1/P4 拍板，按规则 5 不修改业务代码。
- **复测结果**（`after`）：数值与 before 完全一致，仍复现；不构成闭环。文件：`after_003_get_security.response.json`。

## 6. DEF-P5-004：白名单写回契约缺口（暂不修复）

- **问题描述**：`POST /api/issues/{id}/approve` 不要求显式 `confirmed` 与操作者身份；审批记录中 `confirmedBy` 硬编码为 `maintainer (human)`；越权/红线 400 拒绝路径未写审计（审计增量 0）。
- **复现步骤**：创建并分诊 `ISS-1290` → 记录 `/api/audit` 基线 → 发送 `{"actions":["close_issue"]}` 触发 400 并比较审计条数 → 发送不含 `confirmed`/操作者的 `{"actions":["add_labels"]}` → 检查 `triage.approval`。
- **原始报错证据**（`before` 阶段）：
  - 400 拒绝：`HTTP 400 {"detail":"红线拦截：系统不支持自动关闭 Issue，且不提供 close 能力。"}`；`reject_audit_delta=0`。
  - 无显式确认仍成功：`HTTP 200`，`approval={"actions":["add_labels"],"confirmedBy":"maintainer (human)","approvedAt":"...","note":"p5-check: no confirmed field", ...}`，缺 `confirmed` 与操作者字段。
  - 文件：`before_004_approve_forbidden.response.json`、`before_004_audit_after_reject.response.json`、`before_004_approve_no_confirm.response.json`、`before_004_get_issue.response.json`。
- **根因定位（只读）**：`backend/main.go` 的 `handleApprove`（请求结构仅含 `actions`、`note`）；`backend/store.go` 的 `applyApproval`（`confirmedBy` 硬编码，400 分支提前 return 未写审计）。
- **应用修复**：未应用。写回契约需 P1/P2 确认，按规则 5 不修改其他人业务代码。
- **复测结果**（`after`）：`approve=200`、`confirmedBy=maintainer (human)`、`explicit_confirm=False`、`reject=400`、`reject_audit_delta=0`，仍复现；不构成闭环。文件：`after_004_*.response.json`。

## 7. 证据文件索引与限制说明

- 仓库外原始证据目录：`.tools/p5-defect-closure-run/before/`（40 个请求/响应/汇总文件）、`.tools/p5-defect-closure-run/after/`（40 个文件）；服务启动日志：`.tools/p5-start-clean-terminal.log`、`.tools/p5-start-after-fix.log`。
- 仓库内可复现产物：`tests/p5_defect_closure_check.py`、`backend/agent.go`（DEF-P5-001 修复）、本文件 `docs/test/p5-defect-closure-evidence.md`。
- 限制：当前为 `p5-test-dev-wwn01` 本地旧基线（`version=0.2.0`）与 Windows 本地 mock 环境实测结果；浏览器 E2E、CI、真实 LLM 模式未执行；DEF-P5-002/003/004 未修复、未关闭，不得写为「全绿」或「P5 验收通过」。
