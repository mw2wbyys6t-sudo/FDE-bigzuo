# IssuePilot 文档索引

项目全部文档、报告与测试材料统一收敛在 `docs/` 目录；根目录只保留 [README.md](../README.md) 作为项目总入口。

## 报告与交付物（`docs/reports/`）

| 文件 | 说明 |
|---|---|
| `第6组_IssuePilot_项目报告.docx` | 完整版小组项目报告（Word，V1.3） |
| `第6组_IssuePilot_项目报告.pdf` | 完整版小组项目报告（PDF，V1.3，70 页） |
| `第6组_IssuePilot_项目报告_精简版.docx` | 精简版项目报告（Word） |
| `第6组_IssuePilot_项目报告_精简版.pdf` | 精简版项目报告（PDF） |
| `IssuePilot-项目分析与五人分工报告.html` | 项目分析、方案设计与五人分工 HTML 报告 |

## 智能体与架构（`docs/agents/`）

- `agents/main/README.md`：主智能体 Yuyi 的职责、委托契约、护栏与测试；
- `agents/sub/README.md`：4 个 dak 子智能体、确定性 Skill、契约与验证。

## 设计（`docs/design/`）

- `P2-设计系统与后端完善.md`；
- `P2-可用性走查与接口自测清单.md`。

## 部署（`docs/deploy/`）

- `compose.md`：Docker / Compose 部署说明。

## 测试材料（`docs/test/`）

- `p5/`：P5 测试计划、契约测试、E2E 场景、安全漏报回归、缺陷记录、发布检查清单与交接文档；
- `p5/local-measured-records/`：本地实测记录；
- `fixtures/`：v0 Issue / 安全回归用例目录草稿。

## 历史归档（`docs/archive/`）

- `tty-workstream/`：P4 阶段旧分支硬规则（已过时，仅追溯）；
- `legacy-branch-docs/`：旧分支独有 P5 过程草稿（仅追溯）。

当前代码基线为 `main`；运行时技术栈统一为 Vue 3 + Node.js 20 动态服务端 + Go 后端。
