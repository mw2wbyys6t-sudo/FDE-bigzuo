# tty 分支铁律（Hard Rule）

> 本文件是本工作区/本分支的硬性约束，优先级高于普通开发说明。
> 它同时写在 `AGENTS.md` 和 `tools/check_tty_branch.py` 中，供后续参与者/自动化代理读取。

## 只允许使用的两个分支

| 分支 | 用途 | 是否允许写入 |
| --- | --- | --- |
| `tty的雷霆测试分支` | 本工作流所有代码、测试、文档和提交的唯一落点 | ✅ 允许，且必须 |
| `tty的代码` | PR 的目标分支（base） | ✅ 仅作为 PR 目标；不在本工作流中直接改写 |

## 禁止使用/修改

以下分支和其他任何仓库都不得被写入、推送、合并、reset 或 force-push：

- `main`
- `p2-design-web-backend`
- `p3/complete-delegation-contract`
- `p5-test-dev-wwn01`
- `p5-test-pr-wwn01`
- `trae/agent-ThEKTJ`
- 以及未来出现的任何不属于 tty 的其他分支

## 基线来源

`tty的雷霆测试分支` 以 `main` 当前原型为只读基线一次性导入。导入完成后：

- 不再读取/修改 `main` 上的代码；
- 后续所有 P4 实现、删改、优化、测试和文档只提交到 `tty的雷霆测试分支`；
- 最终 PR 只从 `tty的雷霆测试分支` 指向 `tty的代码`。

## 每次操作前的自检

```powershell
git rev-parse --abbrev-ref HEAD
```

当前分支必须是 `tty的雷霆测试分支`（或为了开 PR 而临时查看的 `tty的代码`）。若命令输出任何其他分支：

1. 立即停止写入；
2. 不要 stash/pop、reset、merge 到其他分支；
3. 切回 `tty的雷霆测试分支` 后继续。

也可以运行：

```powershell
python tools/check_tty_branch.py
```

## PR 规则

- head：`tty的雷霆测试分支`
- base：`tty的代码`
- 禁止向 `main` 或其他分支提 PR；
- 若需要多个 PR，只通过 tty 两个分支之间合并/更新实现，不得引入第三个分支或第二个仓库。

## 对本项目的 P4 约束

- 4 个子 Agent 每个只调用 1 个 Skill；
- 主 Agent 保持简单，不做隐含的复杂编排；
- 当前阶段不接最终 LLM；只保留可注入的 `P4Brain` 接口，最终 LLM 由项目负责人接入；
- 密钥只放在本地环境变量/未跟踪的 `.env`，绝不进入仓库、日志或 PR。
