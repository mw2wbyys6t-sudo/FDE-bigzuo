# P4 · 4 个子 Agent、4 个工具包与数据表

> 归属：P4（子 Agent 线）
> 约束：每个子 Agent **只绑定 1 个 Skill**；当前阶段不接最终 LLM；所有写回仍走人工确认。
> 分支：仅 `tty的雷霆测试分支` → `tty的代码`，不得触碰 `main` 或其他分支。

## 1. 一句话结构

```text
子 Agent 1 类型识别      -> classify_issue            (类型识别工具包)
子 Agent 2 证据核查      -> check_evidence            (证据核查工具包)
子 Agent 3 标签负责人    -> match_labels_and_owner    (标签负责人工具包)
子 Agent 4 回复草稿      -> draft_reply               (回复草稿工具包)
```

当前主栈是 Go 后端，原报告中的 `server/...` 目录在 tty 分支对应为 `backend/...`。

## 2. 实现文件

| 文件 | 作用 |
|---|---|
| `backend/p4_agents.go` | 共用子 Agent 基座：4 个 Skill 注册表、4 个子 Agent 注册表、`runP4SubAgent`、可选 `P4Brain`、`_p4` 元数据 |
| `backend/p4_contracts.go` | 共用 schema adapter：每个子 Agent 的输出契约校验，由基座在 Skill / brain 之后统一调用 |
| `backend/p4_type_triage_data.go` | 类型识别数据表：分类规则、安全/注入预检规则、类型规则 |
| `backend/p4_type_triage_safety_data.go` | 类型识别安全漏报回归数据：32 条伪装成普通问题的安全样本（P5 回归看板共用） |
| `backend/p4_evidence_check_data.go` | 证据核查数据表：证据正则、字段展示名、缺失项、追问模板 |
| `backend/p4_label_owner_data.go` | 标签负责人数据表：label 规范表、module 表、owner 映射表 |
| `backend/p4_reply_draft_data.go` | 回复草稿数据表：承诺词规则、承诺测试短语、10 个回复 / 追问模板、否定语义处理 |
| `backend/p4_agents_test.go` | 基座、边界、承诺/关闭拦截、DeepSeek brain 冒烟测试 |
| `backend/p4_contract_data_test.go` | 4 个子 Agent 独立契约测试、32 条安全回归、数据一致性、失败行为 |
| `backend/p4_run_api.go` | 单 Agent 只读调试接口 `POST /api/p4/agents/{agentKey}/run` |
| `backend/p4_run_api_test.go` | 4 个 Agent 链式单独调用、1 Skill / 无 LLM / 不落库、未知 Agent 与坏请求测试 |

`seed.go` 已只保留 P1/P2 使用的路由表、写回白名单和演示 Issue 种子。

## 3. 子 Agent 与 Skill 边界

| 子 Agent | key | 唯一 Skill | 只读输入 | 输出要点 | 失败 / 兜底 |
|---|---|---|---|---|---|
| 类型识别 | `type_triage` | `classify_issue` | Issue 标题/正文、安全预检 | `type`、`confidence`、`evidence_spans`、`security_signals`、`fallback` | 安全预检 OR 强制；低置信/冲突 → `unknown` + `human_triage` |
| 证据核查 | `evidence_check` | `check_evidence` | Issue 内容、类型结果 | `checklist`、`missing`、`missing_labels`、`follow_up_questions`、`status` | 缺失项明确列出；**不附带缺失项的伪证据片段** |
| 标签负责人 | `label_owner` | `match_labels_and_owner` | Issue、类型、证据、标签/模块/负责人表 | 白名单内 `labels`、`module`、`owner_candidates` | 前置类型缺失 / 模块不明 → `pending_confirm`；不硬指派 |
| 回复草稿 | `reply_draft` | `draft_reply` | Issue、类型、证据、标签负责人结果、预检、模板 | `draft_md`、`internal_note`、`follow_up_questions`、`promise_check` | 安全类 `draft_md=null`；任一前置结论缺失 → 人工复核；承诺/关闭表述拦截；始终 `needs_human_review=true` |

每个子 Agent 每次执行都恰好调用 1 个 Skill，并在输出中写入 `_p4` 元数据（`agent`、`owner`、`skill`、`skill_name`、`skill_calls=1`、`brain_used`、`data_assets`）。`data_assets` 明确列出该子 Agent 拥有的数据表文件；流水线的 `agentResults` 同时带 `skill` 与 `skill_calls`。

### 单 Agent 只读调试接口

每个子 Agent 可以脱离完整流水线单独调用（只用于验证边界与契约）：

```http
POST /api/p4/agents/{agentKey}/run
Content-Type: application/json

{
  "issue": { "...": "Issue 内容" },
  "precheck": { "...": "可选：安全预检结果" },
  "type_result": { "...": "证据/标签/回复 Agent 需要的前置结果" },
  "evidence": { "...": "标签/回复 Agent 需要的证据结果" },
  "label_result": { "...": "回复 Agent 需要的标签结果" }
}
```

