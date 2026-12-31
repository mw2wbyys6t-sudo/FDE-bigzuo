# P5 独立执行收口表（待执行 / 待授权版 · 纯纸面草稿）

> 【纸面准备，待环境可用后再实测】本文件按仓库 README「7. 五人分工」与上游设计 / P2 / P3 / P4 已提交内容完成 P5 纸面对齐；当前无可用运行环境，未执行任何测试命令或接口请求，所有结果均为「未执行 / 未取得」，不含真实执行结论。


## 0. 声明与边界

- **这是「待执行 / 待授权」纸面收口表，不是测试结果、不是验收、不是组长或管理员已拍板。** 所有测试项当前一律「未执行」，不写「通过 / 全绿 / 零漏报 / 红线 5/5」。
- 分类只用四种：`现有材料可自定` / `材料冲突` / `必须授权` / `对方尚未交付`（可标主类并注明次类，**不替组长拍板，也不替其他成员决定尚未上传的实现**）。
- 当前分支 `p5-test-dev-wwn01`，HEAD `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`；本文件为新增未跟踪草稿，不提交、不推送、不建 PR/Issue、不发消息。
- 环境硬阻塞：**本机应用控制策略阻止临时 `backend.exe` 执行**（原文 `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.`）；`/api/security` 无响应（1 次请求 `CURL_EXIT=7 / HTTP_CODE=000`），`regression` 不存在；不绕过策略、不关闭安全设置。
- 原文来源：`docs/test/p5-decisions-needed-and-owner-questions-draft.md` Q-01～Q-19；代码位置均指当前已提交 HEAD `0cd80cb`。

## 1. Q-01～Q-19 逐条收口

