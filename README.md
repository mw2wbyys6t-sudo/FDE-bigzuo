# IssuePilot · 开源社区 Issue 智能分诊多智能体系统

> FDE 大作业 · 五人团队项目 · 基于 Harness 的多智能体 Issue 分诊工作台
>
> **定位**：让开源社区维护者从每天约两小时的人工分诊中解放出来。系统只出分诊建议与回复草稿；安全类零漏并优先升级；**不自动关闭 Issue，不替维护者承诺，所有写回必须人工确认**。
>
> **tty 分支当前阶段**：主 Agent 与 4 个子 Agent 均走本地确定性 Skill / 规则（默认 `ISSUEPILOT_MODE=mock`），**不需要 API Key**；最终 LLM 由负责人通过 `P4Brain` 与主 Agent 接入点补上。下文出现的“远端模型 / 多厂商 LLM 配置”描述的是最终接入目标。

| 维度 | 当前状态 |
|---|---|
| 团队规模 | 5 人（P1 统筹 / P2 设计·前端·后端完善 / P3 主 Agent / P4 4 个子 Agent / P5 测试·修复） |
| Agent 与 Skill | 1 个主 Agent（当前：固定 4 路委托 + 规则汇总，最终可接 LLM）+ 4 个子 Agent；7 个确定性 Skill（3 底座 + 4 工具包） |
| 统一框架 | IssuePilot Agent Harness（IAH v1）：所有 Agent 在 Harness 中运行 |
| 大模型接入 | 当前阶段：本地 Skill / 规则，不调用 LLM；远端 OpenAI-compatible API 配置保留给最终接入 |
| Web 原型 | **Vue 3 + Vite + TypeScript + Element Plus + ECharts**，共 6 个页面 + Harness 框架页签 |
| 后端原型 | **Go 1.22+（stdlib net/http）** + Harness + 本地 Skill + 可选远端 LLM 客户端（最终接入）；内存存储，后续由 P2 完善 SQLite；已提供 Dockerfile |
| 安全回归 | 32/32 安全漏报回归命中安全路径或人工兜底，漏报 0；5/5 红线自检通过 |
| 在线演示 | 项目报告：<https://37qb36mq105nud1qkt8.traesite.cn>；Vue 工作台（公开演示快照）：<https://37qbicj6z2uopgjz3pz.traesite.cn> |

## 主分支最新更新说明

`main` 主分支已同步全部最新成果（`trae/agent-ThEKTJ` 功能分支与 `main` 一致）：

- **前端全面迁移到 Vue 3**：Vue 3 + Vite + TypeScript + Element Plus + ECharts，6 个业务页面 +「Harness 框架」页签 + 登录/交互/响应式样式；
- **后端全面迁移到 Go**：`backend/` 使用 Go 1.22+ 标准库 `net/http`，实现全部 API、IAH v1 Harness、32 条安全回归、治理红线与静态托管；
- **智能体统一框架**：主 Agent + 4 个子 Agent 全部运行在 IAH v1 Harness 中；当前阶段主 Agent 固定 4 路委托（每个子 Agent 1 个 Skill）+ 规则汇总，P4 子 Agent 使用确定性 Skill + 可选 `P4Brain`，最终 LLM 待接入；
- **多厂商远端大模型配置**：`.env.example` 预置 DeepSeek / 通义千问 / 火山方舟 / OpenAI / 自定义 OpenAI-compatible 网关，当前阶段默认 `mock` 不启用，保留给最终 LLM 接入；**不在本地加载模型**；
- **新增 Dockerfile**：`backend/Dockerfile` 可一键构建 Go + Vue 全栈镜像；
- **云端部署**：项目报告与 Vue 工作台演示站均为公开访问；完整 Go 后端部署到支持 Go 的运行环境（本地或 Docker/服务器）；
- **历史版本保留**：上一版 React + FastAPI 原型保留在 `web/`、`server/`，当前主栈以 `frontend/`、`backend/` 为准；
- **安全约束**：`.env` 已被 `.gitignore` 忽略，API Key 不会进入仓库；页面只出建议、不自动关闭、不替维护者承诺、写回必须人工确认。

## 目录

