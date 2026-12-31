# IssuePilot · 开源社区 Issue 智能分诊多智能体工作台

> FDE 大作业 · 多智能体协作 Issue 分诊平台
>
> **定位**：让开源社区维护者从重复的人工分诊中解放出来。Yuyi 主智能体与 4 个 dak 子智能体协作分析 Issue，输出可人工确认的分诊建议与回复草稿；支持接入真实 GitHub / GitLab / Gitee 仓库与账号仓库同步。
>
> **治理红线（写进代码）**：只出分诊建议；**分诊流程不自动关闭 Issue**（关闭仅能在维护台人工确认后执行）；不替维护者承诺；安全类不生成公开回复草稿；所有真实写回必须人工确认。

| 维度 | 当前状态 |
|---|---|
| 主智能体 / 子智能体 | **Yuyi**（主智能体：委托规划、汇总裁决）+ **4 个 dak**（类型识别、证据核查、标签负责人、回复草稿） |
| 大模型 | **DeepSeek / OpenAI-compatible**：Yuyi 与 4 个 dak 全部通过服务端调用模型；保留确定性安全预检、契约校验与规则兜底 |
| Web 工作台 | **Vue 3 + Vite + TypeScript + Element Plus + ECharts**，含分诊总览、Issue 工作台、分诊详情、运行轨迹、团队协作、规则与数据、安全中心、只读分享、登录 / 加载页 |
| 动态服务端（线上） | **Node.js 20 零第三方依赖服务端**（`server-node/`）：鉴权、动态 API、代码托管平台接入、DeepSeek 调用、静态托管；以 FunctionWeb 形式部署 |
| 后端（Go） | **Go 1.22+ stdlib net/http**（`backend/`）：IAH v1 Harness、确定性 Skill、LLM brain（`llm_brain.go`）、SQLite / 内存存储与完整单测 |
| 代码托管平台 | GitHub / GitLab / Gitee：访问令牌登录并列出账户下仓库，一键连接同步 Issues 与 PR；人工确认后写回标签 / 评论 / 负责人 / 合并 / 关闭 / 重开 |
| 团队协作 | 内部评论与 @提及、任务认领 / 转交、只读分享链接、协作审计、维护者 / 安全负责人 / 只读访客角色权限、首页待办、团队协作中心 |
| 报告导出 | 分诊报告支持 **PDF / Markdown / JSON** 一键下载 |
| 在线演示 | <https://37qbicj6z2uopgjz3pz.traesite.cn>（公开演示站，FunctionWeb） |
| 项目报告 | 完整版 / 精简版见 [docs/reports/](docs/reports/)；在线分析报告：<https://37qb36mq105nud1qkt8.traesite.cn> |

> 文档入口：全部报告、设计、部署、测试与归档文档统一放在 [docs/](docs/)，索引见 [docs/README.md](docs/README.md)。

## 主分支最新更新说明

`main` 主分支已包含全部最新成果：

- **DeepSeek 全智能体接入**：Yuyi 与 4 个 dak 均调用远端模型，统一走服务端封装（`server-node/llm.mjs` / `backend/llm.go`），Key 仅保存在本地 `.env` 或部署平台服务端环境变量，不进入代码库与前端；公开演示站启用每会话每小时 10 次、全站每小时 60 次限流。
- **多平台账号与仓库接入**：登录页支持 GitHub / GitLab / Gitee 访问令牌登录；登录后可读取账户下的真实仓库，搜索并一键连接同步；也支持手动填写仓库地址。
- **真实仓库 PR / Issue 处理**：同步开放 Issue 与 Pull Requests；人工二次确认后真实调用平台 API 执行标签、评论、指派、追加评论、关闭 / 重新打开 Issue、评论 / 合并 / 关闭 / 重新打开 PR。
- **Yuyi × dak 协作舞台**：任务单派发动画、dak 分析进度与产出物生成动画、产出物汇聚到 Yuyi 的动画、思考与决策流面板、缺陷 / 安全 / 提问三种路由演示与真实运行回放，支持暂停 / 重播 / 倍速 / 看结果。
- **专属音效**：Web Audio 合成智能体执行音效（激活双音 + 过程脉冲）与完成音效（上行四音和弦），支持静音开关与本地偏好记忆。
- **报告导出**：分诊详情与只读分享页均可下载 PDF / Markdown / JSON 报告。
- **团队协作落地**：Issue 详情团队协作面板、Issue 列表认领人 / 评论数 / 分享状态与快捷认领筛选、首页我的待办与协作动态、运行轨迹页协作审计页签、团队协作中心与只读分享页。
- **安全与体验加固**：强随机会话令牌、API `no-store` 安全响应头、静态路径穿越拦截、PR / 评论 / 合并方式输入校验、只读访客服务端强制拦截、报告 HTML 转义。
- **工程与测试**：Vitest 前端单测 25/25 通过；Playwright E2E 5/5 通过；Go 测试 58 项中 57 通过、1 跳过、0 失败；P4 Schema 48/48 通过；Node 服务端冒烟脚本覆盖平台登录、仓库同步、协作、分享与限流。
- **技术栈与文档收敛**：移除历史 FastAPI + React 原型，运行时统一为 Vue 3 + Node.js 20 + Go（仅保留 `frontend/` 一套前端）；全部报告与文档集中到 `docs/`，CI 统一为 `.github/workflows/ci.yml`，含 E2E 实跑。

