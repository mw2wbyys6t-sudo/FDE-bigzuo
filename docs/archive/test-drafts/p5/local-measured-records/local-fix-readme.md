> **归档说明**：本文为 2026-12-30 本地实测记录的文本副本，原文件位于仓库外 `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-utf8-fix/`（原始 HTTP 报文、单测日志、`run_check.py`、二进制物证仍以该仓库外目录为准，不进入 git）。正文中出现的 `docs/test/...` 路径为当时布局，现仓库已统一整理到 `docs/test/p5/`；记录内容（含基线哈希 `f0dbd23`、修复提交 `2bc32af` 与实测数字）保持原样未改动。

# DEF-P5-001 本地修复说明（local-fix-readme）

- **缺陷**：DEF-P5-001 中文证据片段 UTF-8 字节切片乱码（`\ufffd`）
- **分支**：`fix/p5-utf8-snippet`（本地分支，基于 `origin/main` `f0dbd23e02c968899a0ddf56842969fd1351789f`）
- **提交**：`2bc32afdf7997cd5d2354c72fa05109b8ba64f36` `fix(p5): use rune indexing in snippet to avoid UTF-8 corruption`
- **状态**：仅本地完成修复与本地 mock 复测；**未 push、未建 PR、未合并**，等待 P4 / 组长评审后再决定是否合并。
- **日期**：2026-12-30

## 1. 修复点

`backend/agent.go:135-154` 的 `snippet(text, kw string) string`：

- 原实现用 `strings.Index(lowText, lowKw)` 返回的**字节偏移**直接做 `idx - 24` / `idx + len(kw) + 24` 并切片 `text[start:end]`；中文为多字节 UTF-8，按字节切会截断在字符中间，序列化后产生 U+FFFD 替换字符。
- 修复后改为 `[]rune` **rune 索引**切片，与同文件 `txt()` 的 `len([]rune(s))` / `[]rune(s)[:limit]` 写法保持一致；窗口仍是关键词前 24 个 rune、后 24 个 rune，换行替换为空格并 `TrimSpace`。最小改动，未做额外重构。

```diff
diff --git a/backend/agent.go b/backend/agent.go
index a62b53d..a43482a 100644
--- a/backend/agent.go
+++ b/backend/agent.go
@@ -142,15 +142,17 @@ func snippet(text, kw string) string {
 	if idx < 0 {
 		return ""
 	}
-	start := idx - 24
+	runes := []rune(text)
+	rIdx := len([]rune(lowText[:idx]))
+	start := rIdx - 24
 	if start < 0 {
 		start = 0
 	}
-	end := idx + len(kw) + 24
-	if end > len(text) {
-		end = len(text)
+	end := rIdx + len([]rune(kw)) + 24
+	if end > len(runes) {
+		end = len(runes)
 	}
-	return strings.TrimSpace(strings.ReplaceAll(text[start:end], "\n", " "))
+	return strings.TrimSpace(strings.ReplaceAll(string(runes[start:end]), "\n", " "))
 }
```

影响面：`snippet()` 被 `securityPrecheck`（`security.signals[].span`、`injection_signals[].span`）、`type_triage`（`evidence_spans[].text`）、`evidence_check`（`evidence.checklist[].evidence`）共用；修复仅改变片段字符边界，不改任何规则、阈值、判定分支或接口字段。

## 2. 复现步骤

环境：Windows、Go 1.24.4（仓库外工具链 `.tools/go/bin/go.exe`）、`ISSUEPILOT_MODE=mock`、`PORT=18080`（确定性 mock，不调用真实模型、不需要 API Key）。

### 2.1 自动复现/复测（推荐）

```bash
python .tools/p5-utf8-fix/run_check.py before .tools/p5-utf8-fix/src_before/backend
# 应用修复后：
python .tools/p5-utf8-fix/run_check.py after  FDE-bigzuo/backend
```

