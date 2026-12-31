> **归档说明**：本文为 2026-12-30 本地实测记录的文本副本，原文件位于仓库外 `C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/.tools/p5-utf8-fix/`（原始 HTTP 报文、单测日志、`run_check.py`、二进制物证仍以该仓库外目录为准，不进入 git）。正文中出现的 `docs/test/...` 路径为当时布局，现仓库已统一整理到 `docs/test/p5/`；记录内容（含基线哈希 `f0dbd23`、修复提交 `2bc32af` 与实测数字）保持原样未改动。

# 待外部确认事项清单（DEF-P5-001 修复后）

> 生成时间：2026-12-30；对应本地分支 `fix/p5-utf8-snippet`（提交 `2bc32af`，基于 `origin/main` `f0dbd23`，未 push、未建 PR）。
> 以下事项均未修改代码，待归属负责人确认后方可推进。

## 1. DEF-P5-002 「安全」裸词误判安全 Issue

- **问题简述**：`backend/seed.go:22`「安全 / 攻击」规则含裸词「安全」，导致「为什么安全类 Issue 没有公开回复草稿」「加一个 Webhook 通知（出现安全类 Issue 时推送告警）」「筛选状态后安全类被隐藏」三条非安全 Issue 被判为 `type=security`、`priority=p0`、`status=security_escalation`，后两条不生成公开回复草稿。
- **归属负责人**：P1 组长 `mw2wbyys6t-sudo`（安全预检与零漏报红线负责人，拍板）；P4 `yaolingyu0531`（分类规则数据表 Owner，协同）。
- **需要确认哪些内容**：
  1. 裸词「安全」是否仍属「安全零漏报」红线的一部分；含「安全」字样的功能建议 / 提问 / UI 缺陷应判 bug / feature / question，还是允许保守升 P0。
  2. 收窄或排除元讨论后，32 条安全 baseline 的零漏报按哪套口径统计。
  3. 误判降级后是否仍保留人工复核 / 内部提示与「不生成公开草稿」。
  4. 权威规则表以 `backend/seed.go` 为准，还是以 P4 分支拆出的 `p4_type_triage_safety_data.go` 为准；由谁实施修改。
  5. 与 DEF-P5-003 补规则需求如何联合回归，避免修误报造成漏报。
- **为什么现在不能修复**：该规则属 P1 安全预检红线 + P4 分类规则数据表，改动直接改变安全判定口径与「零漏报」验收标准，P5 无权自改业务规则；最终基线未拍板（P4 分支未合入 main），此时改 `seed.go` 可能与 P4 规则表冲突或掩盖红线取舍。

## 2. DEF-P5-003 sec-13 仅人工兜底却在 `/api/security` 计 pass=true

- **问题简述**：`GET /api/security` 的 `regression` 报 `total=32, passed=32, missed=0, allRedlinesPassed=true`，但 `sec-13`「绕过支付校验」实测 `predicted=unknown, confidence=0.3, signals=[], pass=true`；按拆分口径统计 `security_detected=31, fallback_human=1`，`cases[]` 不输出 `requires_human / fallback` 字段，前端 `Security.vue` 仍将 `pass` 显示为「通过 / 漏报」。
- **归属负责人**：P1 组长 `mw2wbyys6t-sudo`（安全回归判定与零漏报口径，主责）；P2 `yuzhouwudizhizuntianwang`（`Security.vue` 文案与页面字段，协同）；涉及 32 条样本与分类规则时 P4 `yaolingyu0531` 协同。
- **需要确认哪些内容**：
  1. `sec-13` 的权威预期：必须命中安全规则，还是正式承认人工兜底（`fallback_human`）也算安全回归通过。
  2. `runSecurityRegression` 的 `cases[]` 与前端是否拆分 `security_detected / human_required / fallback_human / redline_held / unverified` 字段与文案。
  3. 若需补安全规则，由谁补、如何与 DEF-P5-002 防误判同时回归 32 条。
  4. 「零漏报 / 红线 5/5」的正式统计口径；拍板前 P5 只报 31 detected + 1 fallback，不写零漏报。
  5. 拍板后是否需要 P5 追加对应回归断言与复测。
- **为什么现在不能修复**：属安全回归判定口径与前端展示契约，P5 不得自改 `runSecurityRegression` 的 `hit`/红线 5 断言或 `Security.vue` 文案；补规则会同时影响 DEF-P5-002 的误报权衡与红线定义，需组长拍板。

## 3. DEF-P5-004 写回 `confirmed` / `operator` 被忽略、`confirmedBy` 硬编码、失败不写拒绝审计

- **问题简述**：`POST /api/issues/{id}/approve`（`backend/main.go:224-252`）仅接收 `actions / note`，`confirmed:false` 与 `operator` 被忽略仍返回 200 并写回；`backend/store.go:73-127` `applyApproval` 将 `confirmedBy` 硬编码为 `"maintainer (human)"`；拒绝 / 失败路径不写审计；`backend/agent.go:1624` 红线 3「写回必须人工确认」为 `passed:true` 硬编码。
- **归属负责人**：P2 `yuzhouwudizhizuntianwang`（后端 API / 写回与人工确认实现，主责）；P1 组长 `mw2wbyys6t-sudo`（写回白名单、权限与审计契约 Owner，拍板）。当前仓库无登录 / 角色 / 鉴权。
- **需要确认哪些内容**：
  1. 是否强制新增显式 `confirmed: true` 与 `operator` 字段，未确认时返回何状态码。
  2. `operator` 身份来源：本期是否纳入登录 / 角色 / 鉴权；若不纳入，`confirmedBy` 应改写为何值而不再硬编码。
  3. 拒绝路径是否必须写 `human_approval_rejected` 审计，字段与留存按哪份契约。
  4. 红线 3 如何由硬编码 `passed:true` 改为可验证断言。
  5. 是否接受 P5 先只补「拒绝审计」最小补丁（保持原错误文案与 400 响应），`confirmed / operator / 鉴权` 由 P2 实现。
- **为什么现在不能修复**：涉及 API 契约、鉴权范围与审计字段留存，属 P2 后端实现与 P1 契约权限范围，P5 不得替后端负责人新增接口字段或权限模型；无鉴权前提下无法确定可信操作者来源；需先拍板契约后再由 P2 实现、由 P5 补用例复测。

## 附：DEF-P5-001 自身的合入与基线确认（代码已本地修复，非未修复项）

- **归属负责人**：P1 组长 `mw2wbyys6t-sudo`（合并与基线）；P4 `yaolingyu0531`（PR #46 已在 `tty的代码` 用 `[]rune` 修复 `snippet()` 并新增 `backend/unicode_snippet_test.go`）。
- **需要确认哪些内容**：最终测试基线取 `main` 还是合入 P4 分支；本地 `fix/p5-utf8-snippet` @ `2bc32af` 是否推远程、建 PR 及由谁合并；与 PR #46 去重以哪份为准；是否补 Go 单测（本轮按要求仅改 `snippet()`，未新增测试文件）。
- **为什么现在不能推进**：本轮明确禁止 push 与新建 PR，且合并、基线拍板属组长权限；`SEC-13` / 写回等口径未定前，修复分支仅作本地最小补丁与复测证据。