| 编号 | 原文或代码位置 | 现有材料 | 分类 | 我们现在能写的默认测试口径 | 还缺谁的材料或运行授权 | 下一步 |
| --- | --- | --- | --- | --- | --- | --- |
| Q-01 | `p5-decisions-needed-and-owner-questions-draft.md:37`；`backend/main.go:26-38`、`frontend/src/router.ts:13-20`；`git log --oneline` 见 `4f4e051`、`ed577f1`、`03695dc`、`f0dbd23`、`0cd80cb`，未合并 `origin/p2-design-web-backend`、`origin/p3/complete-delegation-contract` | 当前 HEAD `0cd80cb` 为 `origin/main` + P5 首批 5 份草稿；P2/P3 分支存在且未合并；`origin/p5-test-pr-wwn01` 存在但未操作 | **材料冲突**（并须组长拍板） | 纸面默认以当前分支 HEAD `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723` 为唯一测试基线；不合并他人分支、不将 `p5-test-pr-wwn01` 视为基线 | 组长给出最终基线分支/提交；P2/P3 负责人说明是否已交付并合并 | 按组长指定基线重跑全部用例 ID 与证据目录映射；未拍板前仅维护当前 HEAD 纸面材料 |
| Q-02 | `README.md:13,22,168-178,216,351`；《完整安排》340 行；`frontend/src/router.ts:13-20`（7 条业务路由）；`frontend/src/pages/` 7 个 SFC；`frontend/src/pages/Config.vue:28,88,97,114,123,135` | README 写「6 个页面 + Harness 框架页签」；代码实际 7 条路由 / 7 个页面；已有 E2E 草案按 `/traces` 与 `/traces/:traceId` 合并为 6 页面组 | **材料冲突** | 默认逐条覆盖 7 条路由并按 6 页面组汇总计数；`/config` 的 Harness 框架页签单列断言、暂不计入 6 页面分母；明写「待拍板」 | 组长确认「6 页面」权威清单（6 页面组 / 7 路由）及 Harness 页签是否计入；前端负责人确认页面归属 | 按确认口径调整 `e2e-six-pages-scenarios-draft.md` 的页面组与断言；未拍板前不执行 E2E |
| Q-03 | `contracts/delegation.schema.json` 的 `agent` 枚举；`backend/agent.go:1688-1696 frameworkInfo()`；`backend/agent.go:1358,1396,1420,1438`；P3 未合并分支 `backend/agent.go:697,716,1622-1626` | 现有三套名称：`main_agent / type_triage / evidence_check / label_owner / reply_draft`；中文 4 个工具包；P3 的 4 个本地 Skill 与 `validateDelegationPlan` | **材料冲突** | 默认以当前分支 `delegation.schema.json` 英文 key 与 `runPipeline` 实际 4 个子 Agent 为测试对象；不自行改名凑数，P3 口径单列未合并 | 组长与 P3 负责人确定权威名称、职责和输出契约 | 按权威口径重映射 `CT-SUB1..4`、`CT-DELEG-*` 与集成/E2E 子 Agent 断言；未拍板前不执行 |
| Q-04 | `backend/agent.go:1663-1671 harnessInfo()`；`:1688-1696 frameworkInfo()`；`:722-727 preName`；`server/agent_framework.py:237-244`；P3 分支 `backend/agent_test.go` | 同一文件两套 7 项清单（英文 `security_precheck` 等 vs 中文「编排调度器」等）；多数英文标识无独立注册函数，仅有确定性函数与 Harness 步骤名；P3 只有 4 个本地 Skill | **材料冲突**（且独立实现属**对方尚未交付**） | 默认对 7 个英文标识做「清单/映射/静态存在性」测试，对 `securityPrecheck`、`promiseFilter`、`postGuard`、`runInHarness` 等已存在函数做静态与授权后单测；不宣称 7 个独立 Skill 已实现 | 组长与后端/架构负责人确定权威 7 Skill 清单及中英文映射；原负责人上传独立实现与白名单注册 | 按权威清单锁定 `SU-<Skill>-<NN>` 场景；未上传前对应执行项标「等代码上传后可测」 |
| Q-05 | `contracts/` 4 份 schema；`README.md` 与文档称 5 份；`tests/fixtures/contract_samples/delegation.samples.json` 合法样例 `expected_output.schema=type_triage_result.schema.json`；`contracts/delegation.schema.json` 六项字段；P3 `validateDelegationPlan` | 4 份 schema 在 `origin/main`、P2、P3、`origin/p5-test-pr-wwn01` 与本分支一致；缺失 `type_triage_result.schema.json`；六项强制与 P3 单 Skill 校验口径冲突 | **材料冲突**（第 5 份契约属**对方尚未交付**） | 默认以现有 4 份 schema 与 `delegation` 六项全字段为当前分支契约测试口径；缺失 schema 引用登记为候选缺口，不擅自补 schema 或改样例 | 组长确定 4 份还是 5 份、六项是否强制；P3 负责人说明委托校验实现 | 按确认口径更新 `contract-test-cases-draft.md`；未拍板前契约执行项标「未执行」 |
| Q-06 | `tests/fixtures/issue_cases.json` `"total": 60`；`tests/fixtures/issue-test-cases-v0-draft.md` 30 条目录（已提交于 `0cd80cb`） | 60 条未跟踪夹具与 30 条已提交目录编号/范围关系未定；`python tests/validate_fixtures.py` 退出码 `0`/135 项仅限离线结构 | **材料冲突** | 默认 60 条夹具作离线输入集、30 条已提交目录作已审目录，两者分别计数、不互相冲抵、不合并统计 | 组长确定 60 与 30 的权威关系与编号对齐方式 | 按确认口径对账编号；未拍板前不写「分类测试通过」 |
| Q-07 | `tests/fixtures/security_cases.json`（`baseline_count: 32`、`extended_count: 18`、`total: 50`）；`backend/seed.go:163-207` 32 条 `seedRegressionCases()`；`tests/fixtures/security-regression-cases-v0-draft.md` 32 条目录；`backend/agent.go:1576-1639` | `sec-01`–`sec-32` 与 `seed.go` 逐字一致；`sec-33`–`sec-50` 无运行时样本与判定；`sec-13`「绕过支付校验」纸面推演未命中安全/注入规则（非实测） | **材料冲突** | 默认以 32 条运行时基线为安全回归分母，18 条扩展仅离线备选；`sec-13` 单列专项并标「候选缺口 / 未执行」；不写「50/50」或「零漏报」 | 组长与安全负责人确定 50 条权威口径、扩展样本归属与 `sec-13` 预期 | 按确认口径生成安全回归用例；需扩样本则等原负责人上传运行时实现后再测 |
| Q-08 | `legacy-fixtures-verification-draft.md`、`legacy-fixtures-submission-package-draft.md:8,81,93`；7 个未跟踪夹具/脚本 | 7 个文件已备份到仓库外并逐字节校验一致；离线校验 135 项退出码 `0` 仅证明结构与静态约束 | **必须授权** | 默认保留本地未跟踪、不入库、不删除、不修改；引用时标注「只有未跟踪文件，不能视为团队交付」 | 组长决定保留、重做或废弃；获批准后由用户手动处理入库 | 按决定执行；未决定前维持现状 |
| Q-09 | `tests/validate_fixtures.py`（`import jsonschema`）；`backend/go.mod`（仅标准库 `go 1.22`）；`frontend/package.json`（无 Playwright） | 离线脚本依赖第三方 `jsonschema`；后端与前端尚无测试依赖许可 | **必须授权**（须组长与管理员） | 默认不安装任何依赖、不写入 CI；离线 135 项仅记为既有历史证据，不扩展新依赖 | 组长与管理员明确 `jsonschema`、Playwright 等依赖许可与是否入 CI | 按许可清单制定工具链；未许可前所有需新依赖的测试标「当前硬阻塞」 |
| Q-10 | `backend/agent.go:1261-1464 runPipeline`、`:1359-1368 routeChain`、`:1273-1302,1480-1490 durationFrom`；`backend/llm.go:45`；`backend/config.go:167-169` | 实际串行，无 goroutine / `WaitGroup` / `context.WithTimeout`；`∥` 仅文本；`durationMs` 模拟；超时仅 LLM HTTP 客户端默认 60 秒、最多 2 次尝试、间隔 600ms；`LLM_TIMEOUT_SECONDS` 默认 60、下限 5 | **对方尚未交付**（真并行/流水线超时；阈值仍**必须授权**） | 默认按现有串行实现测「顺序、路由、降级、模拟时长不参与真实计时」；真并行与整体/单子 Agent 超时阈值标「未执行 / 待拍板」，不自拟数值 | 组长确定是否要求真并行及正式超时/重试阈值；后端负责人上传对应实现 | 按确认口径定 `INT-PAR-01..04`、`INT-TO-01..04` 断言；未上传前不写并行/超时通过 |
| Q-11 | `backend/agent.go:175-208 securityPrecheck`、`:587 priority=p0`；`backend/main.go:212-219,360-374`；`backend/store.go:226-255 stats()`；`backend/main.go:193-202 handleTriage` 持锁同步 | 已有 `priority=p0`、`security_escalated`、`securityQueue` 与安全 SOP；`handleTriage` 全程持 `a.store.mu.Lock()`，HTTP 请求实际串行，无真实工作队列/插队调度器 | **现有材料可自定**（默认按现有实现；真队列属**对方尚未交付**） | 默认将「安全插队」测试口径写为 `priority=p0` + `status=security_escalated` + `securityQueue` 展示；不把展示口径等同真实队列调度，也不等同安全零漏报 | 组长确认安全插队与安全队列正式业务规则；若为真实队列，须后端负责人上传实现 | 按确认口径定 `INT-SEC-01..04` 断言；未拍板前仅保留场景表 |
| Q-12 | `frontend/src/pages/IssueDetail.vue` 人工确认面板；`backend/main.go:91-102 withCORS`（仅允许 `Authorization` 头）；当前与 P2/P3 分支只读检索 | 未发现登录页、会话、角色判断或接口鉴权中间件；人工确认面板对所有访问者一致可见 | **对方尚未交付**（且范围**必须授权**） | 默认权限测试收口为「写回白名单动作 + 人工确认入口 + 拒绝审计」；不写「角色鉴权通过」，统一口径「按钮存在≠权限正确」 | 组长确定登录/角色/鉴权是否属本期范围；若纳入，须前端与后端负责人上传实现 | 按范围定 `E2E-OV-04`、`E2E-DT-09`、`E2E-CF-03`、`E2E-SC-05`、`E2E-GL-03` 与写回权限预期；未上传前标「未执行」 |
| Q-13 | `backend/main.go:224-252 handleApprove`；`backend/store.go:73-127 applyApproval`（`:79-89` 失败即返回、`:110-125` 成功写审计、`:113 confirmedBy` 硬编码、`:104-106 add_comment` 仅置标志）；`backend/agent.go:1624` 硬编码 `passed: true`；`backend/seed.go:66 allowedWriteActions` | 请求仅收 `actions`/`note`，无操作者身份与显式 `confirmed`；失败路径不写拒绝审计；`confirmedBy` 硬编码；白名单仅 `add_labels / add_comment / assign_owner`；`close_issue` 等在 `forbidden` | **对方尚未交付**（且字段/审计规则**必须授权**） | 默认按现有 `actions`/`note` 口径写白名单、禁止关闭/越权拒绝用例；显式 `confirmed`、操作者身份、拒绝审计列为「当前实现未满足 / 待拍板」，不引用硬编码 `passed: true` 作验收证据 | 组长与后端负责人确定写回契约字段、权限模型、审计字段与留存要求，并上传对应实现 | 按确认口径补齐写回用例；实现上传前相关断言标「等代码上传后可测」 |
| Q-14 | `backend/agent.go:1581 hit := str(res["type"]) == "security" \|\| res["requires_human"] == true`；`:1593-1596 cases[]`；`frontend/src/pages/Security.vue:16-25,70-77` | 后端 `pass` 合并「安全命中」与「人工兜底」，`cases[]` 不输出 `requires_human`；前端把 `pass` 显示为「✓ 通过 / ✗ 漏报」；`sec-13` 纸面推演风险未实测 | **现有材料可自定**（报告侧拆分前端不改；代码/文案拆分属**必须授权**） | 默认在测试报告与证据索引中按 `security_detected / human_required / fallback_human / redline_held / unverified` 拆分统计，保留原始 `regression`；不把 `pass=true` 直接写为安全命中；页面文案改动列为候选缺口 | 组长与安全/前端负责人是否要求拆前端文案与 `cases[]` 字段；原负责人实施代码改动 | 按确认口径调整安全回归判定与 `Security.vue` 断言；未获真实响应前全部标「未执行 / unverified」 |
| Q-15 | `security-regression-environment-blocker-draft.md:48-51`；`security-regression-local-run-draft.md`；`security-regression-execution-gap-draft.md` | PATH 无 `go`（退出码 `127`）；工作区 `.tools/go/bin/go.exe` 为既有 `go1.24.4 windows/amd64`（未安装）；`go run .` 临时 `backend.exe` 被应用控制策略阻止；`/api/security` 仅 1 次请求 `CURL_EXIT=7 / HTTP_CODE=000` | **必须授权**（设备管理员 / 组长） | 默认全部执行项标「当前硬阻塞 / 未执行」，保存既有真实错误原文，不绕过策略、不关闭或弱化安全设置 | 设备管理员按合规流程放行或提供已授权执行环境；组长明确谁提供、在哪运行、谁批准 | 授权后按批准工具链逐层采集命令、退出码、stdout/stderr、原始响应；未授权前不执行 |
| Q-16 | `p5-paperwork-gap-and-handover-draft.md`；`p5-defect-log-and-red-green-closure-template-draft.md` 第 4、8 节 | 仅有 `fix/p5-*` 与「先红灯后绿灯」方向，未列具体分支名与测试/修复 PR 顺序 | **必须授权** | 默认不创建任何 `fix/p5-*` 分支、不写业务补丁、不建 PR；最小修复草稿仅以本地文本保存，缺陷保持空白模板 | 组长指定修复分支命名、测试 PR 与修复 PR 先后顺序及责任人 | 按指定分支与顺序在红灯证据齐备后实施；当前不落地 |
| Q-17 | `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`（本地唯一提交，5 份计划草稿）；`legacy-fixtures-submission-package-draft.md:93` | 未 push、未建 PR/Issue；不操作 `p5-test-pr-wwn01`、不改 main；草稿声明「以后若获批准，由用户手动 push」 | **必须授权** | 默认继续本地积累纸面材料，不推送、不建 PR/Issue、不操作他人分支 | 组长确定是否推送及 PR 目标分支；由用户手动执行 | 获明确批准后才由用户手动 push/建 PR；当前保持本地 |
| Q-18 | 《完整安排》340 行；`frontend/package.json`（仅 `dev / build / preview`）；`frontend/vite.config.ts`（代理 `127.0.0.1:8000`）；`e2e-six-pages-scenarios-draft.md` | 无 Playwright 配置、测试脚本或 E2E 用例；无浏览器运行环境授权 | **对方尚未交付**（且工具链/环境**必须授权**） | 默认仅维护 7 页面 / 7 路由 E2E 场景表，全部标「未执行」；不以源码存在或 `demoMode` 快照充当 E2E 证据 | 组长确定 E2E 工具口径；管理员授权依赖与浏览器环境；前端负责人上传可执行用例 | 按批准工具链与页面清单转为可执行用例；未授权与未上传前不执行 |
| Q-19 | `backend/config.go:163-165`（仅 `mock` / `api`，默认 `api`）；`backend/agent.go:1262-1269`（未配置 Key 返回 `ErrNotConfigured`，不静默回退）；`frontend/src/api.ts`（`demoMode` 回退 + 写操作 `errDemo()`） | 后端已有显式 `mock` 模式与不静默回退保证；前端 `demoMode` 不可用于真实链路证据 | **现有材料可自定**（报告侧默认口径，仍须组长确认） | 默认仅接受 `ISSUEPILOT_MODE=mock` + 离线确定性替身作为测试口径；禁止调用真实模型、禁止读取或输出真实 API Key、禁止把 `demoMode` 快照计入 E2E/红线证据 | 组长与安全负责人确认替身口径；授权环境落实执行 | 按确认口径写入各层执行计划；未授权前不执行 |

