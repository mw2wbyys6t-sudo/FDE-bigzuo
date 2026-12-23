# 主 Agent · 固定四路委托与规则汇总（tty 阶段）

> 原报告归属：P3（主 Agent）
> 当前 tty 阶段按负责人要求收敛：**主 Agent 也只做简单委托与汇总，不接最终 LLM**。
> 分支：仅 `tty的雷霆测试分支` → `tty的代码`。

## 1. 当前行为

`runPipeline`（`backend/agent.go`）中的主 Agent 只有两个动作：

1. **委托规划**：`buildMainPlanMock(issue)` 固定生成 4 个委托单，每个子 Agent 对应 1 个 Skill；
2. **汇总裁决**：`aggregateMain(...)` 读取 4 路子 Agent 结果，按规则产出最终分诊建议、决策与下一步。

`runPipeline` 当前**不创建 LLM 客户端、不要求 API Key**；默认 `ISSUEPILOT_MODE=mock`（本地 Skill / 规则）。即使显式写 `api`，当前阶段也不会调用模型。

## 2. 委托映射（每个子 Agent 1 个 Skill）

| 子 Agent | agent_key | 唯一 Skill | 失败行为 |
|---|---|---|---|
| 类型识别 | `type_triage` | `classify_issue` | unknown / 冲突 → `human_triage` |
| 证据核查 | `evidence_check` | `check_evidence` | 证据不足 → 追问 |
| 标签负责人 | `label_owner` | `match_labels_and_owner` | 模块不明 → `pending_confirm` |
| 回复草稿 | `reply_draft` | `draft_reply` | 前置缺失 / 承诺词 → 人工复核或拦截 |

委托单字段：`agent`、`agent_key`、`skill`、`owner`、`goal`、`permission`、`expected`、`done`。`delegation_check` 为“固定 4 路委托：每个子 Agent 只调用 1 个 Skill”。

## 3. 治理红线

- 不自动关闭 Issue，所有写回必须人工确认；
- 不替维护者承诺；安全类不生成公开回复草稿；
- 类型不明、证据不足、模块不明、任一前置缺失都落人工；
- 失败时写统一兜底审计，不静默改用其他结论。

## 4. 最终 LLM 接入

原有主 Agent LLM 适配仍保留在 `backend/agent.go`：

- `llmBuildMainPlan(issue, client)`：主 Agent 委托规划；
- `llmAggregateMain(issue, typeResult, evidence, labelResult, replyResult, pre, client)`：主 Agent 汇总。

负责人接入时可任选其一：

1. 在 `runPipeline` 中恢复 LLM 分支，使用上述两个适配函数；
2. 用自己的实现替换 `buildMainPlanMock` / `aggregateMain`；
3. 为子 Agent 配置 `P4Brain` 后，主 Agent 仍只负责委托与汇总。

接入时再设置 `ISSUEPILOT_MODE=api`、填写对应 `LLM_*` 配置，并按实际接入方式调整 README 与运行模式提示。

## 5. 测试

```powershell
cd backend
go vet ./...
go test -count=1 ./...
```

覆盖主 Agent：

- `TestMainAgentPlanIsFourSimpleDelegations`：4 个子 Agent、一一对应的 skill、owner=P4；
- `TestMainAgentDelegationCheck`：固定四路委托说明；
- `TestPipelineUsesNoLLMForMainOrSubAgents`：无 LLM 配置也能跑通，且没有任何 `_llm` 元数据；
- `TestDefaultModeIsLocalSkills`：默认 `ISSUEPILOT_MODE` 为 `mock`；
- `TestTriageAPIRunsWithoutLLMKey`：无 `.env`、无 API Key 直接调用 triage handler 成功，HTTP 200 且无 `_llm`。

## 6. 分支铁律

详见仓库根目录的 `TTY_BRANCH_POLICY.md` 与 `AGENTS.md`：

- 只允许 `tty的雷霆测试分支`（唯一写入分支）与 `tty的代码`（PR base）；
- 不触碰 `main`、`p2-*`、`p3-*`、`p5-*`、`trae-*` 或任何其他分支/仓库。
