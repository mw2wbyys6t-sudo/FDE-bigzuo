# P5 最小修复草稿（待执行 / 待授权版 · 纯纸面草稿）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。


## 0. 声明与边界

- **本文只有文本补丁草稿，不改任何业务代码、不创建 `*_test.go` / `ci.yml`、不创建 `fix/p5-*` 分支、不提交、不推送、不建 PR/Issue、不运行、不安装、不联网、不调用真实模型、不读取或输出真实 API Key。**
- **红灯证据已取得（2026-12-30 本地 mock，仅 `origin/main`）**：164 条判定中 22 fail，其中 4 条 bug 类已按 19 字段模板登记为 DEF-P5-001～004（`local-measured-records/p5-defect-log-filled.md`）；DEF-P5-001 已在本地 `fix/p5-utf8-snippet` 单独修复并复测，DEF-P5-002 / 003 / 004 **未写任何修复代码**。下文补丁仍为文本草稿，未应用、未编译、未提交；凡依赖组长拍板或他人实现的内容只作候选建议。
- 仅收录「当前已提交代码（HEAD 【待组长确认最终基线哈希后填充】）中静态就能确认、且不依赖运行」的问题；凡修复依赖组长拍板、他人尚未上传实现或接口契约变更的，只列在第 2 节「候选缺口」，**不写补丁草稿、不替别人补功能**。
- 修复分支由组长指定（Q-16）；「是否需要原负责人确认」一律按「是」标注，需经原负责人与组长确认后才可落地。

## 1. 最小修复草稿（仅静态可确认）

### FIX-01｜`runSecurityRegression()` 的 `cases[]` 缺少人工兜底可核验字段

| 项目 | 内容 |
| --- | --- |
| 文件和行号 | `backend/agent.go:1581`（判定式）、`:1593-1596`（`cases[]` 构造） |
| 静态红灯原因 | `:1581` 的 `hit := str(res["type"]) == "security" \|\| res["requires_human"] == true` 用了 `requires_human`，但 `:1593-1596` 写入 `cases[]` 的字段只有 `id / title / predicted / confidence / signals / pass`，**没有输出 `requires_human` 或 `fallback`**；外部无法从回归结果区分「安全命中」与「人工兜底」，`pass=true` 口径不可审计。此为代码阅读事实，尚无真实 `/api/security` 响应。 |
| 建议改法（文本草稿，不改代码） | 仅在 `cases[]` 中**追加**三个派生字段，不改动既有字段与 `hit` 判定：`"security_detected": str(res["type"]) == "security"`、`"requires_human": res["requires_human"] == true`、`"fallback_human": str(res["type"]) != "security" && res["requires_human"] == true`。若 `fallback` 字段在原始 `res` 中存在，可一并原文透传；字段缺失时不补造。 |
| 影响范围 | `GET /api/security` 的 `regression.cases[]` 与后续证据拆分统计；现有 `frontend/src/pages/Security.vue:73-78` 表格只读 `id / title / predicted / pass`，追加字段为向后兼容；不改动 `passed / missed / redlines / allRedlinesPassed` 算法。 |
| 为什么现在不能验证 | 应用控制策略阻止 Go 编译产物执行，无法取得 `GET /api/security` 原始响应与 `regression.cases[]`；无真实红灯/绿灯命令与退出码。 |
| 应放在哪个分支 | 待组长指定的 `fix/p5-*` 分支（Q-16）；本轮不创建分支、不改当前 `p5-test-dev-wwn01` 代码。 |
| 是否需要原负责人确认 | **是**（后端负责人 + 安全负责人；并须先确认 Q-14 口径）。 |

### FIX-02｜`applyApproval()` 校验失败路径不写拒绝审计