- `agentKey`：`type_triage` / `evidence_check` / `label_owner` / `reply_draft`。
- 返回 `agent`、`title`、`owner`、`skill`、`skill_name`、`skill_calls`、`brain_used`、`data_assets`、`read_only: true` 与契约校验后的 `result`（`result._p4` 同样保留）。
- 该接口**只读、不落库、不创建 trace、不调用 LLM**；每次只调用该 Agent 唯一的 Skill。未知 Agent 返回 404，请求体不合法返回 400，输出未过契约返回 422。

## 4. 数据表归属（4 组数据规则）

| 子 Agent / 工具包 | 数据表 | 消费方 |
|---|---|---|
| 类型识别 | 安全 / 注入 / bug / feature / question 分类规则；`seedTypeRules`；32 条安全回归样本 | `classify_issue`、P1 `securityPrecheck`（只读共享安全/注入表）、`runSecurityRegression`、`/api/config` |
| 证据核查 | 证据正则与否定词规则、`missingLabels`、`followUpQuestions` | `check_evidence`、错误/追问模板、`/api/config` |
| 标签负责人 | `seedLabels`、`seedModules`、`seedOwners` | `match_labels_and_owner`、`/api/config` |
| 回复草稿 | `promiseRuleSpecs`、`promiseTestPhrases`、`seedReplyTemplates` | `draft_reply`、`promiseFilter`、`/api/config` |

说明：

- 安全/注入规则是 P1 安全预检与 P4 类型识别的**共享分类表**；其他三组数据只由各自子 Agent 消费，避免交叉依赖。
- `seedReplyTemplates` 不是摆设：`buildReplyMock` 用 `p4ReplyTemplate` / `p4RenderReplyTemplate` 渲染草稿，因此“配置页展示的模板”和“实际生成的草稿”是同一份数据。
- 证据缺失项的 `present=false` 时 `evidence` 必须为空；该约束同时由数据一致性测试和 schema adapter 强制。
- 回复技能会区分“不会自动关闭 / 禁止自动关闭”这类安全表述与真正的承诺/关闭动作，避免误拦安全话术。
- `/api/config` 对外暴露：`evidenceRules`（`patterns` / `missingLabels` / `followUpQuestions`）、`p4DataAssets`（Skill key → 数据表文件）；每个 P4 Skill 带 `key` / `agent_key` / `data_assets`。规则与数据页的「Skill 数据表」列与「证据核查规则与追问模板」表直接展示这些数据。

## 5. 输出契约（schema adapter）与失败行为

`runP4SubAgent` 固定顺序：

1. 调用该子 Agent 绑定的**唯一 Skill**；
2. 若 `P4Brain != nil`，把 Skill 结果交给可选的 brain；
3. brain 结果先过 `postGuard`（安全 OR、标签白名单、承诺/关闭拦截、治理动作校验）；
4. 统一过 `p4Validate(agentKey, output)` 输出契约；
5. 附加 `_p4` 元数据。

本分支的生产调用处全部传 `nil`，即**只走确定性 Skill，不调用任何模型 API**。

JSON Schema 形式见 [`contracts/agent_result.schema.json`](../../../contracts/agent_result.schema.json)：`oneOf` 包含 `type_triage` / `evidence_check` / `label_owner` / `reply_draft` 四个输出以及流水线 `skipped` 占位。`tools/validate_p4_schemas.py` 用 `jsonschema`（Draft 2020-12）对静态快照里的全部 P4 输出做离线校验，并检查 `_p4` 的 1 Skill / 无 brain 元数据；该步骤已加入 tty-ci 的 `contracts` job。运行时仍以 `p4Validate` 的 Go schema adapter 为准。

契约校验重点：

- 类型识别：合法 `type` 枚举、`confidence` 在 `0..1`、证据片段 / 安全信号 / 注入信号 / 命中规则均为数组；`unknown` 必须 `fallback=human_triage` 且 `requires_human=true`；安全类不得没有安全信号。
- 证据核查：`status` 枚举；`checklist` / `missing` / `missing_labels` / `follow_up_questions` 必填；`present=false` 不带证据片段；`insufficient` 必须列出 `missing` 且给出追问项；`sufficient` 时 `missing` 为空。
- 标签负责人：`labels` 必须全部在标签规范表内；模块必须来自模块表；负责人候选必须是该模块的负责人或备份；类型缺失时只能输出 `needs-triage` 的待确认结果。
- 回复草稿：`needs_human_review=true`、`can_auto_post=false`；`promise_check.passed=true`；公开草稿不得包含承诺词或关闭表述；`draft_md` 与 `internal_note` 不能同时为空；安全类必须没有公开草稿。

失败行为：

