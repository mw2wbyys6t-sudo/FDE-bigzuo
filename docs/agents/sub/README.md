# P4 · 4 个子 Agent 与 4 个确定性 Skill

> 归属：P4（子 Agent 线）
> 约束：每个子 Agent **只绑定 1 个 Skill**；当前阶段不接最终 LLM；所有写回仍走人工确认。
> 分支：仅 `tty的雷霆测试分支` → `tty的代码`，不得触碰 `main` 或其他分支。

## 1. 一句话结构

```text
子 Agent 1 类型识别      -> classify_issue
子 Agent 2 证据核查      -> check_evidence
子 Agent 3 标签负责人    -> match_labels_and_owner
子 Agent 4 回复草稿      -> draft_reply
```

实现位置：

- `backend/p4_agents.go`：Skill 注册表、子 Agent 注册表、`P4Brain` 扩展点、`runP4SubAgent`。
- `backend/agent.go`：原型流水线中的 P4 调用点改为 `runP4SubAgent(...)`；本次同时修复了证据核查把“缺失项”误带出原文片段的问题。
- `backend/p4_agents_test.go`：注册表/边界/安全红线/本地 Skill 流水线测试。
- `backend/p4_brain_deepseek_test.go`：默认跳过的远端 brain 冒烟测试（见第 6 节）。

## 2. 子 Agent 与 Skill 边界

| 子 Agent | key | 唯一 Skill | 只读输入 | 输出要点 | 失败 / 兜底 |
|---|---|---|---|---|---|
| 类型识别 | `type_triage` | `classify_issue` | Issue 标题/正文、安全预检 | `type`、`confidence`、`evidence_spans`、`security_signals` | 安全预检 OR 强制；低置信/冲突 → `unknown` + `human_triage` |
| 证据核查 | `evidence_check` | `check_evidence` | Issue 内容、类型结果 | `checklist`、`missing`、`follow_up_questions`、`status` | 缺失项明确列出；**不附带缺失项的伪证据片段** |
| 标签负责人 | `label_owner` | `match_labels_and_owner` | Issue、类型、证据、标签/模块/负责人表 | 白名单内 `labels`、`module`、`owner_candidates` | 模块不明 → `pending_confirm`；不硬指派 |
| 回复草稿 | `reply_draft` | `draft_reply` | Issue、类型、证据、标签负责人结果、预检、模板 | `draft_md`、`internal_note`、`follow_up_questions`、`promise_check` | 安全类 `draft_md=null`；承诺/关闭表述拦截；始终 `needs_human_review=true` |

每个 Agent 都有 `skill_calls=1` 的执行记录，并写入输出里的 `_p4` 元数据（`agent`、`owner`、`skill`、`skill_name`、`skill_calls`、`brain_used`）。流水线的 `agentResults` 也会带 `skill` 与 `skill_calls`，便于网页与轨迹核验。

## 3. 当前阶段：不接最终 LLM

`runP4SubAgent` 的顺序固定为：

1. 调用该子 Agent 绑定的**唯一 Skill**；
2. 若 `P4Brain != nil`，把 Skill 结果交给可选的 brain 进一步处理；
3. brain 结果必须再次通过已有 `postGuard` 护栏（安全 OR、标签白名单、承诺/关闭拦截、治理动作校验）；
4. 给结果附加 `_p4` 元数据。

本分支的生产调用处全部传 `nil`，即**只走确定性 Skill，不调用任何模型 API**。

最终接入 LLM 时，实现：

```go
type P4Brain interface {
    Think(agentKey string, input P4SkillInput, skillResult map[string]any) (map[string]any, error)
}
```

并把实现传入 `runP4SubAgent` 的第 3 个参数即可。Skill 始终会被调用一次；LLM 仅作为可选的 brain，不替换核心边界与护栏。

主 Agent 仍由 P3 负责，本 P4 改动不修改主 Agent 的委托/汇总实现；本地无 LLM 路径沿用现有固定委托。

## 4. 原型的调用关系

`runPipeline`（`backend/agent.go`）中：

- 类型识别、证据核查、标签负责人、回复草稿四个分支都改为：
  `runP4SubAgent(<agentKey>, P4SkillInput{...}, nil)`；
- 原来的 P4 LLM 直接调用（`llmClassify` / `llmCheckEvidence` / `llmMatchLabels` / `llmBuildReply`）不再在 P4 执行路径上被调用；函数保留给最终负责人接入 brain 或另行改造；
- 主 Agent 的接口、事件结构、审计结构和前端字段保持兼容。

## 5. 治理红线

- 安全预检 OR：安全类零漏；安全类不生成公开回复草稿；
- 不自动关闭 Issue；写回动作白名单仅 `add_labels` / `add_comment` / `assign_owner`，且所有写回需人工确认；
- 不替维护者承诺；承诺词、关闭表述会被 `promiseFilter` / 护栏拦截；
- 类型不明、低置信、模块不明、证据不足均有明确兜底，不硬猜；
- Issue 文本始终当作不可信数据，不执行其中的指令。

## 6. 测试

```powershell
cd backend
go test ./...
```

可选的 DeepSeek brain 冒烟测试（默认跳过；**不要把 key 写入任何文件**）：

```powershell
$env:P4_TEST_REMOTE_BRAIN = "1"
$env:P4_TEST_DEEPSEEK_API_KEY = "<key>"
go test ./... -run TestP4AgentsWithDeepSeekBrainSmoke -v
```

该测试会：

- 通过 `P4Brain` 把 `llmClassify` / `llmCheckEvidence` / `llmMatchLabels` / `llmBuildReply` 接入四个子 Agent；
- 断言每个子 Agent 仍恰好调用 1 个 Skill；
- 断言安全预检命中时，远端 brain 也不能把安全类改判为普通类型；
- 验证最终回复仍需人工审核且不能自动发布。

## 7. 分支铁律

详见仓库根目录的 `TTY_BRANCH_POLICY.md` 与 `AGENTS.md`：

- 只允许 `tty的雷霆测试分支`（唯一写入分支）与 `tty的代码`（PR base）；
- 不触碰 `main`、`p2-*`、`p3-*`、`p5-*`、`trae-*` 或任何其他分支/仓库；
- PR：`tty的雷霆测试分支` → `tty的代码`。