| 项目 | 内容 |
| --- | --- |
| 文件和行号 | `backend/store.go:73-89`（校验与 `return errors.New` / `return fmt.Errorf`）、`:117-125`（仅成功路径追加审计） |
| 静态红灯原因 | `:79-89` 在「空动作」「动作不在白名单」「含 `close`」三条失败路径上直接 `return error`，函数在 `:126` 才返回成功并追加 `human_approval` 审计；因此**所有写回拒绝均不产生拒绝审计**。这与已有草案 `writeback-least-privilege-test-plan-draft.md:17,60` 的「拒绝和成功都必须留下可核验审计记录」要求冲突。此为代码阅读事实，尚无真实接口请求/响应与审计快照。 |
| 建议改法（文本草稿，不改代码） | 在 `:79-89` 三条失败 `return` 之前，通过一个局部辅助函数追加一条 `human_approval_rejected` 审计条目，字段沿用 `contracts/audit_record.schema.json` 必填项 `id / traceId / issueId / issueNumber / agent / owner / action / timestamp`，并附 `status:"rejected"`、`triageId`、`matchedRules:["writes_require_human_approval=true"]`、`actions`（原始请求动作）、`note`（拒绝原因，不含凭据）、`type`、`evidence`、`ownerCandidate`。**严格保持原错误文案与 `handleApprove` 的 400 响应不变**，不修改 Issue/triage 状态与标签。 |
| 影响范围 | `POST /api/issues/{id}/approve` 拒绝路径、`GET /api/audit` 计数与内容、`contracts/audit_record.schema.json` 兼容性（schema 中 `action/status` 为 string，无枚举限制，追加条目不破坏必填字段）；不改变成功路径与白名单校验逻辑。拒绝审计字段与留存期限仍须 Q-13 拍板。 |
| 为什么现在不能验证 | 无法启动 Go 服务，无法取得拒绝请求原始响应、写回前后 Issue/triage 快照与 `GET /api/audit` 审计全文；权限模型与操作者身份口径（Q-12/Q-13）未拍板。 |
| 应放在哪个分支 | 待组长指定的 `fix/p5-*` 分支（Q-16）；本轮不创建分支、不改代码。 |
| 是否需要原负责人确认 | **是**（后端负责人 + 组长；依赖 Q-13 对拒绝审计字段与留存要求的正式口径）。 |

### FIX-03｜`handleReject()` 忽略请求体解析错误

| 项目 | 内容 |
| --- | --- |
| 文件和行号 | `backend/main.go:254-265`（尤其 `:259 _ = readJSON(r, &payload)`） |
| 静态红灯原因 | `handleReject` 用 `_ = readJSON(r, &payload)` 丢弃 JSON 解析错误，畸形请求体仍会继续执行并把 Issue 置为 `human_queue`、写 `human_reject` 审计；相邻 `handleApprove`（`:230-233`）对同类错误返回 400，处理不一致。此为代码阅读事实，尚无真实请求与响应。 |
| 建议改法（文本草稿，不改代码） | 将 `:259` 改为与 `handleApprove:230-233` 一致的显式错误处理：`if err := readJSON(r, &payload); err != nil { writeJSON(w, http.StatusBadRequest, map[string]any{"detail": "请求体格式错误"}); return }`。不新增字段、不改打回逻辑。 |
| 影响范围 | `POST /api/issues/{id}/reject` 的畸形 JSON 输入分支；合法请求不受影响；`handleApprove` 口径保持一致。 |
| 为什么现在不能验证 | 无法启动 Go 服务，无法取得畸形请求体的 HTTP 状态码、原始响应与审计前后快照；无红灯/绿灯证据。 |
| 应放在哪个分支 | 待组长指定的 `fix/p5-*` 分支（Q-16）；本轮不创建分支、不改代码。 |
| 是否需要原负责人确认 | **是**（后端负责人；并须组长确认修复分支与回归范围）。 |

## 2. 候选缺口（只登记，不写补丁草稿）

以下均来自当前已提交代码或既有草案的静态阅读；**状态统一为「候选缺口 / 待真实证据核实」**，修复依赖组长拍板或他人尚未上传的实现，本轮不写补丁、不替别人补功能。