- [1. 项目简介](#1-项目简介)
- [2. 在线报告与交付物](#2-在线报告与交付物)
- [3. 系统架构](#3-系统架构)
- [4. 统一智能体框架：IAH v1（Harness）](#4-统一智能体框架iah-v1harness)
- [5. Agent 与 Skill 清单](#5-agent-与-skill-清单)
- [6. 网页产品原型](#6-网页产品原型)
- [7. 五人分工](#7-五人分工)
- [8. 技术栈与目录结构](#8-技术栈与目录结构)
- [9. 快速开始](#9-快速开始)
- [10. 远端大模型配置](#10-远端大模型配置)
- [11. API 一览](#11-api-一览)
- [12. 安全设计与治理红线](#12-安全设计与治理红线)
- [13. 演示脚本与最终展示效果](#13-演示脚本与最终展示效果)
- [14. 验证记录与待办](#14-验证记录与待办)
- [15. 调研参考](#15-调研参考)

---

## 1. 项目简介

社区 Issue 堆积时，bug、需求、提问混在一起，维护者每天要花大量时间分拣；更危险的是**安全问题被当成普通问题拖了几周**。IssuePilot 用「路由器」多智能体模式串起一条分诊链路：

```text
识别 Issue 类型 → 核查重现与证据 → 匹配标签与负责人 → 生成回复草稿，安全类优先升级
```

**治理红线（写进代码）：**

- 系统只出分诊建议与回复草稿，Issue 处置由维护者决定；
- **不自动关闭 Issue**（代码中没有 close 能力，`close_issue` 写回会被 400 拦截）；
- **不替维护者承诺**（已修复 / 会尽快 / 保证 / 下个版本一定等承诺词与关闭表述会被拦截）；
- 所有写回仅限白名单（`add_labels` / `add_comment` / `assign_owner`），且必须人工确认；
- 安全类不生成公开回复草稿，只出内部升级建议并引导私有漏洞报告渠道；
- 类型不明、证据不足、模块不明、低置信、模型失败 → 统一落人工（绝不硬猜）。

## 2. 在线报告与交付物

- **在线报告（公开访问）**：<https://37qb36mq105nud1qkt8.traesite.cn>
- **Vue 工作台在线演示（公开访问）**：<https://37qbicj6z2uopgjz3pz.traesite.cn>（内置 Mock 数据快照；完整 Go 后端 + 最终 LLM 接入在本地/Docker 运行）
- **本地报告**：`IssuePilot-项目分析与五人分工报告.html`（项目分析、调研、五人分工、Harness 框架、网页呈现、四天计划、验收与风险）
- **新版可运行原型（当前主栈）**：`backend/`（Go）+ `frontend/`（Vue 3 + Element Plus + ECharts）+ `contracts/`
- **上一版原型（保留参考）**：`server/`（FastAPI）+ `web/`（React）；新功能开发以 `backend/` 与 `frontend/` 为准
- **契约**：`contracts/`（Issue / 委托单 / Agent 结果 / 分诊结果 / 审计记录 5 份 JSON Schema）
- **部署方式**：
  - 报告与 Vue 工作台演示站已通过一键部署公开；
  - 全栈（Go 后端 + Vue 构建产物）本地 `cd backend && go run .` 或 Docker 部署（`backend/Dockerfile`）；一键部署平台只支持静态站 / Node 20 云函数，不支持直接托管 Go 进程，故 Go 后端需部署到支持 Go 的服务器/容器环境。

## 3. 系统架构

```text
┌─────────────────────────────────────────────────────────────────────┐
│  Web 工作台（P2）  Vue 3 + Vite + TS + Element Plus + ECharts          │
│  总览 / Issue 工作台 / 分诊详情 / 运行轨迹 / 规则与数据 / 安全中心       │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ REST /api
┌───────────────────────────────▼─────────────────────────────────────┐
│  Go 后端（backend/）  main.go / store.go / agent.go / llm.go / config.go│
└───────────────────────────────┬─────────────────────────────────────┘
                                │
┌───────────────────────────────▼─────────────────────────────────────┐
│  P1 编排底座（Orchestration Harness，确定性代码）                       │
│  安全预检 → 路由器 → 并行/顺序 → 超时/重试 → 失败降级人工 → 审计日志      │
│  3 个底座 Skill：编排调度器 / 委托契约校验器 / 审计日志器                 │
└───────────────────────────────┬─────────────────────────────────────┘
                                │ 每个 Agent 都在 Harness 中执行
┌───────────────────────────────▼─────────────────────────────────────┐
│  IAH v1 Agent Harness（backend/agent.go · runInHarness）              │
│  context_isolation → pre_skill → model_call → post_guardrail        │
│  → contract_validation → audit（max_steps=8，Skill 白名单只读）       │
└───────────────┬─────────────────────────────────┬───────────────────┘
                │                                 │
┌───────────────▼──────────────┐   ┌──────────────▼───────────────────┐
│  主 Agent（P3）                │   │  4 个子 Agent（P4）                │
│  入口理解 / 委托规划 / 汇总裁决  │   │  类型识别 / 证据核查 / 标签负责人 /  │
│  最终分诊建议                   │   │  回复草稿 + 4 个专属工具包          │
└───────────────┬──────────────┘   └──────────────┬───────────────────┘
                │                                 │
┌───────────────▼─────────────────────────────────▼───────────────────┐
│  远端模型网关 LLMClient（最终 LLM 接入预留；当前为本地 Skill）            │
│  不在本地加载模型；当前阶段不调用；最终接入时超时/重试/JSON 提取 → 审计      │
└─────────────────────────────────────────────────────────────────────┘
```

## 4. 统一智能体框架：IAH v1（Harness）

**选型结论：所有智能体统一运行在 IssuePilot Agent Harness（IAH v1）中。**

- **Harness 运行时**：`backend/agent.go`。最终 LLM 接入时由 `runInHarness` 执行远端模型；当前 tty 阶段的 P4 子 Agent 共用 `runP4SubAgent`（单 Skill + 输出契约 + guardrail），主 Agent 为固定 4 路委托 + 规则汇总。二者遵循同一 Harness Loop 语义：

```text
context_isolation → pre_skill → skill_or_brain_call → post_guardrail → contract_validation → audit
```

| Harness 环节 | 作用 |
|---|---|
| context_isolation | Issue 文本按不可信数据隔离，注入安全预检 / 提示注入信号 |
| pre_skill | 按 Agent 白名单注入只读规则、表、模板与契约要求 |
| skill_or_brain_call | 当前阶段调用确定性 Skill；最终 LLM 接入后由可选 brain 调**远端 OpenAI-compatible API**（不运行本地模型） |
| post_guardrail | 安全 OR 强制、证据一致性、标签白名单、承诺词/关闭拦截、治理动作裁决 |
| contract_validation | 字段 / 类型 / TriageResult 结构校验；主 Agent 委托为固定 4 路（每个子 Agent 1 个 Skill） |
| audit | 记录 agent、owner、耗时与每一步 Skill / brain 调用到 trace / audit |

- **AgentSpec 注册**：`server/agent_framework.py` 统一管理每个 Agent 的 system prompt、owner、max_tokens、失败兜底；统一入口 `run_agent_json()`。
- **确定性 Skill**：P1 的 3 个底座 Skill + P4 的 4 个工具包全部为只读确定性函数，可离线单测；Harness 另有内置护栏 Skill（安全预检、标签白名单、承诺词守卫、委托契约校验、治理动作校验、审计）。
- **外层编排**：P1 确定性路由器负责顺序 / 并行 / 超时 / 重试 / 降级 / 人工队列，**流程不交给模型决定**。
- **失败行为**：超时、鉴权失败、非 JSON、护栏失败、契约不合法 → P1 统一 `human_triage` + 审计；**不静默回退到本地规则替身**。
- **为何不直接套重型框架**：当前是固定路由器模式，需要强审计、强红线与 4 天周期可控性；LangGraph / CrewAI / AutoGen / OpenAI Agents SDK 不引入，但保留适配层，未来可替换外层编排或 Harness 适配器，AgentSpec / Skill / 契约层不变。
- **网页可视化**：「规则与数据 → Harness 框架」页签展示 IAH v1 Loop、10 个核心组件、5 个 Agent、7 个 Skill 与模型接入状态；「运行轨迹」中每个事件展示 Harness 步骤标签与输出 JSON。

## 5. Agent 与 Skill 清单

### 5 个 Agent（主 Agent 1 个 + 子 Agent 4 个）

| Agent | Owner | 输入 | 输出 | 失败 / 兜底 |
|---|---|---|---|---|
| **主 Agent**（当前：固定 4 路委托 + 规则汇总；最终可接 LLM） | P3 | Issue + 4 路子 Agent 结果 | 委托单草案、冲突裁决、TriageResult 建议 | 任一阶段失败 → 人工 + 审计 |
| 子 Agent 1 · 类型识别 | P4 | Issue 文本 + 安全预检信号 | type / confidence / evidence_spans / security_signals | unknown / 低置信 / 冲突 → 人工 |
| 子 Agent 2 · 证据核查 | P4 | Issue 内容 + 类型结果 | checklist / missing / follow_up_questions / status | 契约不合法 → 人工；证据不足 → 追问草稿 |
| 子 Agent 3 · 标签负责人 | P4 | 类型 + 证据 + 标签/模块/负责人表 | labels / module / owner_candidates | 模块不明 → 待确认；契约不合法 → 人工 |
| 子 Agent 4 · 回复草稿 | P4 | Issue + 类型 + 证据 + 标签结果 | draft_md / internal_note / follow_up_questions / promise_check | 安全类不公开；契约不合法 → 人工 |

### 7 个确定性 Skill

| Skill | Owner | 类型 | 输入 → 输出 |
|---|---|---|---|
| 编排调度器 | P1 | 底座 Skill | 任务 → 执行计划（顺序/并行/超时/重试/降级） |
| 委托契约校验器 | P1 | 底座 Skill | 委托单 → 校验结果（目标/上下文/权限/预期输出/完成标准/失败行为） |
| 审计日志器 | P1 | 底座 Skill | 执行轨迹 → 审计记录（append-only） |
| 类型识别工具包 | P4 | 工具包 | 结构化输入 → 类型识别所需输出（安全信号/证据片段） |
| 证据核查工具包 | P4 | 工具包 | 结构化输入 → 证据清单/缺失项/追问项 |
| 标签负责人工具包 | P4 | 工具包 | 结构化输入 → 标签/模块/负责人候选 |
| 回复草稿工具包 | P4 | 工具包 | 结构化输入 → 回复草稿/承诺词检查/安全内部建议 |

## 6. 网页产品原型

共 6 个页面 + Harness 框架页签，暖灰纸感 + 墨绿主色 + 安全红只用于安全元素；桌面与移动端适配。

| 路由 | 页面 | 具体呈现内容 |
|---|---|---|
| `/` | 分诊总览 | 4 个 KPI（待人工确认 / 安全 P0 / 待分诊与待人工 / 平均分诊耗时）；类型环形图；近 7 天进件与安全趋势；需优先关注列表；Agent 健康状态与平均耗时；最近活动；未配置模型 API / Mock 模式提示 |
| `/issues` | Issue 工作台 | 安全类始终置顶；类型/优先级/状态徽章；标签与负责人；证据缺失提示；搜索、类型/状态筛选；新建模拟 Issue；对待分诊 Issue 点击「运行分诊」 |
| `/issues/:id` | 分诊详情 | Issue 原文（标记不可信输入）；主 Agent 摘要、6 项决策、可展开委托规划；4 个子 Agent 结果卡；右侧人工确认面板（白名单动作、备注、已确认结果）；治理红线说明 |
| `/traces` / `/traces/:id` | 运行轨迹与审计 | 轨迹列表；详情时间线（预检 → 主 Agent 规划 → 路由 → 4 个子 Agent → 汇总 → 契约审计）；每步 Harness 步骤与输出 JSON；运行模式/远端模型名；按 Agent 的审计记录 |
| `/config` | 规则与数据 | **Harness 框架** 页签（IAH v1 Loop、10 个组件、模型状态、5 个 Agent、7 个 Skill）；标签规范表、模块与负责人、路由表、类型规则、回复模板 |
| `/security` | 安全中心 | 安全队列与 P0 升级路径；安全升级 SOP；红线自检（禁止自动关闭、禁止承诺、写回需人工确认、安全类不公开、安全零漏）；承诺词拦截测试；32 条安全漏报回归用例表 |

主要交互：运行/重新分诊、复制回复草稿、勾选白名单动作并确认应用（模拟写回）、打回人工、展开 Harness/输出 JSON、切换规则页签、查看安全回归。

## 7. 五人分工

| 成员 | 定位 | 主要职责 |
|---|---|---|
| **P1（统筹 / 你）** | 架构、编排、安全、集成 | 3 个底座 Skill、Harness/路由编排、契约与 CODEOWNERS、安全治理（预检/白名单/审计/密钥）、集成验收 |
| **P2** | 网站设计 / 前端 / 后端完善 | 设计系统与 6 个页面、Vue 3 + Element Plus + ECharts 实现、Go API/存储完善、SQLite 持久化、静态托管、前后端联调 |
| **P3** | 主 Agent | 主 Agent 设计与实现：入口理解、委托规划、汇总 4 路结果、冲突裁决、最终分诊建议 |
| **P4** | 子 Agent | 4 个子 Agent 的设计与实现：类型识别、证据核查、标签负责人、回复草稿 + 4 个工具包 + 数据规则 |
| **P5** | 测试与修复 | 单测/契约/集成/E2E/安全漏报回归；以 `test:` 与 `fix:` 提交为主，fix 由对应 Owner 审阅 |

治理红线：**系统只出分诊建议与回复草稿；不自动关闭 Issue；不替维护者承诺；所有写回需人工确认；安全类不生成公开回复草稿。**

## 8. 技术栈与目录结构

**技术栈（当前主栈）：** Go 1.22+（已用 Go 1.25 验证，stdlib `net/http`、无第三方依赖）、Vue 3、Vite、TypeScript、Element Plus、ECharts、vue-router；JSON Schema 契约；SQLite 由 P2 后续完善。
**上一版技术栈（保留参考）：** Python FastAPI + React 19 + Tailwind + Recharts（`server/`、`web/`）。

```text
.
├─ IssuePilot-项目分析与五人分工报告.html   # 项目方案报告（在线：37qb36mq105nud1qkt8.traesite.cn）
├─ contracts/                               # 5 份 JSON Schema 契约（P1 维护；agent_result 补全 P4 输出契约）
│  ├─ issue.schema.json
│  ├─ delegation.schema.json
│  ├─ triage_result.schema.json
│  └─ audit_record.schema.json
├─ backend/                                 # Go 后端（当前主栈）
│  ├─ main.go                               # HTTP 路由 / 静态托管 / API 处理器
│  ├─ config.go                             # .env / 环境变量加载（不打印 Key）
│  ├─ llm.go                                # 远端 OpenAI-compatible 客户端
│  ├─ agent.go                              # IAH v1 Harness / Agent prompts / 规则 / 安全回归
│  ├─ seed.go                               # 种子 Issue、标签、模块、负责人、回归用例
│  ├─ store.go                              # 内存存储 / 序列化 / 统计
│  ├─ Dockerfile                            # Go + Vue 全栈镜像
│  └─ go.mod
├─ frontend/                                # Vue 3 + Element Plus + ECharts 工作台（当前主栈）
│  ├─ src/pages/                            # 6 个页面（Vue SFC）
│  ├─ src/components/Layout.vue             # 侧边栏 / 移动端导航 / 模型接入状态
│  ├─ src/api.ts / types.ts / utils.ts
│  ├─ src/styles.css                        # 设计令牌与 Element Plus 主题覆盖
│  ├─ public/demo-data.json                 # 公开演示站用的 Mock 快照
│  └─ dist/                                 # 构建产物（git 忽略）
├─ server/                                  # 上一版 FastAPI 原型（保留参考）
├─ web/                                     # 上一版 React 原型（保留参考）
├─ .env.example                             # 环境变量示例（真实 .env 不入库）
├─ .gitignore
└─ README.md
```

## 9. 快速开始
> 在服务器上使用 DeepSeek 运行分诊，请参阅 [Docker Compose 部署说明](docs/deploy/compose.md)。

环境要求：Go 1.22+（已用 Go 1.25 验证）、Node.js 20+。

### 1）启动 Go 后端（当前默认本地 Skill，无需 API Key）

```bash
cp .env.example .env   # 默认 ISSUEPILOT_MODE=mock；无需 API Key
cd backend
go run .               # 默认 :8000，可用 PORT 环境变量修改
# API: http://127.0.0.1:8000/api/health
# 若 frontend/dist 已构建，打开 http://127.0.0.1:8000/ 即可看到 Vue 工作台
```

当前 tty 阶段默认使用本地确定性 Skill / 规则：种子 Issue 启动时即按分诊链路生成样本，也可在工作台点击「运行分诊」重新执行；不依赖远端 API，不会因为没有 Key 而 503。最终 LLM 由负责人接入 `P4Brain` 与主 Agent 接入点后再切换为远端模型。

### 2）Vue 前端开发模式（可选）

```bash
cd frontend
npm install
npm run dev
# http://127.0.0.1:5173 ，/api 代理到 127.0.0.1:8000
```

### 3）构建 Vue 前端并由 Go 后端托管

```bash
cd frontend && npm run build && cd ..
cd backend && go run .
# 打开 http://127.0.0.1:8000/ （前端为 hash 路由，如 /#/issues）
```

### 4）本地 Skill 模式（当前默认，不调用模型）

```bash
cd backend
ISSUEPILOT_MODE=mock go run .
# 默认即 mock（本地确定性 Skill / 规则），预置演示数据；显式写 mock 可固定当前行为。
# 前端公开演示快照可重新生成：启动 Go 本地 Skill 模式后抓取 API 写入 frontend/public/demo-data.json 并重新 build。
```

### 5）Docker 一键构建（Go + Vue）

```bash
docker build -f backend/Dockerfile -t issuepilot .
docker run -p 8000:8000 --env-file .env issuepilot
```

## 10. 远端大模型配置（最终 LLM 接入预留）

**当前 tty 阶段主 Agent + 4 个子 Agent 不调用 LLM；本节配置用于负责人接入最终远端模型后启用。服务端不在本地加载任何模型。**

- 当前默认 `ISSUEPILOT_MODE=mock`（本地确定性 Skill / 规则）；显式设置 `api` 也不会在没有完成最终接入时调用模型或索要 Key；
- `.env` 已被 `.gitignore` 忽略，仓库只提交 `.env.example`；Key 不写入代码、日志或前端；
- 当前阶段未配置模型 API 不影响分诊；最终接入 LLM 后，再恢复未配置 Key 的明确提示、远端失败 / 超时 / 契约不合法转人工的路径；
- `ISSUEPILOT_MODE=api` 预留给最终 LLM 接入；`mock` 是当前默认的本地 Skill 模式；
- P1 安全预检、承诺词过滤与 32 条安全回归属于确定性安全护栏（不是本地大模型）。

| 环境变量 | 说明 |
|---|---|
| `ISSUEPILOT_MODE` | `mock`（当前默认，本地 Skill）或 `api`（预留给最终 LLM 接入） |
| `LLM_PROVIDER` | 首选厂商：`deepseek` / `qwen` / `ark` / `openai` / `custom` |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 通用 OpenAI-compatible 覆盖项（优先级最高，接任意网关时使用；填 `LLM_BASE_URL` 会按 `custom` 处理） |
| `LLM_DEEPSEEK_BASE_URL` / `LLM_DEEPSEEK_API_KEY` / `LLM_DEEPSEEK_MODEL` | DeepSeek（默认 `https://api.deepseek.com/v1` / `deepseek-chat`） |
| `LLM_QWEN_BASE_URL` / `LLM_QWEN_API_KEY` / `LLM_QWEN_MODEL` | 通义千问 compatible-mode（默认 `https://dashscope.aliyuncs.com/compatible-mode/v1` / `qwen-plus`） |
| `LLM_ARK_BASE_URL` / `LLM_ARK_API_KEY` / `LLM_ARK_MODEL` | 火山方舟（默认 `https://ark.cn-beijing.volces.com/api/v3`；MODEL 填接入点 ID 或模型名） |
| `LLM_OPENAI_BASE_URL` / `LLM_OPENAI_API_KEY` / `LLM_OPENAI_MODEL` | OpenAI（默认 `https://api.openai.com/v1` / `gpt-4o-mini`） |
| `LLM_CUSTOM_BASE_URL` / `LLM_CUSTOM_API_KEY` / `LLM_CUSTOM_MODEL` | 自定义 OpenAI-compatible 网关 |
| `LLM_TIMEOUT_SECONDS` / `LLM_TEMPERATURE` / `LLM_MAX_TOKENS` | 生成参数，默认 60 / 0.1 / 1600 |

配置规则：`.env` 已预置全部厂商的 Base URL 与模型名。当前阶段不依赖 Key；最终 LLM 接入完成后，系统会优先使用 `LLM_PROVIDER` 指定且已填 Key 的厂商，若未指定/未填 Key，则自动选择第一个已填 Key 的厂商（deepseek → qwen → ark → openai → custom）。未配置 Key 的最终提示与 503 行为由接入方在恢复 LLM 路径时一并恢复。

**最终 LLM 接入后启用远端模型 3 步：**

```bash
# 1. 编辑本地 .env（不入库），例如只填 DeepSeek Key
#    LLM_DEEPSEEK_API_KEY=sk-...
# 2. 重启 Go 后端
kill $(cat /tmp/issuepilot-server.pid) 2>/dev/null; cd backend && go run .
# 3. 验证配置
curl http://127.0.0.1:8000/api/health   # 看到 "configured": true 即成功
```

## 11. API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 + 模型接入状态（不返回 Key） |
| GET | `/api/ready` | 服务就绪探针；API 模式未配置远端模型时返回 503，Mock 模式返回 200 |
| GET | `/api/stats` | 总览统计 + 模型状态 |
| GET | `/api/issues` | Issue 列表（`q` / `type` / `status`） |
| POST | `/api/issues` | 新建模拟 Issue |
| GET | `/api/issues/{id}` | Issue 详情 + 分诊结果 + 轨迹 |
| POST | `/api/issues/{id}/triage` | 运行分诊（当前：本地主 Agent + 4 个子 Agent Skill；最终 LLM 接入后替换为远端模型） |
| POST | `/api/issues/{id}/approve` | 人工确认写回（仅白名单；`close_issue` 被 400 拦截） |
| POST | `/api/issues/{id}/reject` | 打回人工队列 |
| GET | `/api/traces` / `/api/traces/{traceId}` | 轨迹列表 / 详情（含 Harness 步骤与审计） |
| GET | `/api/audit` | 审计记录（可按 `issue_id` / `trace_id` 过滤） |
| GET | `/api/config` | 框架 / Harness / 标签 / 模块 / 路由 / 类型规则 / 回复模板 / 证据规则与追问模板 / P4 数据表归属 |
| POST | `/api/p4/agents/{agentKey}/run` | 单 Agent 只读调试：用给定上下文单独运行 1 个子 Agent（1 Skill，无 LLM，不落库） |
| GET | `/api/security` | 安全队列 + 32 条安全回归 + 红线自检 + SOP |

## 12. 安全设计与治理红线

- **安全零漏**：确定性安全信号词 / 提示注入预检 OR 子 Agent 判定；任一命中即安全路径；冲突 / 低置信 → 安全 + 人工；32 条伪装安全回归全部命中。
- **安全升级路径**：P0 插队；只生成内部升级建议，不生成公开回复草稿；引导私有漏洞报告 / `SECURITY.md` 流程；安全负责人人工处置。
- **禁止自动关闭**：动作白名单不存在 close；回复草稿扫描关闭表述；审批接口传入 `close_issue` 返回 400。
- **禁止替维护者承诺**：承诺词与关闭表述拦截（已修复 / 会尽快 / 保证 / 下个版本一定 / 可以关闭等）；草稿默认需人工复核。
- **提示注入防护**：Issue 文本按不可信数据隔离；Agent 只读、无任意工具执行；输出必须过契约；预检注入信号强制安全 + 人工。
- **密钥与敏感信息**：Key 只在 `.env`；前端不接触；日志与审计不记录 Key；`/api/health` 与 `/api/ready` 不返回 Key 或完整 Base URL。
- **写回最小权限**：默认模拟写回；真实接入仅允许 `add_labels` / `add_comment` / `assign_owner`，且必须人工确认；安全类禁止公开评论。
- **审计与可追溯**：按 Agent 记录输入摘要、输出、决定、命中规则、模型、耗时、Harness 步骤；append-only。

## 13. 演示脚本与最终展示效果

1. **总览**：看到运行模式与最终模型接入状态、KPI、类型分布、7 天趋势、安全队列、Agent 健康与平均耗时。
2. **Issue 工作台**：安全类置顶；新建或选择 Issue，点击「运行分诊」→ 本地主 Agent 固定 4 路委托 → 4 个子 Agent Skill → 规则汇总。
3. **安全类详情（如 #1287）**：P0 升级路径、安全信号、无公开草稿；人工确认仅允许标签 / 负责人写回。
4. **证据不足 bug（如 #1284）**：4 个子 Agent 结果卡、缺失证据清单、追问草稿、标签与负责人候选；勾选白名单动作并确认后状态变「已确认」。
5. **运行轨迹**：展示主 Agent 委托 → 4 个子 Agent → 主 Agent 汇总 → 契约与审计的事件、输出 JSON 与耗时、审计记录；最终 LLM 接入后显示模型与 Harness 模型步骤。
6. **安全中心**：32/32 安全回归通过、漏报 0、红线自检全绿、承诺词全部拦截。
7. **Harness 框架页签**：展示 IAH v1、Harness Loop、10 个核心组件、5 个 Agent 与 7 个 Skill。

**最终可见成果**：当前阶段 1 个主 Agent + 4 个子 Agent 全部在 Harness 语义下以本地确定性 Skill 运行；最终 LLM 接入后可替换为远端模型；7 个确定性 Skill；6 页面 + 框架页签；完整 trace / 审计；安全零漏与治理红线可验证；5 份契约与项目报告。

## 14. 验证记录与待办

**已验证：**

- Vue 前端 `npm run build`（vue-tsc + Vite）编译通过；
- Go 后端 Mock 冒烟测试通过：13 条种子 Issue、3 条安全类、1 条已确认样本、32/32 安全回归、5/5 红线自检；
- 当前 tty 阶段（本地 Skill）验证：`go test -count=1 ./...` 通过（4 个子 Agent 契约、32 条安全回归、主 Agent 固定 4 路委托、无 LLM 路径、DeepSeek brain 冒烟）；`go run .` 无需 API Key，实际调用 `/api/issues/{id}/triage` 成功，主 Agent 与 4 个子 Agent 均无 `_llm` 元数据；
- tty-only CI `tty-ci` 已实际运行：backend `go vet` + `go test -count=1`、contracts `jsonschema` 契约校验、frontend `npm ci` + `npm run build` 全部通过；触发器只包含 tty 两个分支；
- P4 JSON Schema 离线校验：`python tools/validate_p4_schemas.py` 通过（type_triage=12、evidence_check=11、label_owner=11、reply_draft=11、skipped=3）；
- 基线远端模型链路曾通过模拟 OpenAI-compatible 服务验证：主 Agent + 4 个子 Agent 共 6 次远端调用，Harness 6 步轨迹完整，标签白名单与安全类不公开草稿生效（当前 tty 阶段运行路径不使用 LLM，保留给最终接入）；
- 公开演示站（Vue 工作台 + 内置 Mock 快照）已部署并验证在线：<https://37qbicj6z2uopgjz3pz.traesite.cn>；
- 项目报告已公开部署并验证在线：<https://37qb36mq105nud1qkt8.traesite.cn>；
- 上一版 FastAPI/React 原型仍保留在 `server/`、`web/` 供参考；当前主栈为 `backend/`（Go）+ `frontend/`（Vue 3 + Element Plus + ECharts）。

**后续待办（按分工）：**

- P2：SQLite 持久化、API 完善、静态托管与前后端联调；真实 GitHub 写回适配（最小权限 + 人工确认）；
- P3 / P4：接入真实远端模型后调优提示词与输出契约，补充评估集；
- P5：单测 / 契约 / 集成 / E2E / 安全回归自动化与 fix PR；
- P1：密钥管理、安全复核、集成验收与发布检查。

## 15. 调研参考

- GitHub Agentic Workflows — [Automated issue triage on GitHub](https://github.github.io/gh-aw/gallery/ai-issue-triage/)
- GitHub Blog — [How GitHub Models can help open source maintainers focus on what matters](https://github.blog/open-source/maintainers/how-github-models-can-help-open-source-maintainers-focus-on-what-matters/)
- GitHub Blog — [Maintainers don't need more AI bug reports. They need fixes.](https://github.blog/open-source/maintainers/maintainers-dont-need-more-ai-bug-reports-they-need-fixes/)
- Repogent — [An Autonomous Multi-Agent System for End-to-End Repository Maintenance](https://www.ijltemas.in/ijltemas/uploads/vol15-iss7-pg916-932-202608_pdf.pdf)
- Anthropic — [Building Effective AI Agents](https://www.anthropic.com/engineering/building-effective-agents)
- OWASP Gen AI Security Project — [Top 10 for LLM Applications 2026](https://genai.owasp.org/top-10-for-llm-applications-2026/)
- GitHub Blog — [Private vulnerability reporting is reshaping open source security on GitHub](https://github.blog/security/vulnerability-research/private-vulnerability-reporting-is-reshaping-open-source-security-on-github/)
- Python Developer's Guide — [Triaging an issue](https://devguide.python.org/triage/triaging/)
- Couchbase — [Agent Handoff Schema Design for Multi-Agent Systems](https://www.couchbase.com/blog/agent-handoff-schema-design-for-multi-agent-systems/)

---

更完整的设计依据、调研、五人分工、四天计划与验收清单见 [`IssuePilot-项目分析与五人分工报告.html`](IssuePilot-项目分析与五人分工报告.html)。

---

## 16. P4 子 Agent 实现（tty 工作流）

- P4 四个子 Agent 与四个确定性 Skill 的边界、实现和测试说明： [`docs/agents/sub/README.md`](docs/agents/sub/README.md)。
- 主 Agent 在本 tty 阶段已收敛为固定 4 路委托（每个子 Agent 1 个 Skill）+ 规则汇总，不接最终 LLM；说明见 [`docs/agents/main/README.md`](docs/agents/main/README.md)。
- 默认 `ISSUEPILOT_MODE=mock`（本地 Skill），无需 API Key；最终 LLM 接入后再切换和恢复远端模型路径。
- 四组数据表已按子 Agent / 工具包拆分到 `backend/p4_type_triage_data.go`、`p4_evidence_check_data.go`、`p4_label_owner_data.go`、`p4_reply_draft_data.go`；32 条安全漏报回归样本在 `p4_type_triage_safety_data.go`，回复模板由 `draft_reply` 直接读取。
- P4 基座统一执行输出契约校验（schema adapter），并用独立测试覆盖 4 个子 Agent 契约、失败行为、安全升级路径与数据映射。
- 当前 P4 执行路径为确定性 Skill（每个子 Agent 只调用 1 个 Skill），不调用最终 LLM；`P4Brain` 接口留给负责人接入。
- `/api/config` 已暴露 `evidenceRules`（证据正则、缺失项、追问模板）与 `p4DataAssets`；每个 P4 Skill 带 `data_assets`，规则与数据页可直接查看数据表归属与证据追问模板。
- 新增单 Agent 只读调试接口 `POST /api/p4/agents/{agentKey}/run`：可用给定上下文单独运行 1 个子 Agent，验证其 1 Skill、无 LLM 与不落库边界。
- 补齐第 5 份契约 [`contracts/agent_result.schema.json`](contracts/agent_result.schema.json)（4 个子 Agent 输出 + skipped 占位）；`tools/validate_p4_schemas.py` 用 JSON Schema 对静态快照做离线契约校验，已加入 tty-ci 的 contracts job。
- 运行模式 UI 已修复（modeLabel 等改为 computed）：默认显示「本地 Skill 模式」，最终 API 配置标记为「待接入」；Dashboard / Config / TraceDetail 文案同步。
- Harness 信息与 7 个官方 Skill 清单已对齐，原护栏列表移到 `harness.guardrails`；模型层描述明确当前本地 Skill、最终 LLM 待接入。
- tty-only CI 见 [`.github/workflows/tty-ci.yml`](.github/workflows/tty-ci.yml)。
- 本工作流的唯一允许分支与 PR 规则见 [`TTY_BRANCH_POLICY.md`](TTY_BRANCH_POLICY.md) 和 [`AGENTS.md`](AGENTS.md)。
