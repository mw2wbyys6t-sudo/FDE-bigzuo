# IssuePilot 测试计划

## 1. 目标与原则

- **目标**：验证 IssuePilot 在「Yuyi 主智能体 + 4 个 dak 子智能体」分诊链路上的正确性、安全红线与可用性。
- **原则**：以可重复执行的代码测试与真实浏览器测试为准；纸面草稿不作为通过依据；未执行的测试如实标注。
- **红线**：安全类不得生成公开草稿；不得自动关闭 Issue；不得替维护者承诺；真实写回必须人工确认；只读访客写操作必须被服务端拒绝。

## 2. 测试分层

| 层级 | 工具 / 位置 | 覆盖内容 |
|---|---|---|
| 前端单元测试 | Vitest，`frontend/src/utils.test.ts` | 类型/标签/优先级展示、筛选、格式化、回归用例等纯函数 |
| 前端构建检查 | `vue-tsc --noEmit` + `vite build` | 类型检查与生产构建 |
| 端到端测试 | Playwright，`frontend/e2e/app.spec.ts` | 登录、总览、Issue 搜索、详情、报告下载、新建并分诊、团队/轨迹/规则/安全页面、读者权限 403 |
| Go 后端测试 | `go test ./...`，`backend/*_test.go` | 编排、P3 护栏、P4 子 Agent 契约、安全回归、LLM 适配、SQLite 持久化等 |
| 契约 Schema 校验 | `tools/validate_p4_schemas.py` | 5 份 JSON Schema 与 48 个 P4 AgentResult 样例 |
| 离线夹具校验 | `tests/validate_fixtures.py` | 5 份契约、18 个契约样例、60 条 Issue 用例、50 条安全用例 |
| CI | `.github/workflows/ci.yml` | 上述前端、Node、Go、契约与 E2E 全部自动执行 |

## 3. 环境与账号

- Node.js 20+（CI 使用 Node 20）、Go 1.22+、Python 3（仅 JSON Schema 校验）。
- 本地 E2E 使用 `ISSUEPILOT_MODE=mock`，不依赖外部 API Key；Playwright 自动构建并启动 `server-node/server.mjs`。
- 演示账号：维护者 `maintainer / issuepilot123`、安全负责人 `security / security123`、只读访客 `viewer / viewer123`。
- 线上演示站：<https://37qbicj6z2uopgjz3pz.traesite.cn>（Node 动态服务端，模型 Key 由服务端环境变量注入）。

## 4. 通过标准

1. 前端 25 项单测全部通过，`npm run build` 成功；
2. Playwright E2E 全部通过（无 flaky 重试依赖）；
3. Go 全量测试无失败（需远端 Key 的冒烟测试默认跳过并显式说明）；
4. Schema 校验 48/48，通过；夹具校验 136 项通过；
5. CI 在 `main` 的实际运行记录为成功；
6. 报告中未执行/未完成项如实记录，不写成已通过。

## 5. 责任分工

| 角色 | 负责人 | 测试职责 |
|---|---|---|
| 测试与验收负责人（P5） | 王文娜 | 测试计划、契约样例、Issue/安全用例、离线夹具校验、缺陷记录与发布检查清单 |
| 主智能体与护栏（P3） | 季沈怡 | 委托契约、证据核对、标签/负责人对账、审批绑定、安全冲突与承诺词拦截测试 |
| 子 Agent 与契约（P4） | 童天瑜 | 4 个 dak 单测、AgentResult Schema、P4 数据与接口测试、CI 契约校验 |
| 前端与工作台（P2） | 姚晔 | 前端单测、工作台/轨迹/安全/配置页面与可用性检查 |
| 集成与部署（P1/组长） | 朱胤陈 | Node 服务端、平台接入、协作/分享、E2E 接入、CI 与线上部署验证 |