| 候选编号 | 文件与行号 | 静态疑点（非运行结论） | 不写补丁草稿的原因 | 当前状态 |
| --- | --- | --- | --- | --- |
| GAP-01 | `backend/agent.go:1581`、`:1626`；`backend/seed.go:13-30` | `hit` 合并「安全命中」与「人工兜底」，红线 5「安全类零漏报」以 `missed == 0` 判定；`sec-13`「绕过支付校验」纸面推演未命中安全/注入规则 | 是否改变判定口径属 Q-07/Q-14 组长拍板范围，且无真实 `/api/security` 响应 | 候选缺口 / 待真实证据核实 |
| GAP-02 | `backend/agent.go:1624` | 「写回必须人工确认」红线为硬编码 `passed: true`，无接口级/审计级验证 | 修复需写回契约、权限模型与操作者身份实现（Q-12/Q-13，对方尚未交付） | 候选缺口 / 待真实证据核实 |
| GAP-03 | `backend/store.go:110-115`（`:113`） | `confirmedBy` 硬编码 `"maintainer (human)"` | 需确认字段契约与操作者身份来源（Q-13） | 候选缺口 / 待真实证据核实 |
| GAP-04 | `backend/main.go:224-252` | `handleApprove` 请求体仅 `actions`/`note`，无显式 `confirmed` 与操作者身份 | 属接口契约与鉴权范围（Q-12/Q-13），不得替后端负责人新增功能 | 候选缺口 / 待真实证据核实 |
| GAP-05 | `frontend/src/pages/Security.vue:16-25,70-77` | 文案把 `pass` 显示为「✓ 通过 / ✗ 漏报」，未拆分安全命中与人工兜底 | 是否改前端文案与后端 `cases[]` 属 Q-14 拍板范围 | 候选缺口 / 待真实证据核实 |
| GAP-06 | `backend/agent.go:1663-1671` vs `:1688-1696` | 同一文件两套不一致的 7 项 Skill 清单；多数英文标识无独立注册入口 | 权威 7 Skill 清单与中英文映射属 Q-04 拍板范围，不得自行改名凑数 | 候选缺口 / 待真实证据核实 |
| GAP-07 | `backend/agent.go:1261-1464`、`:1359-1368`、`:1273-1302,1480-1490` | `runPipeline` 实际串行；`∥` 仅文本；`durationMs` 由 `durationFrom()` 与 `cursor` 模拟 | 真并行与超时阈值属 Q-10，且需后端上传实现 | 候选缺口 / 待真实证据核实 |
| GAP-08 | `backend/main.go:193-202`；`backend/store.go:226-255` | `handleTriage` 全程持锁同步执行，`securityQueue` 仅为展示口径，无真实工作队列/插队调度器 | 安全插队业务规则属 Q-11，且实现属对方尚未交付 | 候选缺口 / 待真实证据核实 |
| GAP-09 | `backend/main.go:91-102`；`frontend/src/pages/IssueDetail.vue` | 未发现登录页、会话、角色判断或接口鉴权中间件 | 本期权限范围属 Q-12，且鉴权实现属对方尚未交付 | 候选缺口 / 待真实证据核实 |
| GAP-10 | `contracts/delegation.samples.json`（未跟踪合法样例）、`contracts/delegation.schema.json` | 合法样例的 `expected_output.schema` 指向仓库中不存在的 `type_triage_result.schema.json`；4 份/5 份契约口径不一 | 属 Q-05 拍板范围；样例文件本身仍未跟踪，不是已提交代码 | 候选缺口 / 待真实证据核实 |
| GAP-11 | `backend/main.go:254-283 handleReject` | `triage == nil` 时仍将 Issue 置 `human_queue` 且不写审计 | 需与 Q-13 拒绝审计口径一起确定，不单独补功能 | 候选缺口 / 待真实证据核实 |

## 3. 关闭与验证前置条件

- FIX-01～FIX-03 只是**文本草稿**，未应用、未编译、未验证；不得据此填写缺陷台账或绿灯证据。
- 任何补丁落地前须具备：① 组长拍板的最终基线（Q-01）与 `fix/p5-*` 分支（Q-16）；② 原负责人确认；③ 同范围真实红灯证据（命令、退出码、stdout/stderr、时间、分支 HEAD、证据索引 ID）；④ 授权运行环境完成同范围绿灯复测与回归清单；⑤ 按 `p5-defect-log-and-red-green-closure-template-draft.md` 分栏签字。
- 在条件齐备前，所有修复状态保持「未执行 / 待授权」，**禁止写「已修复」「红线通过」「阻塞清零」「P5 完成」**。

## 4. 上游对齐：补丁适用性与候选缺口复核（纸面准备，待环境可用后再实测）

- **补丁草稿的基线适用条件**：FIX-01～FIX-03 是按撰写时基线（`main` / `p5-test-pr-wwn01` 对应的 `backend/agent.go`、`backend/store.go`、`backend/main.go`）行号拟定的**文本补丁草稿**，未应用、未编译、未验证；上游 P4/P3/P2 已提交新实现但尚未合入 P5 最终基线（Q-01 未拍板），行号与适用前提须在基线拍板后逐条重新核对，不得直接套用。
- **候选缺口对齐（只登记，不写补丁、不改代码）**：`origin/tty的代码` 新增 `contracts/agent_result.schema.json`、`backend/p4_contracts.go`、`backend/p4_run_api.go`、`tools/validate_p4_schemas.py`，P3 有委托规划/本地 Skill 实现，P2 有 SQLite 与分页安全置顶；对应契约边界、单 Agent 只读接口、写回默认不勾选、失败轨迹事件与参与 Agent 计数等须由 P5 在授权环境实测核实后再决定是否登记为缺陷。
- **修复规则复核**：分工报告要求「一个 fix 只解决一个明确缺陷，必须附失败用例与修复说明，涉及业务目录必须由该目录 Owner 审阅」；组长规则要求每份文档改动独立分支与独立 PR、禁止直接推 main、禁止自行合并。所有修复须走组长指定的 `fix/p5-*` 分支，先取得红灯证据、最小补丁、同范围同基线复测绿灯与回归证据；P1–P4 模块属其他组员，绝不修改。
- **统一标注**：【纸面准备，待环境可用后再实测】当前无运行结果，FIX-01～FIX-03 与候选缺口均不得写成已确认缺陷或已通过。
