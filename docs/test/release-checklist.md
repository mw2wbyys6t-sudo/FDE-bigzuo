# 发布检查清单

## 必须通过

- [x] 单一前端：仅保留 `frontend/`（Vue 3 + Vite + TypeScript）；历史 React 原型已移除；
- [x] 运行时技术栈收敛：Vue 3 + Node.js 20 动态服务端 + Go 1.22+ 后端；Python 仅用于 Schema 校验；
- [x] 前端单测 25/25 通过；
- [x] 前端类型检查与生产构建通过；
- [x] Go 全量测试无失败（1 项需远端 Key 的冒烟测试默认跳过）；
- [x] P4 Schema 48/48 通过；
- [x] P5 离线夹具 136 项通过；
- [x] Playwright 端到端测试 5/5 通过；
- [x] CI 在 `main` 实际运行成功（含前端、Node 语法、Go、契约、E2E）；
- [x] 线上站点可访问，`/api/health` 正常，种子 Issue 可见；
- [x] 文档统一在 `docs/`，当前测试材料不含草稿占位。

## 已知限制（如实记录）

- 线上 Node 服务端协作/分享/会话数据为内存存储，重启会丢失；Go SQLite 持久化未迁移到线上 Node 服务端；
- 平台登录为个人访问令牌（PAT），不是 OAuth 一键授权；
- GitHub 匿名 API 存在限流；
- Go 与 Node 是两套实现，提示词与规则目标一致但尚未逐行等价；
- P5 extended 18 条安全样本尚未逐条接入运行时自动化；
- 当前 E2E 覆盖 5 条核心主链路，尚未覆盖真实 GitHub/GitLab/Gitee 写回与多角色协作全部分支（需外部令牌）；
- Go 远端 DeepSeek 冒烟测试默认跳过（需显式设置 `P4_TEST_REMOTE_BRAIN=1`）。
