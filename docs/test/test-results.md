# 测试实测结果（2026-12-31）

## 1. 本地自动化结果

| 测试层 | 命令 | 结果 |
|---|---|---|
| 前端单元测试 | `cd frontend && npm test` | 25/25 通过（`src/utils.test.ts`） |
| 前端类型检查与构建 | `cd frontend && npm run build` | `vue-tsc --noEmit` + Vite 构建成功 |
| 端到端测试 | `cd frontend && npm run test:e2e` | Playwright 5/5 通过（约 14.7 秒） |
| Go 后端测试 | `cd backend && go test ./... -count=1 -v` | 58 项：57 通过、1 跳过（`TestP4AgentsWithDeepSeekBrainSmoke`，需 `P4_TEST_REMOTE_BRAIN=1`）、0 失败 |
| P4 Schema 校验 | `python3 tools/validate_p4_schemas.py` | 48/48 通过 |
| 离线夹具校验 | `python3 tests/validate_fixtures.py` | 136 项检查全部通过（5 份契约、18 个样例、60 条 Issue、50 条安全） |
| Node 语法检查 | `node --check server-node/*.mjs` | 5 个服务端模块全部通过 |

E2E 用例（`frontend/e2e/app.e2e.ts`）：

1. 未登录跳转登录页，维护者登录后进入总览并看到种子 Issue；
2. Issue 工作台搜索、进入详情并下载 Markdown 报告；
3. 新建本地 Issue 后运行分诊，详情出现 Yuyi 裁决与 4 个 dak 结果；
4. 团队协作、运行轨迹、轨迹详情、规则与数据、安全中心页面访问；
5. 只读访客界面禁用写操作，服务端 `POST /api/issues` 返回 403。

## 2. GitHub Actions 实际运行

- 工作流：`.github/workflows/ci.yml`（触发条件：`push main` / `pull_request`）
- 成功运行：**CI #52946966949**（提交 `51c373c`，2026-12-31）
- 结果：`frontend`、`node-server`、`backend`、`contracts`、`e2e` 五个 job 全部成功。

修复记录：首次运行 `#52946624081` 中 `e2e`、`backend`、`contracts`、`node-server` 已成功，`frontend` 因 Vitest 默认误收集 `e2e/app.spec.ts` 报错；将 E2E 更名为 `app.e2e.ts` 并在 `playwright.config.ts` 设置 `testMatch: '**/*.e2e.ts'` 后，重新运行全部通过。

## 3. 线上部署验证

- 站点：<https://37qbicj6z2uopgjz3pz.traesite.cn>
- Deployment：`dep_6b362cb1064bbf0c6262ecea`（成功）
- `/api/health`：`status=ok`、`mode=api`、`version=0.5.0`、DeepSeek 已配置；
- 登录后 `/api/issues`：13 条种子 Issue 已载入；统计为 total 13、pending 1、awaitingReview 10、security 3、humanQueue 1、approved 1。

## 4. 仍未自动化项

- P5 扩展安全样本 18 条（`sec-33`–`sec-50`）尚未逐条接入运行时自动化；
- 真实 GitHub / GitLab / Gitee 写回与多角色协作全分支 E2E 需要外部平台令牌，尚未纳入自动测试；
- Go 远端 DeepSeek brain smoke 默认跳过（需显式设置 `P4_TEST_REMOTE_BRAIN=1`）。
