# IssuePilot 文档索引

项目全部文档、报告与测试材料统一收敛在 `docs/` 目录；根目录只保留 [README.md](../README.md) 作为项目总入口。

## 报告与交付物（`docs/reports/`）

| 文件 | 说明 |
|---|---|
| `第6组_IssuePilot_项目报告.docx` | 完整版小组项目报告（Word，V1.4） |
| `第6组_IssuePilot_项目报告.pdf` | 完整版小组项目报告（PDF，V1.4，74 页） |
| `第6组_IssuePilot_项目报告_精简版.docx` | 精简版项目报告（Word，V1.1） |
| `第6组_IssuePilot_项目报告_精简版.pdf` | 精简版项目报告（PDF，V1.1，6 页） |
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

当前只保留正式、可执行的测试文档（索引见 `docs/test/README.md`）：

- `test-plan.md`：测试分层、环境、通过标准与责任分工；
- `contract-and-fixtures.md`：5 份 Schema、18 个契约样例、60 条 Issue 用例与 50 条安全用例；
- `security-regression.md`：32 条基线、18 条扩展、红线与承诺词校验；
- `e2e-test-plan.md`：Playwright 端到端场景与 CI 集成；
- `test-results.md`：实测结果与 CI 记录；
- `release-checklist.md`：发布检查与已知限制。

真实测试代码与数据位于 `frontend/e2e/`、`frontend/src/utils.test.ts`、`backend/*_test.go`、`contracts/`、`tests/fixtures/`。

## 历史归档（`docs/archive/`）

- `tty-workstream/`：P4 阶段旧分支硬规则（已过时，仅追溯）；
- `legacy-branch-docs/`：旧分支独有 P5 过程草稿（仅追溯）；
- `test-drafts/`：旧 `docs/test/p5` 测试草稿与本地过程记录（仅追溯，不再作为验收依据）。

当前代码基线为 `main`；运行时技术栈统一为 Vue 3 + Node.js 20 动态服务端 + Go 后端。
