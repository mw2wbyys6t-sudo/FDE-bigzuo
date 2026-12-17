# IssuePilot · 开源社区 Issue 智能分诊多智能体系统

FDE 大作业 · 五人团队项目原型（Mock 模式，无需真实 API Key 即可完整演示）。

## 当前进度

- 已完成 **项目分析、调研与五人分工报告**：`IssuePilot-项目分析与五人分工报告.html`
- 已完成 **全栈可演示原型**：
  - 后端：FastAPI + Pydantic（`server/`），含主 Agent + 4 个子 Agent 的确定性 Mock 流程、安全回归、审计日志与人工确认
  - 前端：React + Vite + TypeScript + Tailwind CSS + Recharts（`web/`），含 6 个页面
  - 契约：`contracts/`（Issue / 委托单 / 分诊结果 / 审计记录）
- 后续由 **P2** 在原型基础上完善后端（SQLite 持久化、API、静态托管与联调），P3/P4 替换真实 LLM Agent 实现，P5 补全自动化测试。

## 五人分工摘要

| 成员 | 负责 |
|---|---|
| P1 统筹（你） | 编排底座（3 个底座 Skill）、契约、安全治理、集成验收 |
| P2 设计 / 前端 / 后端完善 | 6 个页面设计与实现 + FastAPI / SQLite / API / 联调完善 |
| P3 主 Agent | 主 Agent 设计与实现（入口理解、委托规划、汇总裁决、最终建议） |
| P4 子 Agent | 4 个子 Agent 的设计与实现（类型识别、证据核查、标签负责人、回复草稿）+ 4 个工具包 |
| P5 测试 / 修复 | 单测、契约、集成、E2E、安全漏报回归；以 `test:` / `fix:` 提交为主 |

治理红线：**系统只出分诊建议与回复草稿；不自动关闭 Issue；不替维护者承诺；所有写回需人工确认；安全类不生成公开回复草稿。**

## 快速开始

环境要求：Python 3.11+（已用 3.14 验证）、Node.js 20+（已用 24 验证）。

### 1. 启动后端

```bash
python3 -m pip install -r server/requirements.txt
python3 server/app.py
# API: http://127.0.0.1:8000/api/health
# 若 web/dist 已构建，直接访问 http://127.0.0.1:8000/ 即可看到完整页面
```

### 2. 前端开发模式（可选）

```bash
cd web
npm install
npm run dev
# http://127.0.0.1:5173 ，/api 已代理到 127.0.0.1:8000
```

### 3. 构建前端并由后端托管

```bash
cd web && npm run build && cd ..
python3 server/app.py
# 打开 http://127.0.0.1:8000/
```

## 演示路径（约 3 分钟）

1. **总览**：查看待人工确认、安全 P0 插队、类型分布与近 7 天趋势。
2. **Issue 工作台**：安全类置顶；筛选/搜索；可新建模拟 Issue。
3. **安全 Issue**（如 `#1287`）：查看 P0 升级路径；不生成公开回复草稿；仅允许标签 / 负责人写回。
4. **普通 bug**（如 `#1284`）：查看主 Agent 汇总 + 4 个子 Agent 结果、证据不足追问、标签与负责人候选。
5. **人工确认**：勾选白名单动作并确认（模拟写回）；打回人工；系统不提供关闭能力。
6. **运行轨迹**：查看每个 Agent 的输入摘要、输出 JSON、命中规则与审计记录。
7. **安全中心**：32 条安全漏报回归用例、承诺词拦截与红线自检全部通过；可查看失败/漏报为 0。

## 页面

| 路由 | 页面 | 说明 |
|---|---|---|
| `/` | 分诊总览 | KPI、类型分布、7 天趋势、安全队列、Agent 健康、最近活动 |
| `/issues` | Issue 工作台 | 队列、搜索筛选、新建模拟 Issue、运行分诊 |
| `/issues/:id` | 分诊详情 | Issue 原文、主 Agent 汇总、4 个子 Agent 结果、人工确认 |
| `/traces` | 运行轨迹 | 全部分诊 trace 列表 |
| `/traces/:traceId` | 轨迹详情 | 时间线、输出 JSON、审计记录 |
| `/config` | 规则与数据 | 标签表、模块与负责人、路由表、类型规则、回复模板 |
| `/security` | 安全中心 | 安全队列、SOP、安全回归、红线自检 |

## 主要 API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 |
| GET | `/api/stats` | 总览统计 |
| GET | `/api/issues` | Issue 列表（支持 `q` / `type` / `status`） |
| POST | `/api/issues` | 新建模拟 Issue |
| GET | `/api/issues/{id}` | Issue 详情 + 分诊结果 + 轨迹 |
| POST | `/api/issues/{id}/triage` | 运行分诊（主 Agent + 4 个子 Agent） |
| POST | `/api/issues/{id}/approve` | 人工确认写回（仅白名单动作；`close_issue` 会被 400 拦截） |
| POST | `/api/issues/{id}/reject` | 打回人工队列 |
| GET | `/api/traces` / `/api/traces/{traceId}` | 轨迹列表 / 详情 |
| GET | `/api/audit` | 审计记录（可按 `issue_id` / `trace_id` 过滤） |
| GET | `/api/config` | 规则与数据 |
| GET | `/api/security` | 安全队列 + 安全回归 + 红线自检 |

## 目录结构

```text
.
├─ IssuePilot-项目分析与五人分工报告.html   # 项目方案报告
├─ contracts/                               # 4 份 JSON Schema 契约（P1 维护）
├─ server/                                  # FastAPI 原型（后续 P2 完善后端）
│  ├─ app.py                                # API 路由与静态托管
│  ├─ core.py                               # 预检 / 主 Agent / 4 子 Agent / 安全回归（Mock）
│  ├─ seed.py                               # 种子 Issue、标签、模块、负责人、回归用例
│  ├─ store.py                              # 内存存储（后续替换 SQLite）
│  └─ requirements.txt
├─ web/                                     # React 工作台
│  ├─ src/pages/                            # 6 个页面
│  ├─ src/components/                       # 布局与通用 UI
│  └─ dist/                                 # 构建产物（git 忽略）
├─ .env.example                             # 环境变量示例（真实 .env 不入库）
└─ .gitignore
```

## 说明

- 原型为 **确定性 Mock 实现**：不调用真实 LLM，不写入真实 GitHub 仓库；所有标签、负责人、评论写回均为模拟动作。
- 真实模型配置只写在本地 `.env`（参考 `.env.example`），由 P1 统一维护，前端不接触 Key。
- 安全类、提示注入与关闭诱导弹窗均可在安全中心与 Issue 详情中复现；`POST /api/issues/{id}/approve` 传入 `close_issue` 会被拒绝。
- 更多设计依据、调研与四天计划见 [项目分析与五人分工报告](IssuePilot-项目分析与五人分工报告.html)。