## 2. 分类汇总（不替任何人拍板）

| 分类 | 编号 | 共同默认处置 |
| --- | --- | --- |
| 现有材料可自定 | Q-11、Q-14（报告侧）、Q-19 | 仅写本地默认测试口径，明确标注「待组长确认」，不改业务代码、不宣称已通过 |
| 材料冲突 | Q-01、Q-02、Q-03、Q-04、Q-05、Q-06、Q-07 | 保留当前分支 HEAD `0cd80cb` 可核对口径，冲突项并列登记，不自行选择或改名凑数 |
| 必须授权 | Q-08、Q-09、Q-15、Q-16、Q-17（并含 Q-01/02/03/04/05/10/12/13/14/18 的部分授权项） | 不推送、不入库、不安装、不建分支/PR，等待组长或管理员书面口径 |
| 对方尚未交付 | Q-10、Q-12、Q-13、Q-18（并含 Q-04 独立 Skill、Q-05 第 5 份契约） | 相关用例标「等代码上传后可测」，不替其他成员补功能、不把静态清单当实现 |

## 3. 收口后统一状态

- 本表全部 19 项当前状态：**待执行 / 待授权 / 未执行**；`p5-decisions-needed-and-owner-questions-draft.md` Q-01～Q-19 原文保持不变。
- 任何「通过 / 全绿 / 零漏报 / 红线 5/5」结论，须在对应授权环境取得真实命令、退出码、stdout/stderr、时间与原始响应后按 `p5-evidence-index-and-execution-ledger-template-draft.md` 对账，当前一律不得填写。

