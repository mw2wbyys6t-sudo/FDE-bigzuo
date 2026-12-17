# IssuePilot · 开源社区 Issue 智能分诊多智能体系统

FDE 大作业 · 五人团队项目原型。

## 当前进度

- 已完成 **项目分析、调研与五人分工报告**：`IssuePilot-项目分析与五人分工报告.html`
- 已完成 **全栈可演示原型**：
  - 后端：FastAPI + Pydantic（`server/`），主 Agent + 4 个子 Agent 的远端大模型调用、安全预检、路由编排、审计日志与人工确认
  - 前端：React + Vite + TypeScript + Tailwind CSS + Recharts（`web/`），含 6 个页面
  - 契约：`contracts/`（Issue / 委托单 / 分诊结果 / 审计记录）
- 后续由 **P2** 在原型基础上完善后端（SQLite 持久化、API、静态托管与联调），P3/P4 调优远端 Agent 提示词与输出契约，P5 补全自动化测试。

## 大模型调用方式（重要）

**大模型调用统一走远端 OpenAI-compatible API，不在本地加载任何模型。**

- 默认 `ISSUEPILOT_MODE=api`：在本地 `.env` 配置 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL` 后，主 Agent 与 4 个子 Agent 的推理全部通过远端 HTTP API 完成。
- Key 只从 `.env` / 进程环境读取，不写进代码、日志或前端；`.env` 已被 `.gitignore` 忽略，仓库只提交 `.env.example`。
- 未配置模型 API 时，分诊接口返回明确的 `503` 提示，**不会静默改用本地规则替身**；系统不会在本地运行模型。
- `ISSUEPILOT_MODE=mock` 仅作为**自动化测试 / 离线演示**的确定性替身，需要显式开启，不是运行时回退。
- P1 的安全预检、承诺词拦截与 32 条安全回归用例属于确定性安全护栏（规则代码，不是本地大模型），用于保证安全零漏报与治理红线。

### 配置示例

```bash
cp .env.example .env
# 编辑 .env，填入远端 API 配置（不要把 Key 发到聊天里，也不要提交 .env）
# ISSUEPILOT_MODE=api
# LLM_BASE_URL=https://api.deepseek.com/v1
# LLM_API_KEY=sk-...
# LLM_MODEL=deepseek-chat
```

常见 OpenAI-compatible 网关：DeepSeek、通义千问 compatible-mode、火山方舟、OpenAI 等，只需替换 `LLM_BASE_URL` / `LLM_MODEL` / `LLM_API_KEY`。

## 基于 Harness 的统一智能体框架（IAH v1）

所有智能体统一运行在 **IssuePilot Agent Harness（IAH v1）** 中，由 `server/harness.py` 提供 Harness 运行时：

- **Harness Loop**：`context_isolation → pre_skill → model_call → post_guardrail → contract_validation → audit`；
- 主 Agent + 4 个子 Agent 全部通过 `server/agent_framework.py` 的 `run_agent_json()` 调用远端模型，并必须经过 Harness 的前置 Skill、后置护栏与契约校验；
- 统一 Skill 白名单（只读）、步骤预算（max_steps=8）、模型与耗时观测、失败升级人工；
- 后置护栏：安全预检 OR、证据一致性、标签白名单、承诺词 / 关闭表述拦截、治理动作裁决；
- P1 编排器位于 Harness 外层，负责路由、并行、超时与降级；
- 网页「规则与数据 → Harness 框架」页签可查看 Harness Loop、核心组件、5 个 Agent、7 个 Skill；轨迹详情展示每个 Agent 的 Harness 步骤。

## 五人分工摘要

| 成员 | 负责 |
|---|---|
| P1 统筹（你） | 编排底座（3 个底座 Skill）、契约、安全治理、集成验收 |
| P2 设计 / 前端 / 后端完善 | 6 个页面设计与实现 + FastAPI / SQLite / API / 联调完善 |
| P3 主 Agent | 主 Agent 设计与实现（入口理解、委托规划、汇总裁决、最终建议） |
| P4 子 Agent | 4 个子 Agent 的设计与实现（类型识别、证据核查、标签负责人、回复草稿）+ 4 个工具包 |
| P5 测试 / 修复 | 单测、契约、集成、E2E、安全漏报回归；以 `test:` / `fix:` 为主 |

治理红线：**系统只出分诊建议与回复草稿；不自动关闭 Issue；不替维护者承诺；所有写回需人工确认；安全类不生成公开回复草稿。**

## 快速开始

环境要求：Python 3.11+（已用 3.14 验证）、Node.js 20+（已用 24 验证）。

### 1. 配置远端模型并启动后端

```bash
cp .env.example .env   # 填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL
python3 -m pip install -r server/requirements.txt
python3 server/app.py
# API: http://127.0.0.1:8000/api/health
# 若 web/dist 已构建，直接访问 http://127.0.0.1:8000/ 即可看到完整页面
```

远端模型模式下，种子 Issue 启动时均为 `pending`，在 Issue 工作台逐条点击「运行分诊」即可调用远端模型；模型调用失败或输出不符合契约时会自动转人工并记录审计，不会静默走本地规则。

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

### 4. 仅离线测试 / 演示（不调用模型）

```bash
ISSUEPILOT_MODE=mock python3 server/app.py
# 显式 Mock 模式：确定性规则替身，预置演示数据，仅用于自动化测试与离线演示。
```

## 演示路径（约 3 分钟）

1. **总览**：查看待人工确认、安全 P0 插队、类型分布与近 7 天趋势；未配置模型 API 时会有明确配置提示。
2. **Issue 工作台**：安全类置顶；筛选/搜索；可新建模拟 Issue；点击「运行分诊」调用远端模型。
3. **安全 Issue**（如 `#1287`）：查看 P0 升级路径；不生成公开回复草稿；仅允许标签 / 负责人写回。
4. **普通 bug**（如 `#1284`）：查看主 Agent 汇总 + 4 个子 Agent 结果、证据不足追问、标签与负责人候选。
5. **人工确认**：勾选白名单动作并确认（模拟写回）；打回人工；系统不提供关闭能力。
6. **运行轨迹**：查看每个 Agent 的输入摘要、输出 JSON、命中规则、模型与耗时。
7. **安全中心**：32 条安全漏报回归用例、承诺词拦截与红线自检全部通过。