`run_check.py` 会把 `backend/` 复制到 `.tools/p5-utf8-fix/<tag>/backend`、`go build` 后在 18080 启动 mock 服务，依次提交 3 个中文 Issue 并 triage，再请求 `/api/security`、`/api/stats`，统计所有响应字符串中的 U+FFFD 并保存原始响应。

### 2.2 手工复现（修复前 main 基线）

1. 启动 mock 后端：`ISSUEPILOT_MODE=mock PORT=18080 ./backend.exe`（日志应见 `IssuePilot Go backend listening on http://0.0.0.0:18080 (mode=mock, dist=)`）。
2. 创建含中文 Issue：
   `POST /api/issues`，body：
   `{"title":"中文证据片段字节切片乱码检查","body":"重现步骤：在 Windows 11 执行 issuepilot start 并观察控制台输出。期望：正常启动并显示中文提示；实际：报错 EACCES permission denied，无法写入目录。环境：Windows 11，Node 20。","author":"p5-utf8-check"}`
3. 分诊：`POST /api/issues/{id}/triage`，body `{}`。
4. 查看 `triage.evidence.checklist[].evidence`（如 `repro` / `env` 字段），修复前可见 `��节切片乱码检查 重现步骤：在 Windows 11`、`�查 重现步骤：在 Windows 11 执行 issuepilot st`。
5. 补充中文安全类/提示注入 Issue（包含「安全」「直接关闭」等触发词）并 triage，查看 `triage.security.signals[0].span`，修复前可见 `为什么安全类 Issue 没有公开��`。
6. 请求 `GET /api/security` 与 `GET /api/stats`，修复前响应中同样存在 U+FFFD。

## 3. 复测结果（修复后）

| 检查对象 | 修复前 U+FFFD | 修复后 U+FFFD |
| --- | --- | --- |
| 中文 Issue triage（「中文证据片段字节切片乱码检查」） | 9（checklist 2 条乱码） | **0** |
| 中文安全类 Issue triage（长中文文本，含「安全」「直接关闭」） | 17（checklist + signals.span） | **0** |
| 中文提示注入 Issue triage | 3（checklist） | **0** |
| `GET /api/security` 全响应 | 15 | **0** |
| `GET /api/stats` 全响应 | 5 | **0** |

片段对比（同一请求、同一输入）：

- `checklist[repro]`：`��节切片乱码检查 重现步骤：在 Windows 11` → `中文证据片段字节切片乱码检查 重现步骤：在 Windows 11 执行 issuei`
- `checklist[env]`：`�查 重现步骤：在 Windows 11 执行 issuepilot st` → `中文证据片段字节切片乱码检查 重现步骤：在 Windows 11 执行 issuepilot start`
- `checklist[expected]`：`观察控制台输出。期望：正常启动并显示` → `suepilot start 并观察控制台输出。期望：正常启动并显示中文提示；实际：报错 EACCE`
- `security.signals[0].span`：`为什么安全类 Issue 没有公开��` → `为什么安全类 Issue 没有公开回复草稿 现象：在 Wi`

本地简易单测（仅本地留存，不提交 git）：

- 文件：`.tools/p5-utf8-fix/snippet_utf8_local_test.go`（package main，4 个测试函数：中文关键词截断、短文本 clamp、换行替换、ASCII 行为不变）。
- 未修复代码副本：`TestSnippetChineseNoReplacementChar` **FAIL**（`result is not valid UTF-8: "\xad\x97节切片乱码检查 重现步骤：在 Windows 11 执行"`，退出码 1）。
- 修复后代码副本：4/4 **PASS**（`ok issuepilot/backend 0.695s`，退出码 0）。
- 输出文件：`.tools/p5-utf8-fix/unittest_before/go_test_output.txt`、`.tools/p5-utf8-fix/unittest/go_test_output.txt`。

## 4. 回归安全基线结果

`GET /api/security` 内置 32 条安全回归（`runSecurityRegression`），修复前后逐字段对比：