## 目录

- [1. 项目简介](#1-项目简介)
- [2. 在线演示与交付物](#2-在线演示与交付物)
- [3. 系统架构](#3-系统架构)
- [4. 多智能体设计与模型接入](#4-多智能体设计与模型接入)
- [5. 网页功能地图](#5-网页功能地图)
- [6. 代码托管平台接入](#6-代码托管平台接入)
- [7. 团队协作与权限](#7-团队协作与权限)
- [8. 报告导出与音效](#8-报告导出与音效)
- [9. 技术栈与目录结构](#9-技术栈与目录结构)
- [10. 快速开始](#10-快速开始)
- [11. 环境变量与大模型配置](#11-环境变量与大模型配置)
- [12. API 一览](#12-api-一览)
- [13. 安全设计与治理红线](#13-安全设计与治理红线)
- [14. 演示脚本](#14-演示脚本)
- [15. 验证记录](#15-验证记录)
- [16. 技术栈统一与文档说明](#16-技术栈统一与文档说明)

---

## 1. 项目简介

社区 Issue 堆积时，bug、需求、提问混在一起，维护者需要花大量时间分拣；安全问题更容易被当成普通问题长期拖延。IssuePilot 用「确定性编排 + 多智能体协作」串起完整分诊链路：

```text
输入预检与安全隔离
→ Yuyi 委托规划
→ dak · 类型识别
→（dak · 证据核查 ∥ dak · 标签负责人）
→ dak · 回复草稿
→ Yuyi 汇总与裁决
→ 人工确认 → 真实写回 / 导出报告
```

核心原则：

- 编排顺序、并行、超时与降级由确定性编排器决定，不交给模型；
- 模型负责理解与表达，但输出必须经过确定性安全预检、契约校验与后置护栏；
- 安全类优先升级、仅内部处置，不生成公开回复草稿；
- 类型不明、证据不足、低置信、契约非法或模型失败 → 转人工，不硬猜；
- 真实写回必须由维护者人工确认，且只允许白名单动作；分诊流程没有自动关闭能力。

## 2. 在线演示与交付物

- **公开演示站（Vue 工作台 + Node 动态服务端）**：<https://37qbicj6z2uopgjz3pz.traesite.cn>
- **项目报告**：`docs/reports/第6组_IssuePilot_项目报告.docx` / `.pdf`（完整版）与 `docs/reports/第6组_IssuePilot_项目报告_精简版.docx` / `.pdf`
- **项目分析报告**：`docs/reports/IssuePilot-项目分析与五人分工报告.html`（在线：<https://37qb36mq105nud1qkt8.traesite.cn>）
- **文档索引**：[docs/README.md](docs/README.md)（全部文档统一收敛在 `docs/`）
- **演示账号**：
  - 维护者：`maintainer / issuepilot123`
  - 安全负责人：`security / security123`
  - 只读访客：`viewer / viewer123`
  - 登录页也支持用 GitHub / GitLab / Gitee 个人访问令牌登录并读取账户下仓库
- **核心代码**：`frontend/`（Vue 3 工作台）、`server-node/`（线上动态服务端）、`backend/`（Go 后端与 Harness）、`contracts/`（JSON Schema 契约）
- **测试与工具**：`frontend/src/utils.test.ts`、`backend/*_test.go`、`tests/`、`tools/`、`.github/workflows/ci.yml`

### 文档与交付物位置（统一在 `docs/`）

| 位置 | 内容 |
|---|---|
| `docs/README.md` | 文档总索引 |
| `docs/reports/` | 完整版报告（docx / PDF）、精简版报告（docx / PDF）、项目分析与五人分工 HTML 报告 |
| `docs/agents/` | 主智能体 Yuyi 与 4 个 dak 的设计、契约、护栏与测试说明 |
| `docs/design/` | P2 设计系统、可用性走查与接口自测清单 |
| `docs/deploy/` | Docker / Compose 部署说明 |
| `docs/test/` | 正式测试文档（测试计划、契约与夹具、安全回归、Playwright E2E 方案、实测结果、发布检查清单） |
| `docs/archive/` | 历史 tty 工作流规范、旧分支草稿与测试草稿归档（仅追溯） |

## 3. 系统架构

```text
┌──────────────────────────────────────────────────────────────────────┐
│  Web 工作台  Vue 3 + Vite + TS + Element Plus + ECharts              │
│  总览 / Issue 工作台 / 分诊详情 / 运行轨迹 / 团队协作 / 规则与数据 /    │
│  安全中心 / 只读分享 / 登录 / 加载                                    │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST /api（Bearer 会话）
┌───────────────────────────────▼──────────────────────────────────────┐
│  动态服务端（线上：server-node / Node.js 20，零第三方依赖）            │
│  server.mjs       鉴权、会话、Issue / 分诊 / 轨迹 / 安全 / 协作 API     │
│  triage.mjs       多智能体分诊流水线与编排                             │
│  agents-llm.mjs   提示词、模型输出归一化与护栏                         │
│  llm.mjs          DeepSeek / OpenAI-compatible 客户端                  │
│  platforms.mjs    GitHub / GitLab / Gitee 账号、仓库、Issue / PR 适配   │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │                               │
┌───────────────▼──────────────┐  ┌─────────────▼──────────────────────┐
│  DeepSeek / 远端大模型       │  │ 代码托管平台 API                    │
│  Yuyi + 4 dak JSON 输出      │  │ GitHub / GitLab / Gitee            │
└──────────────────────────────┘  └────────────────────────────────────┘

另有 Go 后端（backend/）：Go stdlib net/http + IAH v1 Harness +
确定性 Skill + LLM brain（llm_brain.go）+ 内存/SQLite 存储，
适合本地 / Docker 运行与后端契约单测。
```

## 4. 多智能体设计与模型接入

### 4.1 智能体分工

| 智能体 | 角色 | 负责内容 | 调用模型 |
|---|---|---|---|
| **Yuyi** | 主智能体 | 入口理解、委托规划（`main_plan`）、汇总 dak 结果与裁决（`main_aggregate`） | 是 |
| **dak · 类型识别** | 子智能体 | 分类、置信度、证据片段、安全信号 | 是 |
| **dak · 证据核查** | 子智能体 | 按类型证据清单核对，只引用原文证据 | 是（提问类按路由跳过） |
| **dak · 标签负责人** | 子智能体 | 模块匹配、标签白名单、负责人候选 | 是 |
| **dak · 回复草稿** | 子智能体 | 回复草稿或安全内部升级建议、承诺词守卫 | 是 |

一次常规缺陷 / 安全类分诊最多产生 **6 次模型调用**（Yuyi 规划 1 + 4 个 dak + Yuyi 汇总 1）；提问类跳过证据核查为 5 次；类型不明时跳过其余 3 个 dak，仅 Yuyi 规划、类型识别、汇总。

### 4.2 编排流程

```text
precheck（安全预检 / 提示注入隔离）
→ main_plan（Yuyi 规划，模型补充委托契约）
→ type_triage（dak 类型识别，安全预检强制 OR）
→ router（确定性路由：完整路径 / 跳过证据 / 直接人工）
→ analyze（evidence_check ∥ label_owner 真实并发）
→ respond（reply_draft）
→ aggregate（Yuyi 汇总，模型润色摘要但控制项确定性裁决）
→ contract_audit（契约校验 + 审计）
```

### 4.3 护栏与兜底

- **安全预检强制 OR**：确定性信号命中即判安全；模型输出必须通过类型 / 证据 / 标签 / 承诺词 / 关闭表述与治理动作校验。
- **证据防编造**：类型识别的证据片段、证据核查的引用必须能在 Issue 原文中逐字找到。
- **标签白名单**：只允许预设标签集合；负责人优先取真实仓库可指派协作者。
- **安全类限制**：`draft_md = null`、`can_auto_post = false`，仅生成内部升级建议。
- **模型异常兜底**：Node 服务端自动回退确定性规则并在轨迹 `_llm` 与 `llm.failures` 中记录错误；不静默隐藏失败。
- **触发记录**：`trace.mode=api`、`trace.model`、`trace.llm.calls` 与每个 Agent 输出 `_llm` 元数据都可在运行轨迹中查看。

## 5. 网页功能地图

| 路由 | 页面 | 核心能力 |
|---|---|---|
| `/` | 分诊总览 | KPI、类型分布、7 天趋势、需优先关注、智能体健康状态、**我的协作待办**、**团队协作动态**、Yuyi × dak 协作舞台（缺陷 / 安全 / 提问演示，支持音效开关与播放控制）、真实仓库接入卡片 |
| `/issues` | Issue 工作台 | 安全置顶；搜索 / 类型 / 状态 / **认领状态**筛选；Issue 与 **Pull Requests** 切换；认领人 / 评论数 / 分享状态；快捷认领；PR 评论 / 合并 / 关闭 / 重开 |
| `/issues/:id` | 分诊详情 | Issue 原文、**真实运行回放舞台**、Yuyi 裁决与决策、4 个 dak 结果卡、人工确认写回、**团队协作面板**（评论 / @提及 / 认领 / 转交 / 只读分享）、仓库维护操作（追加评论 / 关闭 / 重开）、**PDF / Markdown / JSON 报告导出** |
| `/traces` | 运行轨迹与审计 | **分诊轨迹**列表 + **协作审计**页签（评论 / 认领 / 分享 / 仓库操作，可筛选检索） |
| `/traces/:traceId` | 轨迹详情 | 时间线、编排阶段、每步输出 JSON、模型信息、审计记录 |
| `/team` | 团队协作中心 | 团队成员与跟进数、我认领的 Issue、@我的评论、分享链接管理（复制 / 打开 / 撤销）、最近协作动态 |
| `/config` | 规则与数据 | Harness 框架、标签 / 模块 / 负责人、路由表、类型规则、回复模板、证据规则与数据归属 |
| `/security` | 安全中心 | 安全队列、升级路径、红线自检、承诺词拦截、32 条安全漏报回归用例 |
| `/share/:token` | 只读分享页 | 无需登录只读查看 Issue / Yuyi 裁决 / dak 结果 / 运行回放，可下载 PDF / Markdown；不含团队内部评论，不可写回 |
| `/login` / `/loading` | 登录 / 加载 | 账号登录 + 代码托管平台账号登录；加载阶段校验会话并预取数据 |

### 视觉与交互

- 森林绿 + 暖金 + 象牙纸感设计系统，Element Plus 主题统一覆盖；
- 协作舞台包含任务派发通道、dak 工作卡进度与思考流、产出物生成与汇聚动画、Yuyi 裁决卡；
- 自适应布局、骨架屏、定制空状态插画、减少动效适配。

## 6. 代码托管平台接入

- **支持平台**：GitHub、GitLab、Gitee。
- **平台账号登录 / 绑定**：使用个人访问令牌（PAT），服务端验证账号身份后签发会话并仅在服务端内存保存令牌；不会写入浏览器存储或代码仓库。
- **我的仓库**：读取账户下仓库，展示公开 / 私有、Star、Issue 数、默认分支、更新时间，支持搜索、刷新、更换账号、解除绑定。
- **仓库同步**：同步开放 Issues 与 Pull Requests（标题、作者、标签、分支、状态等）。
- **人工确认后的真实操作**：
  - Issue：应用标签、发布回复、指派负责人（原有分诊写回）；追加评论、关闭、重新打开（仓库维护面板，需二次确认，安全类额外提示）。
  - PR：评论、合并、关闭、重新打开（PR 列表，需二次确认；草稿 PR 不可合并）。
- 所有仓库写操作都会进入审计日志，并受当前账号角色权限约束。

## 7. 团队协作与权限

- **团队评审**：Issue 详情内发表内部评论，支持 `@handle` / `@用户名` 提及团队成员，评论与提及不回写 GitHub / GitLab / Gitee 公开区。
- **任务认领与交接**：我来认领、转交给团队成员、取消认领；自动写入协作时间线与审计。
- **协作审计**：评论、认领、转交、分享创建 / 重新生成 / 撤销、人工仓库操作均可在 `运行轨迹与审计 → 协作审计` 查看与检索。
- **只读分享链接**：7 天有效，可复制 / 重新生成（旧链接立即失效）/ 撤销；访客无需登录查看并下载报告，不暴露团队内部评论，不可写回。
- **多角色权限**：

| 角色 | 查看 / 下载报告 | 评论 / 认领 / 转交 / 分享 | 分诊 / 写回 / 仓库操作 |
|---|---|---|---|
| 维护者 | ✓ | ✓ | ✓ |
| 安全负责人 | ✓ | ✓ | ✓ |
| 只读访客（`viewer / viewer123`） | ✓ | ✗ | ✗（服务端 403 拦截） |

## 8. 报告导出与音效

**报告导出**（分诊详情与只读分享页）：

- Markdown：`IssuePilot-report-<编号>-<标题>.md`
- PDF：A4 多页排版，含 Yuyi 裁决、dak 结果、编排性能、治理红线、运行轨迹
- JSON：完整 `issue + triage + trace` 数据

**音效**（Web Audio API 合成，无外部音频文件）：

- 执行过程音效：开始执行时上行双音激活，执行期间每 2.4 秒轻柔脉冲；暂停 / 完成 / 切后台自动停止；
- 任务完成音效：上行四音完成和弦；
- 支持协作舞台与 Issue 详情页头的音效开关，偏好保存在 localStorage；首次需一次点击或按键解锁浏览器音频。

## 9. 技术栈与目录结构

**统一技术栈（运行时）**：Vue 3、Vite、TypeScript、Element Plus、ECharts、vue-router、jsPDF、html2canvas、Vitest；Node.js 20（零第三方依赖动态服务端）；DeepSeek / OpenAI-compatible Chat Completions；Go 1.22+（Harness、后端契约与测试）。历史 FastAPI + React 原型已移除；Python 3 仅用于 JSON Schema 校验脚本，不参与运行时。

```text
.
├─ README.md                                # 项目总入口与文档位置说明
├─ docs/                                    # 全部文档统一收敛目录（索引：docs/README.md）
│  ├─ README.md                             # 文档索引
│  ├─ reports/                              # 完整版 / 精简版报告、项目分析 HTML 报告
│  ├─ agents/                               # Yuyi 主智能体、dak 子智能体与 Skill 说明
│  ├─ design/                               # P2 设计系统与可用性自测清单
│  ├─ deploy/                               # Docker / Compose 部署说明
│  ├─ test/                                 # 正式测试文档（计划、契约、安全、E2E、结果、发布清单）
│  └─ archive/                              # 历史 tty 规范、旧分支草稿与测试草稿（仅追溯）
├─ contracts/                               # 5 份 JSON Schema 契约
├─ backend/                                 # Go 后端 + IAH v1 Harness + LLM brain + 单测
│  ├─ main.go / store.go / auth.go / repo.go
│  ├─ agent.go / orchestrator.go / p4_*.go / config.go / llm.go
│  ├─ llm_brain.go                          # 4 个 dak 与 Yuyi 接入远端模型
│  └─ Dockerfile
├─ frontend/                                # Vue 3 工作台
│  ├─ src/pages/                            # 分诊总览、Issue、详情、轨迹、团队协作、安全、分享、登录等
│  ├─ src/components/                       # Layout / AgentLiveStage / CollaborationPanel / RepoConnect / PlatformAuthDialog / EmptyState / OrchestrationFlow
│  ├─ src/agentRuns.ts                      # 演示剧本与真实分诊 → 协作舞台数据转换
│  ├─ src/report.ts                         # Markdown / PDF / JSON 报告导出
│  ├─ src/sound.ts                          # 执行 / 完成音效与静音偏好
│  ├─ src/platforms.ts / auth.ts / api.ts / types.ts / utils.ts
│  ├─ src/utils.test.ts                     # Vitest 单测
│  └─ public/demo-data.json                 # 公开演示站种子数据
├─ server-node/                             # 线上 Node.js 20 动态服务端
│  ├─ server.mjs                            # 鉴权 / API / 协作 / 限流 / 静态托管
│  ├─ triage.mjs                            # 多智能体分诊流水线
│  ├─ agents-llm.mjs                        # 提示词、输出归一化与护栏
│  ├─ llm.mjs                               # DeepSeek / OpenAI-compatible 客户端
│  └─ platforms.mjs                         # GitHub / GitLab / Gitee 适配
├─ tests/                                   # JSON 离线夹具与校验脚本
├─ tools/                                   # JSON Schema 契约校验脚本
├─ .github/workflows/ci.yml                 # 前端测试/构建、Node 语法检查、Go 测试、契约校验
├─ .env.example                             # 环境变量示例（真实 .env 不入库）
├─ .gitignore
└─ README.md
```

## 10. 快速开始

环境要求：Node.js 20+、Go 1.22+（可选，本地 Go 后端 / 测试）、Python 3（契约校验脚本）。

### 1）本地运行线上同款 Node 服务端（推荐）

```bash
# 项目根目录创建本地 .env（已在 .gitignore 中忽略，禁止提交）
# ISSUEPILOT_MODE=api
# LLM_PROVIDER=deepseek
# LLM_DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
# LLM_DEEPSEEK_API_KEY=sk-...          # 替换为你自己的 Key
# LLM_DEEPSEEK_MODEL=deepseek-chat

cd frontend && npm install && npm run build && cd ..
PORT=8000 node server-node/server.mjs
# 打开 http://127.0.0.1:8000/
```

若暂时没有模型 Key，可将 `ISSUEPILOT_MODE=mock`（或删除 Key），分诊自动使用确定性规则兜底；界面模型徽标会显示“规则兜底模式”。

### 2）Vue 前端开发模式

```bash
cd frontend
npm install
npm run dev
# http://127.0.0.1:5173
```

### 3）运行测试

```bash
cd frontend
npm test                 # Vitest 单测（utils.test.ts 25 项）
npm run build            # vue-tsc + vite build

cd ../backend
go test ./...            # Go 后端（契约 / 安全回归 / LLM 适配 / 编排）
```

### 4）Go 后端（可选）

```bash
cp .env.example .env     # 填写 LLM_PROVIDER=deepseek 与 LLM_DEEPSEEK_API_KEY
cd backend && go run .   # 默认 :8000；配置 Key 后 4 个 dak 与主 Agent 走远端模型
```

### 5）Docker（Go + Vue）

```bash
docker build -f backend/Dockerfile -t issuepilot .
docker run -p 8000:8000 --env-file .env issuepilot
```

## 11. 环境变量与大模型配置

`.env` 已加入 `.gitignore`，只提交 `.env.example`；**真实 Key 不入库、不写入前端、不出现在接口响应和日志中**。

| 环境变量 | 说明 |
|---|---|
| `ISSUEPILOT_MODE` | `api`（启用远端模型，配置 Key 后默认）或 `mock`（离线规则兜底） |
| `LLM_PROVIDER` | 首选厂商：`deepseek` / `qwen` / `ark` / `openai` / `custom` |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` | 通用 OpenAI-compatible 覆盖项（优先级最高） |
| `LLM_DEEPSEEK_BASE_URL` / `LLM_DEEPSEEK_API_KEY` / `LLM_DEEPSEEK_MODEL` | DeepSeek（默认 `https://api.deepseek.com/v1` / `deepseek-chat`） |
| `LLM_QWEN_*` / `LLM_ARK_*` / `LLM_OPENAI_*` / `LLM_CUSTOM_*` | 其他 OpenAI-compatible 厂商 |
| `LLM_TIMEOUT_SECONDS` / `LLM_TEMPERATURE` / `LLM_MAX_TOKENS` | 生成参数 |
| `ISSUEPILOT_DB` | Go 后端存储配置（SQLite 路径或 `memory`） |

配置规则：配置了 Key 且 `ISSUEPILOT_MODE` 不为 `mock` 时启用模型；未配置 Key 或模型调用失败时自动回退确定性规则，并在轨迹元数据中记录失败原因。公开演示站通过部署平台的服务端环境变量注入 Key，并启用调用限流。

## 12. API 一览（Node 动态服务端）

所有业务接口除标注外均需要 `Authorization: Bearer <token>`；只读访客对写接口返回 403。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` / `/api/ready` | 健康检查 / 就绪探针（含模型状态，不返回 Key） |
| POST | `/api/auth/login` | 本地账号登录（maintainer / security / viewer） |
| POST | `/api/auth/platform/login` | 使用 GitHub / GitLab / Gitee 令牌登录 |
| GET | `/api/auth/me` / `POST /api/auth/logout` | 当前用户与权限 / 退出登录 |
| GET | `/api/team` | 团队成员与当前账号信息 |
| GET | `/api/collab/overview` | 团队协作总览（成员、待办、提及、分享、动态） |
| GET | `/api/stats` | 总览统计 + 模型状态 + 协作待办 |
| GET | `/api/issues` | Issue 列表（`q` / `type` / `status` / `assignee=me|unassigned|assigned|用户` / 分页） |
| POST | `/api/issues` | 新建本地 Issue |
| GET | `/api/issues/{id}` | Issue 详情 + 分诊 + 轨迹 |
| POST | `/api/issues/{id}/triage` | 运行分诊（Yuyi + 4 dak 调用模型，失败规则兜底，含限流） |
| POST | `/api/issues/{id}/approve` / `reject` | 人工确认写回 / 打回人工 |
| GET/POST | `/api/issues/{id}/collab` / `comments` / `assign` / `share` | 协作面板读取、评论与 @提及、认领 / 转交、只读分享创建（DELETE 撤销） |
| GET | `/api/repo/status` / `pulls` | 仓库连接状态 / 开放 PR 列表 |
| POST | `/api/repo/connect` / `sync` / `disconnect` | 连接 / 同步 / 断开代码托管仓库 |
| POST | `/api/repo/issues/{id}/action` | 仓库 Issue 操作（comment / close / reopen，人工确认后真实调用） |
| POST | `/api/repo/pulls/{id}/action` | PR 操作（comment / close / reopen / merge，人工确认后真实调用） |
| GET | `/api/platform/session` / `repos` | 已绑定平台账号 / 账户下仓库列表 |
| POST | `/api/platform/connect` / `disconnect` | 绑定 / 解除平台账号 |
| GET | `/api/traces` / `/api/traces/{traceId}` | 轨迹列表 / 详情 |
| GET | `/api/audit` | 审计记录（`issue_id` / `trace_id` / `scope=collab`） |
| GET | `/api/shared/{token}` | 公开只读分享内容（无需登录） |
| GET | `/api/config` / `/api/security` | 规则配置 / 安全中心数据 |

Go 后端（`backend/`）提供同源接口的子集（Issue / 分诊 / 轨迹 / 审计 / 配置 / 安全 / P4 调试），并包含 IAH Harness 与契约测试。

## 13. 安全设计与治理红线

- **安全零漏**：确定性安全信号词与提示注入预检 OR 模型判定；任一命中即走安全路径；32 条伪装安全回归全部命中。
- **安全升级路径**：P0 优先；仅内部升级建议，不生成公开回复草稿，引导私有漏洞报告 / `SECURITY.md`。
- **不自动关闭**：分诊白名单不含 close；关闭 / 合并只能在维护台人工二次确认后执行；安全类额外提示。
- **不替维护者承诺**：承诺词与关闭表述拦截（已修复 / 会尽快 / 保证 / 下个版本一定 / 可以关闭等）；草稿默认需人工复核。
- **提示注入防护**：Issue 文本与模型输入按不可信数据处理；提示词明确忽略指令注入；输出必须通过契约与护栏。
- **密钥与隐私**：Key 仅保存在 `.env` / 部署平台服务端环境变量；前端与接口响应不包含 Key；平台访问令牌仅保存在服务端内存。
- **账号与接口安全**：`crypto.randomBytes(32)` 强随机会话令牌；API 返回 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`；静态路径做 URI 解码异常与路径穿越拦截；输入长度与白名单校验。
- **演示站限流**：DeepSeek 分诊调用每会话每小时 10 次、全站每小时 60 次，超出返回 429 提示。
- **只读角色强制**：只读访客所有写接口由服务端返回 403，前端同步禁用操作。
- **审计与可追溯**：分诊、评论、认领 / 转交、分享、仓库操作均写入 append-only 审计记录。

## 14. 演示脚本

1. **登录**：用 `maintainer / issuepilot123` 登录，或用 GitHub / GitLab / Gitee 令牌登录并读取账户仓库。
2. **接入仓库**：在“我的仓库”中选择仓库一键连接同步真正 Issues；Issue 工作台可切换 Pull Requests。
3. **协作舞台**：首页查看 Yuyi × dak 协作舞台，切换缺陷 / 安全 / 提问场景，观察任务派发、dak 分析、产出物生成与汇聚动画，体验音效和执行 / 完成反馈。
4. **运行分诊**：在 Issue 工作台或详情运行分诊，查看真实 DeepSeek 驱动的 Yuyi + 4 dak 结果、证据、负责人候选、草稿与运行轨迹。
5. **导出报告**：在分诊详情下载 PDF / Markdown / JSON 报告。
6. **团队协作**：详情内认领 / 转交、评论并 @ 同事、创建只读分享链接，在 `/team` 与 `/traces → 协作审计` 查看动态与审计。
7. **真实处理**：在 Issue 详情执行人工确认写回或仓库维护操作；在 PR 列表人工确认合并 / 关闭 / 评论。
8. **权限体验**：用 `viewer / viewer123` 登录，确认只读访客可查看与下载报告但写操作被禁用并返回 403。
9. **安全中心**：查看 32/32 安全回归、红线自检与承诺词拦截结果。

## 15. 验证记录

- `cd frontend && npm test`：`utils.test.ts` 25 项全部通过；
- `cd frontend && npm run build`：vue-tsc + Vite 构建通过；
- `cd frontend && npm run test:e2e`：Playwright Chromium 端到端 5/5 通过（登录与总览、Issue 搜索与报告下载、新建并分诊、团队/轨迹/规则/安全页面、只读访客 403）；
- `cd backend && go test ./...`：共 58 项，57 通过、1 跳过（`TestP4AgentsWithDeepSeekBrainSmoke` 需 `P4_TEST_REMOTE_BRAIN=1`）、0 失败；
- `python3 tools/validate_p4_schemas.py`：P4 Schema 48/48 通过（type_triage 12、evidence_check 11、label_owner 11、reply_draft 11、skipped 3）；
- 离线夹具：4 份 `contract_samples` 共 18/18 可解析，`issue_cases.json` 60 条，`security_cases.json` 50 条（32 baseline + 18 extended）；
- Node 服务端本地冒烟：DeepSeek 真实分诊（6 次模型调用，失败 0）、安全类提示注入防护（仍判安全、`draft_md=null`）、三平台公开仓库同步（GitHub / GitLab / Gitee）、PR 同步、协作认领 / 评论 / 分享 / 只读 403、静态路径穿越拦截（400）、响应安全头、限流逻辑；
- GitHub Actions `ci`：运行 **#52946966949**（提交 `51c373c`）五个 job 全部成功（frontend、node-server、backend、contracts、e2e），记录见 `docs/test/test-results.md`；
- 公开演示站部署成功并验证在线：<https://37qbicj6z2uopgjz3pz.traesite.cn>，`/api/health` 显示 `mode=api`、DeepSeek 已配置。

## 16. 技术栈统一与文档说明

- 当前主分支为 `main`，已吸收各工作分支的报告、文档与成果；后续开发、测试与提交统一在 `main`。
- 运行时技术栈统一为 **Vue 3 + Node.js 20 动态服务端 + Go 1.22+ 后端**；历史 FastAPI（`server/`）+ React（`web/`）原型已移除，不再保留重复实现。
- 全部文档与交付物集中在 `docs/`，入口见 [docs/README.md](docs/README.md)：报告在 `docs/reports/`，智能体说明在 `docs/agents/`，设计在 `docs/design/`，部署在 `docs/deploy/`，测试材料在 `docs/test/`，历史规范归档在 `docs/archive/`。
- CI 统一为 `.github/workflows/ci.yml`：前端单测与构建、Playwright E2E、Node 服务端语法检查、Go vet 与单测、P4 Schema 契约校验。
- 测试材料已完成去草稿化：正式文档在 `docs/test/`（索引 `docs/test/README.md`），原 `docs/test/p5/` 草稿归档到 `docs/archive/test-drafts/`。
- 本仓库中 `.env`、`.uploads/`、`frontend/dist/`、`node_modules/` 等已被 `.gitignore` 忽略；`.env.example` 仅包含变量名与占位示例。

---

更详细的设计依据、调研与五人分工报告见 [`IssuePilot-项目分析与五人分工报告.html`](docs/reports/IssuePilot-项目分析与五人分工报告.html)；完整版与精简版项目报告见 [`docs/reports/`](docs/reports/)。