## 页面

| 路由 | 页面 | 说明 |
|---|---|---|
| `/` | 分诊总览 | KPI、类型分布、7 天趋势、安全队列、Agent 健康、最近活动 |
| `/issues` | Issue 工作台 | 队列、搜索筛选、新建模拟 Issue、运行分诊 |
| `/issues/:id` | 分诊详情 | Issue 原文、主 Agent 汇总、4 个子 Agent 结果、人工确认 |
| `/traces` | 运行轨迹 | 全部分诊 trace 列表 |
| `/traces/:traceId` | 轨迹详情 | 时间线、输出 JSON、审计记录、运行模式与模型 |
| `/config` | 规则与数据 | **智能体框架（IAF v1：5 Agent / 7 Skill / 模型接入）**、标签表、模块与负责人、路由表、类型规则、回复模板 |
| `/security` | 安全中心 | 安全队列、SOP、安全回归、红线自检 |

## 主要 API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 + 模型接入状态（不返回 Key） |
| GET | `/api/stats` | 总览统计 |
| GET | `/api/issues` | Issue 列表（支持 `q` / `type` / `status`） |
| POST | `/api/issues` | 新建模拟 Issue |
| GET | `/api/issues/{id}` | Issue 详情 + 分诊结果 + 轨迹 |
| POST | `/api/issues/{id}/triage` | 运行分诊（远端主 Agent + 4 个子 Agent；未配置模型返回 503） |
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
│  ├─ config.py                             # 配置加载（.env / 环境变量，不打印 Key）
│  ├─ llm.py                                # 远端 OpenAI-compatible 客户端
│  ├─ harness.py                            # IAH v1 Harness 运行时（context/pre-skill/guard/contract/audit）
│  ├─ agent_framework.py                    # AgentSpec 注册表 + 统一远端调用入口
│  ├─ core.py                               # 预检 / 主 Agent / 4 子 Agent / 安全回归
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

- 远端模型模式下，主 Agent 与 4 个子 Agent 的推理全部走远端 API；P1 安全预检、路由、契约校验、审计与承诺词过滤为确定性护栏。
- 原型阶段写回均为模拟动作，不写入真实 GitHub 仓库。
- 后端当前使用内存存储（重启重置），由 P2 后续完善 SQLite 持久化与联调。
- 更多设计依据、调研与四天计划见 [项目分析与五人分工报告](IssuePilot-项目分析与五人分工报告.html)。