| 场景 | 行为 |
|---|---|
| 类型不明 / 冲突 / 低置信 | `unknown` + `fallback=human_triage` + `requires_human=true` |
| 证据不足 | `status=insufficient`，列出 `missing` 与 `follow_up_questions` |
| 模块不明 | `status=pending_confirm`，标签加 `needs-confirm`，不指派负责人 |
| 类型结果缺失 | 标签侧只能 `needs-triage` 待确认；回复侧落人工复核 |
| 证据 / 标签前置结论缺失 | 回复侧生成内部人工复核说明，不生成公开草稿 |
| 承诺词 / 关闭表述 | 回复技能拦截；brain 输出还会被 `postGuard` 与契约校验双重拦截 |
| 安全类 | 不生成公开草稿，只生成内部升级建议与 P0 / `security-escalated` 标签 |

## 6. 最终 LLM 接入点

实现：

```go
type P4Brain interface {
    Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error)
}
```

把实现传入 `runP4SubAgent` 的第 3 个参数即可。Skill 始终会被调用一次；LLM 仅作为可选 brain，不替换边界、护栏与契约校验。

主 Agent 已按负责人要求在 tty 阶段收敛为**固定 4 路委托（每个子 Agent 1 个 Skill）+ 规则汇总**，不再在运行路径上调用 LLM；`buildMainPlanMock` / `aggregateMain` 是当前主 Agent，原有 `llmBuildMainPlan` / `llmAggregateMain` 保留给最终接入。详见 [`docs/agents/main/README.md`](../main/README.md)。

## 7. 测试

```powershell
cd backend
go test ./...
```

当前覆盖：

- 4 个子 Agent 的独立契约测试（`TestP4TypeTriageContract` / `TestP4EvidenceCheckContract` / `TestP4LabelOwnerContract` / `TestP4ReplyDraftContract`）；
- 32 条安全漏报回归样本全部命中安全路径或人工兜底（`TestP4SafetyRegressionAllCases`）；
- 类型不明、冲突、证据不足、模块不明、前置结论缺失、承诺词 / 关闭表述等失败行为；
- 标签 / 模块 / 负责人 / 证据 / 回复模板 / 模板占位符 / 32 条安全样本的数据一致性；
- 数据映射：13 条演示 Issue 跑通 `type_triage → evidence_check → label_owner → reply_draft` 并全部通过输出契约；
- mock 本地 Skill 流水线无 `_llm` 元数据；
- 否定安全表述（“不会自动关闭”）不被误判为承诺（`TestPromiseFilterAllowsNegatedSafetyStatements`）。

可选的 DeepSeek brain 冒烟测试（默认跳过；**不要把 key 写入任何文件**）：

```powershell
$env:P4_TEST_REMOTE_BRAIN = "1"
$env:P4_TEST_DEEPSEEK_API_KEY = "<key>"
go test ./... -run TestP4AgentsWithDeepSeekBrainSmoke -v
```

该测试会通过 `P4Brain` 把 `llmClassify` / `llmCheckEvidence` / `llmMatchLabels` / `llmBuildReply` 接入四个子 Agent，断言每个 Agent 仍调用 1 个 Skill、安全预检命中时不能改判、最终回复仍需人工审核且不能自动发布。测试同时经过 `postGuard` 与 `p4Validate`。

## 8. 与项目报告 / 截图要求的对应

| 要求 | 落点 |
|---|---|
| 4 个子 Agent（类型识别 / 证据核查 / 标签负责人 / 回复草稿） | `p4_agents.go` + 4 个 Skill |
| 4 个专属工具包 | `classify_issue` / `check_evidence` / `match_labels_and_owner` / `draft_reply` |
| 4 组数据规则 + 数据表随子 Agent 归属 | `p4_*_data.go` 四组数据文件；`seed.go` 只保留 P1/P2 数据 |
| 共用一套子 Agent 基座 | `runP4SubAgent` + `p4Validate` + 可选 `P4Brain` |
| 4 个子 Agent 独立通过契约测试 | 4 个独立 Contract 测试 + schema adapter |
| 安全类零漏 / 类型不明落人工 | 32 条安全回归 + 冲突 / 低置信测试 |
| 安全升级路径 | 安全标签 P0 / `security-escalated`、安全类无公开草稿、内部升级说明 |
| 证据不足、模块不明、前置缺失的失败行为 | 各 Agent 测试与契约校验 |
| 先不接最终 LLM | 生产调用传 `nil`；`P4Brain` 预留最终接入 |
| 分支铁律 | `AGENTS.md` / `TTY_BRANCH_POLICY.md` |

## 9. 分支铁律

详见仓库根目录的 `TTY_BRANCH_POLICY.md` 与 `AGENTS.md`：

- 只允许 `tty的雷霆测试分支`（唯一写入分支）与 `tty的代码`（PR base）；
- 不触碰 `main`、`p2-*`、`p3-*`、`p5-*`、`trae-*` 或任何其他分支/仓库；
- PR：`tty的雷霆测试分支` → `tty的代码`。