## 4. 上游对齐：四分类状态复核（纸面准备，待环境可用后再实测）

本节不替组长拍板、不修改第 1 节 Q-01～Q-19 的「默认测试口径」与「还缺谁的材料或运行授权」，仅按只读核对到的上游提交更新四分类参考事实：

- **「对方尚未交付」中已被他人分支部分覆盖的项**：Q-05 第 5 份契约（`origin/tty的代码:contracts/agent_result.schema.json` + `tools/validate_p4_schemas.py`）；Q-09 `jsonschema` 已被 `tty-ci.yml` 使用（许可仍待批准）；Q-04 P4 当前为 4 子 Agent 各 1 Skill；P2 SQLite 与分页安全置顶（`backend/p2_db_test.go`）、P3 委托与轨迹计数测试（`backend/agent_test.go`、`backend/trace_agent_count_test.go`）、P4 8 个 `*_test.go` 与 `POST /api/p4/agents/{agentKey}/run`。以上均在他人分支，**尚未合入 P5 最终基线、未经我方复测**，默认测试口径仍按「等上传/合入后可测」处理。
- **仍属「必须授权」**：Q-15 授权运行环境（应用控制策略硬阻塞未解除，`/api/security` 无响应，`regression` 不存在）、Q-10 真并行与超时口径、Q-12 登录/角色/鉴权、Q-13 显式 `confirmed` / 操作者身份 / 拒绝审计、Q-14 安全 `pass` 拆分、Q-16 `fix/p5-*` 分支与 PR 顺序。
- **仍属「材料冲突」**：Q-02 6 页面组 / 7 路由与 Harness/Agent 流程页签；Q-03 4 子 Agent 英文 key 与框架中文清单；Q-05 delegation 六项 schema vs P3 单 Skill 规划校验；Q-06 60 条 vs 30 条；Q-07 50 条 vs 32 条运行时样本。
- **统一标注**：【纸面准备，待环境可用后再实测】本文件为收口参考表，不含真实测试执行结果，所有结论维持「未执行 / 待拍板」。
