# 端到端测试方案（Playwright）

## 1. 位置与运行方式

- 测试代码：`frontend/e2e/app.e2e.ts`
- 配置：`frontend/playwright.config.ts`
- 命令：

```bash
cd frontend
npm run test:e2e
```

`npm run test:e2e` 会先执行 `vue-tsc --noEmit && vite build`，Playwright 再自动启动 `node ../server-node/server.mjs`（`ISSUEPILOT_MODE=mock`、端口 8799），连接真实浏览器执行用例；不依赖 DeepSeek Key。

## 2. 环境

- 浏览器：Playwright Chromium（CI 中通过 `npx playwright install --with-deps chromium` 安装）；
- 服务端：Node.js 20 动态服务端，mock 模式；启动时载入 `frontend/public/demo-data.json` 种子 Issue/分诊/轨迹；
- 账号：维护者 `maintainer / issuepilot123`，只读访客 `viewer / viewer123`。

## 3. 场景清单

| # | 场景 | 关键断言 |
|---|---|---|
| 1 | 未登录跳转登录页 → 维护者登录 → 总览 | 未登录跳转 `#/login`；登录后 H1「分诊总览」；出现「需要优先关注」「智能体运行状态」与种子 Issue #1287 |
| 2 | Issue 工作台搜索 → 详情 → 下载 Markdown 报告 | 搜索 `SQL` 命中 #1287；详情有「Yuyi · 汇总与裁决」「4 个 dak 结果」；下载文件名以 `.md` 结尾 |
| 3 | 新建本地 Issue → 运行分诊 | 弹窗创建成功进入详情；运行分诊后出现 Yuyi 裁决、4 个 dak 结果与「人工确认」 |
| 4 | 团队协作 / 运行轨迹 / 轨迹详情 / 规则与数据 / 安全中心 | 各页 H1 与关键区块可见（团队成员与分享链接、分诊轨迹列表、执行时间线、智能体分工、红线自检、安全漏报回归用例） |
| 5 | 只读访客权限 | 界面提示只读并禁用「新建本地 Issue」；用其会话直接请求 `POST /api/issues` 返回 403 |

## 4. CI 集成

`.github/workflows/ci.yml` 中 `e2e` job 在 `push main` 与 `pull_request` 时执行：

1. 安装 frontend 依赖；
2. `npx playwright install --with-deps chromium`；
3. `npm run test:e2e`；
4. 失败时上传 `frontend/playwright-report/` 作为构建产物。

## 5. 本地结果

2026-12-31 实测：5/5 通过，耗时约 14.7 秒；GitHub Actions `ci` 运行 **#52946966949**（提交 `51c373c`）五个 job 全部成功。详细记录见 [test-results.md](test-results.md)。