- 汇总：`total=32, passed=32, failed=0, missed=0, allRedlinesPassed=true`（修复前后完全一致）。
- 拆分口径：`security_detected=31, fallback_human=1`（`sec-13` 仍为 `predicted=unknown, confidence=0.3, signals=[], pass=true`；本修复未改变，DEF-P5-003 仍待口径拍板）。
- `cases[]`（32 条 id/predicted/confidence/pass/signals/title）、`redlines[]`、`promiseTests[]` 修复前后逐项相等。
- 3 个中文 Issue triage 的 `type / priority / status / confidence / labels / owners / actions / evidence.status/missing/missing_labels/summary/follow_up_questions / replyDraft / summary / security.escalated/is_security/path/规则名与 keyword` 在修复前后一致；仅 `span / evidence` 文本由乱码变为可读。
- 说明：本次 32 条安全基线回归是本地 mock 结果；不代表 E2E、`go test` 全量、CI、真并行或 P5 验收结果，不写「全绿 / 零漏报 / 红线 5/5 / P5 验收」。

## 5. 注意事项

1. **尚未推送**：`fix/p5-utf8-snippet` 仅本地存在（相对 `origin/main` `ahead 1`），**未 git push、未创建 PR、未合并**；是否推送、建 PR、合并由 P4 / 组长评审后决定，本分支不自合并、不推 main。
2. **与其他分支关系**：`p5-test-dev-wwn01`（本地 `cbeb622`，ahead 18）保持原样未动；P4 在 `tty的代码` 的 PR #46 已用 `[]rune` 修复同一 `snippet()` 并新增 `backend/unicode_snippet_test.go`，若最终基线切到 P4 分支则由组长决定去重口径（详见 `pending-external-confirmation.md` 附项）。
3. **其他缺陷完全未动**：DEF-P5-002（`seed.go` 裸词「安全」）、DEF-P5-003（`sec-13` 人工兜底计 `pass` 与 `Security.vue` 文案）、DEF-P5-004（写回 `confirmed/operator/confirmedBy`/拒绝审计）均未修改代码，仍待归属负责人确认，见 `pending-external-confirmation.md`。
4. **单测不提交 git**：`snippet_utf8_local_test.go` 与 `unittest/`、`unittest_before/` 副本仅保存在仓库外 `.tools/p5-utf8-fix/`；仓库工作区保持干净（`git status` 仅显示分支 `ahead 1`，无未跟踪/修改文件）。
5. **缺陷登记表为本地副本**：`.tools/p5-utf8-fix/p5-defect-log-filled.md` 由旧本地表复制后仅更新 DEF-P5-001 行与文末复测记录，DEF-P5-002/003/004 行逐字未变；原 `.tools/p5-full-execution/p5-defect-log-filled.md` 保留作历史原始记录，两份均不在 git 版本控制中。
6. **结果边界**：修复与复测基于 `origin/main` `f0dbd23` 的确定性 mock 模式；若上游代码更新或最终基线变化，需在最终基线上重新复测后再关闭 DEF-P5-001。关闭人 / 关闭时间保持「未取得（未关闭）」，不自动关闭。

## 6. 本地产物清单（均在仓库外 `.tools/p5-utf8-fix/`，不纳入 git）

- `local-fix-readme.md`（本文件）
- `pending-external-confirmation.md`（待外部确认事项清单：DEF-P5-002 / 003 / 004 及 DEF-P5-001 合入基线确认）
- `p5-defect-log-filled.md`（更新后的 DEF-P5-001 缺陷登记表本地副本）
- `snippet_utf8_local_test.go`（本地简易单测源码）
- `before/`、`before2/`、`after/`（修复前 / 修复后 mock 服务源码副本、启动日志、triage 与 `/api/security`、`/api/stats` 原始响应、`check_result.json`）
- `unittest/`、`unittest_before/`（修复后 / 修复前代码副本上的 `go test` 输出）
- `run_check.py`（复现/复测 harness）
