# IssuePilot · 开源社区 Issue 智能分诊工作台

> 五人团队项目。当前优先完成简单、可运行的 Agent 流程。
>
> 系统只给分诊建议和回复草稿，不自动关闭 Issue，不替维护者承诺，写回由维护者确认。

| 维度 | 当前实现 |
|---|---|
| Agent | 1 个主 Agent（P3）+ 4 个子 Agent（P4） |
| Skill | 每个子 Agent 固定调用 1 个 Skill |
| 默认运行 | 本地 Skill 模式，不调用 LLM |
| API 测试 | 可选设置 ISSUEPILOT_MODE=api，仅子 Agent 使用远端 API，主 Agent 仍按固定规则分工和汇总 |
| 前端 / 后端 | Vue 3 + Vite + TypeScript；Go + 标准库 net/http |
| 安全回归 | 32 条安全回归和 5 项治理红线检查 |
| 在线演示 | [项目报告](https://37qb36mq105nud1qkt8.traesite.cn)；[Vue 工作台](https://37qbicj6z2uopgjz3pz.traesite.cn) |

## 当前实现说明

- 主 Agent 按固定映射分发 4 个简单任务，最后汇总四路结果。
- 四个子 Agent 分别负责类型识别、证据核查、标签负责人匹配和回复草稿。
- 本地 Skill 是默认执行方式，项目当前不要求配置或调用 LLM。
- 本地 API 测试模式为可选项。后续正式 LLM 接入由项目成员自行完成。
- .env 已加入忽略规则，API Key 不应提交到仓库。

## 目录

- [1. 项目简介](#1-项目简介)
- [2. 在线报告与交付物](#2-在线报告与交付物)
- [3. 系统架构](#3-系统架构)
- [4. 简单 Agent 流程](#4-简单-agent-流程)
- [5. Agent 与 Skill 清单](#5-agent-与-skill-清单)
- [6. 网页产品原型](#6-网页产品原型)
- [7. 五人分工](#7-五人分工)
- [8. 技术栈与目录结构](#8-技术栈与目录结构)
- [9. 快速开始](#9-快速开始)
- [10. LLM API 测试配置](#10-llm-api-测试配置)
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
- **Vue 工作台在线演示（公开访问）**：<https://37qbicj6z2uopgjz3pz.traesite.cn>（内置演示数据；本地 Go 后端默认使用本地 Skill）
- **本地报告**：`IssuePilot-项目分析与五人分工报告.html`（项目分析、调研、五人分工、Agent 流程、网页呈现、四天计划、验收与风险）
- **新版可运行原型（当前主栈）**：`backend/`（Go）+ `frontend/`（Vue 3 + Element Plus + ECharts）+ `contracts/`
- **上一版原型（保留参考）**：`server/`（FastAPI）+ `web/`（React）；新功能开发以 `backend/` 与 `frontend/` 为准
- **契约**：`contracts/`（Issue / 委托单 / 分诊结果 / 审计记录 4 份 JSON Schema）
- **部署方式**：
  - 报告与 Vue 工作台演示站已通过一键部署公开；
  - 全栈（Go 后端 + Vue 构建产物）本地 `cd backend && go run .` 或 Docker 部署（`backend/Dockerfile`）；一键部署平台只支持静态站 / Node 20 云函数，不支持直接托管 Go 进程，故 Go 后端需部署到支持 Go 的服务器/容器环境。

## 3. 系统架构

~~~text
主 Agent（P3）
  固定分工 ─────────────────────────── 汇总结果并给出建议
      │
      ├─ 子 Agent 1 → classify_issue
      ├─ 子 Agent 2 → check_evidence
      ├─ 子 Agent 3 → match_labels_and_owner
      └─ 子 Agent 4 → draft_reply

默认使用本地 Skill。显式切到 API 测试模式时，仅子 Agent 可调用远端 API。
~~~

## 4. 简单 Agent 流程

1. 主 Agent 运行确定性安全预检，生成固定的 4 项分工。
2. 每个子 Agent 负责一个明确任务，并调用一个 Skill。
3. 主 Agent 汇总类型、证据、标签和回复草稿，形成最终建议。
4. 类型不明或风险较高时转人工。系统不自动写回或关闭 Issue。

默认不调用 LLM。设置 ISSUEPILOT_MODE=api 后，子 Agent 可在本地测试时使用已配置的 OpenAI-compatible API。主 Agent 的分工和汇总保持固定规则，最终 API 接入由项目成员自行完成。

## 5. Agent 与 Skill 清单

| Agent | Owner | 职责 | Skill |
|---|---|---|---|
| 主 Agent | P3 | 固定分工，汇总四路结果并给出最终建议 | 固定流程，不接 LLM |
| 子 Agent 1 · 类型识别 | P4 | 判断 bug / feature / question / security / unknown | classify_issue |
| 子 Agent 2 · 证据核查 | P4 | 检查重现步骤、日志、环境和预期结果 | check_evidence |
| 子 Agent 3 · 标签负责人 | P4 | 按模块表匹配标签和负责人候选 | match_labels_and_owner |
| 子 Agent 4 · 回复草稿 | P4 | 生成回复或安全内部说明 | draft_reply |

Skill 只执行自己的任务。安全类不生成公开回复，草稿仍需人工复核。

## 6. 网页产品原型

共 6 个页面 + Agent 流程页签，暖灰纸感 + 墨绿主色 + 安全红只用于安全元素；桌面与移动端适配。

| 路由 | 页面 | 具体呈现内容 |
|---|---|---|
| `/` | 分诊总览 | 4 个 KPI（待人工确认 / 安全 P0 / 待分诊与待人工 / 平均分诊耗时）；类型环形图；近 7 天进件与安全趋势；需优先关注列表；Agent 健康状态与平均耗时；最近活动；本地 Skill / API 测试状态 |
| `/issues` | Issue 工作台 | 安全类始终置顶；类型/优先级/状态徽章；标签与负责人；证据缺失提示；搜索、类型/状态筛选；新建模拟 Issue；对待分诊 Issue 点击「运行分诊」 |
| `/issues/:id` | 分诊详情 | Issue 原文（标记不可信输入）；主 Agent 摘要、决策和简单分工；4 个子 Agent 结果卡；右侧人工确认面板；治理红线说明 |
| `/traces` / `/traces/:id` | 运行轨迹与审计 | 轨迹列表；详情展示主 Agent 分工、子 Agent Skill 调用、汇总与审计记录；API 测试时可查看模型调用记录 |
| `/config` | 规则与数据 | **Agent 流程** 页签（5 个 Agent、4 个 Skill 和 API 测试状态）；标签规范表、模块与负责人、路由表、类型规则、回复模板 |
| `/security` | 安全中心 | 安全队列与 P0 升级路径；安全升级 SOP；红线自检（禁止自动关闭、禁止承诺、写回需人工确认、安全类不公开、安全零漏）；承诺词拦截测试；32 条安全漏报回归用例表 |

主要交互：运行/重新分诊、复制回复草稿、勾选白名单动作并确认应用（模拟写回）、打回人工、查看 Agent 输出、切换规则页签、查看安全回归。

## 7. 五人分工

| 成员 | 定位 | 主要职责 |
|---|---|---|
| **P1（统筹 / 你）** | 架构、编排、安全、集成 | 路由规则、安全治理（预检/白名单/审计/密钥）、集成验收 |
| **P2** | 网站设计 / 前端 / 后端完善 | 设计系统与 6 个页面、Vue 3 + Element Plus + ECharts 实现、Go API/存储完善、SQLite 持久化、静态托管、前后端联调 |
| **P3** | 主 Agent | 固定分工、汇总 4 路结果并给出最终分诊建议 |
| **P4** | 子 Agent | 4 个子 Agent 各实现一个简单任务和一个 Skill |
| **P5** | 测试与修复 | 单测/契约/集成/E2E/安全漏报回归；以 `test:` 与 `fix:` 提交为主，fix 由对应 Owner 审阅 |

治理红线：**系统只出分诊建议与回复草稿；不自动关闭 Issue；不替维护者承诺；所有写回需人工确认；安全类不生成公开回复草稿。**

## 8. 技术栈与目录结构

**技术栈（当前主栈）：** Go 1.22+（已用 Go 1.25 验证，stdlib `net/http`、无第三方依赖）、Vue 3、Vite、TypeScript、Element Plus、ECharts、vue-router；JSON Schema 契约；SQLite 由 P2 后续完善。
**上一版技术栈（保留参考）：** Python FastAPI + React 19 + Tailwind + Recharts（`server/`、`web/`）。

```text
.
├─ IssuePilot-项目分析与五人分工报告.html   # 项目方案报告（在线：37qb36mq105nud1qkt8.traesite.cn）
├─ contracts/                               # 4 份 JSON Schema 契约（P1 维护）
│  ├─ issue.schema.json
│  ├─ delegation.schema.json
│  ├─ triage_result.schema.json
│  └─ audit_record.schema.json
├─ backend/                                 # Go 后端（当前主栈）
│  ├─ main.go                               # HTTP 路由 / 静态托管 / API 处理器
│  ├─ config.go                             # .env / 环境变量加载（不打印 Key）
│  ├─ llm.go                                # 远端 OpenAI-compatible 客户端
│  ├─ agent.go                              # 简单 Agent 流程 / Skills / 规则 / 安全回归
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

环境要求为 Go 1.22+ 和 Node.js 20+。

### 启动 Go 后端

~~~bash
cd backend
go run .
~~~

默认端口为 8000。此模式使用本地 Skill，不需要 LLM API Key。

### 启动前端开发服务器

~~~bash
cd frontend
npm install
npm run dev
~~~

前端地址为 http://127.0.0.1:5173，API 代理到本地 Go 后端。

### 可选 API 测试模式

先在本地 .env 配置 LLM_BASE_URL、LLM_API_KEY 和 LLM_MODEL，再显式设置：

~~~bash
cd backend
ISSUEPILOT_MODE=api go run .
~~~

不要将真实 API Key 写入仓库。

## 10. LLM API 测试配置

LLM 接入目前只作为本地测试选项。默认 ISSUEPILOT_MODE=mock，不会发起模型请求。设置 ISSUEPILOT_MODE=api 后，四个子 Agent 可调用配置的远端 API。主 Agent 的规划和汇总仍使用固定规则。

| 环境变量 | 说明 |
|---|---|
| ISSUEPILOT_MODE | mock（默认）或 api（本地测试） |
| LLM_BASE_URL | OpenAI-compatible API 地址 |
| LLM_API_KEY | 本地测试 API Key |
| LLM_MODEL | 测试模型名称 |
| LLM_TIMEOUT_SECONDS | API 请求超时，默认 60 秒 |
| LLM_TEMPERATURE | 生成温度，默认 0.1 |
| LLM_MAX_TOKENS | 输出上限，默认 1600 |

项目当前不依赖真实 LLM。正式接入由项目成员自行决定和实现。

## 11. API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查 + 模型接入状态（不返回 Key） |
| GET | `/api/stats` | 总览统计 + 模型状态 |
| GET | `/api/issues` | Issue 列表（`q` / `type` / `status`） |
| POST | `/api/issues` | 新建模拟 Issue |
| GET | `/api/issues/{id}` | Issue 详情 + 分诊结果 + 轨迹 |
| POST | `/api/issues/{id}/triage` | 运行本地 Skill 分诊；显式启用 API 测试时只有子 Agent 调用模型 |
| POST | `/api/issues/{id}/approve` | 人工确认写回（仅白名单；`close_issue` 被 400 拦截） |
| POST | `/api/issues/{id}/reject` | 打回人工队列 |
| GET | `/api/traces` / `/api/traces/{traceId}` | 轨迹列表 / 详情（含 Agent 步骤与审计） |
| GET | `/api/audit` | 审计记录（可按 `issue_id` / `trace_id` 过滤） |
| GET | `/api/config` | Agent 流程 / 标签 / 模块 / 路由 / 类型规则 / 模板 |
| GET | `/api/security` | 安全队列 + 32 条安全回归 + 红线自检 + SOP |

## 12. 安全设计与治理红线

- **安全零漏**：确定性安全信号词 / 提示注入预检 OR 子 Agent 判定；任一命中即安全路径；冲突 / 低置信 → 安全 + 人工；32 条伪装安全回归全部命中。
- **安全升级路径**：P0 插队；只生成内部升级建议，不生成公开回复草稿；引导私有漏洞报告 / `SECURITY.md` 流程；安全负责人人工处置。
- **禁止自动关闭**：动作白名单不存在 close；回复草稿扫描关闭表述；审批接口传入 `close_issue` 返回 400。
- **禁止替维护者承诺**：承诺词与关闭表述拦截（已修复 / 会尽快 / 保证 / 下个版本一定 / 可以关闭等）；草稿默认需人工复核。
- **提示注入防护**：Issue 文本按不可信数据隔离；Agent 只读、无任意工具执行；输出必须过契约；预检注入信号强制安全 + 人工。
- **密钥与敏感信息**：Key 只在 `.env`；前端不接触；日志与审计不记录 Key；`/api/health` 不返回 Key 或完整 Base URL。
- **写回最小权限**：默认模拟写回；真实接入仅允许 `add_labels` / `add_comment` / `assign_owner`，且必须人工确认；安全类禁止公开评论。
- **审计与可追溯**：按 Agent 记录输入摘要、输出、决定、命中规则和耗时；API 测试时记录模型信息。

## 13. 演示脚本与最终展示效果

1. **总览**：看到模型接入状态（本地 Skill / API 测试状态）、KPI、类型分布、7 天趋势、安全队列、Agent 健康与平均耗时。
2. **Issue 工作台**：安全类置顶；新建或选择 Issue，点击「运行分诊」→ 主 Agent 固定分工 → 4 个子 Agent 调用 Skill → 主 Agent 汇总。
3. **安全类详情（如 #1287）**：P0 升级路径、安全信号、无公开草稿；人工确认仅允许标签 / 负责人写回。
4. **证据不足 bug（如 #1284）**：4 个子 Agent 结果卡、缺失证据清单、追问草稿、标签与负责人候选；勾选白名单动作并确认后状态变「已确认」。
5. **运行轨迹**：查看固定分工、四个子 Agent 的 Skill 结果、最终建议和审计记录；API 测试模式会附带模型调用信息。
6. **安全中心**：32/32 安全回归通过、漏报 0、红线自检全绿、承诺词全部拦截。
7. **Agent 流程页签**：展示主 Agent、4 个子 Agent、4 个 Skill 和可选 API 测试状态。

**最终可见成果**：1 个主 Agent + 4 个子 Agent；每个子 Agent 调用 1 个 Skill；默认不调用 LLM；6 个页面 + Agent 流程页签；完整 trace / 审计；安全回归与治理红线可验证；4 份契约与项目报告。

## 14. 验证记录与待办

**已验证：**

- Vue 前端 `npm run build`（vue-tsc + Vite）编译通过；
- Go 后端 Mock 冒烟测试通过：13 条种子 Issue、3 条安全类、1 条已确认样本、32/32 安全回归、5/5 红线自检；
- 默认本地 Skill 流程通过 Go 测试；主 Agent 不调用模型。API 测试模式保留为显式可选项；
- 公开演示站（Vue 工作台 + 内置 Mock 快照）已部署并验证在线：<https://37qbicj6z2uopgjz3pz.traesite.cn>；
- 项目报告已公开部署并验证在线：<https://37qb36mq105nud1qkt8.traesite.cn>；
- 上一版 FastAPI/React 原型仍保留在 `server/`、`web/` 供参考；当前主栈为 `backend/`（Go）+ `frontend/`（Vue 3 + Element Plus + ECharts）。

**后续待办（按分工）：**

- P2：SQLite 持久化、API 完善、静态托管与前后端联调；真实 GitHub 写回适配（最小权限 + 人工确认）；
- P3 / P4：由项目成员后续决定 LLM 接入方式；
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
