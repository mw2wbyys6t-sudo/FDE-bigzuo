# P5 待拍板事项与负责人问题清单（草稿）

> 【纸面准备，待环境可用后再实测】本文件按仓库 README「7. 五人分工」与上游设计 / P2 / P3 / P4 已提交内容完成 P5 纸面对齐；当前无可用运行环境，未执行任何测试命令或接口请求，所有结果均为「未执行 / 未取得」，不含真实执行结论。


## 1. 草稿声明

- **这是纯纸面整理，不是测试结果，不是 P5 完成，不是验收报告或签字材料。** 本文仅对 `docs/test` 现有草案中的依赖、阻塞与待拍板项做去重汇总，不新增未经代码或现有材料支持的结论。
- **应用控制策略阻塞仍未解除**：`ISSUEPILOT_MODE=mock PORT=18080 go run .` 生成的临时 `backend.exe` 被系统阻止（原文 `fork/exec C:\Users\lenovo\AppData\Local\Temp\go-build1063158532\b001\exe\backend.exe: An Application Control policy has blocked this file.`）；`/api/security` 无响应（1 次请求 `CURL_EXIT=7 / HTTP_CODE=000`），`regression` 不存在；`sec-13`「绕过支付校验」只有纸面推演风险，无实测结论。
- **本轮不改代码、不创建测试文件或 `ci.yml`、不运行测试、不启动服务、不安装依赖、不联网、不调用真实模型、不读取或输出任何真实 API Key、不 commit、不 push、不建 PR/Issue、不操作 `p5-test-pr-wwn01`、不改 main。**
- 当前分支：`p5-test-dev-wwn01`；HEAD：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`；P5 唯一本地提交仍为 `docs (test): add P5 first-batch planning drafts`（5 份计划类草稿）。本文件为新增未跟踪草稿，不构成正式入库或组长同意。
- 文内「可选口径」仅引用现有代码、README、老师要求（《完整安排》）或已有草案中已出现的选项，**不替组长决定**，也不自行补造数值、名称或流程。

## 2. 当前已形成的纸面成果

下表状态只标注「已起草 / 待执行 / 待拍板」，不标注任何测试层通过；所有场景表的实际结果与证据字段仍为「未取得 / 未执行」。

| # | 类别 | 对应文件 | 状态 |
| --- | --- | --- | --- |
| 1 | 测试计划、缺陷分级、发布检查单 | `docs/test/p5-test-plan-draft.md`、`docs/test/defect-severity-draft.md`、`docs/test/release-checklist-draft.md`（3 份已本地提交于 `0cd80cb9`） | 已起草 / 待拍板 |
| 2 | 已提交 v0 用例目录 | `tests/fixtures/issue-test-cases-v0-draft.md`（30 条目录）、`tests/fixtures/security-regression-cases-v0-draft.md`（32 条目录，已本地提交） | 已起草 / 待拍板 |
| 3 | 旧夹具只读验证与待审提交包 | `docs/test/legacy-fixtures-verification-draft.md`、`docs/test/legacy-fixtures-submission-package-draft.md`；对应 7 个未跟踪旧夹具文件（`tests/validate_fixtures.py`、`tests/fixtures/issue_cases.json`、`tests/fixtures/security_cases.json`、4 份 `tests/fixtures/contract_samples/*.samples.json`） | 已起草 / 待拍板 |
| 4 | 安全回归执行缺口、最小离线方案与环境阻塞 | `docs/test/security-regression-execution-gap-draft.md`、`docs/test/security-regression-local-run-draft.md`、`docs/test/security-regression-environment-blocker-draft.md`、`docs/test/security-miss-regression-criteria-draft.md` | 已起草 / 待执行 / 待拍板 |
| 5 | 进度阻塞总账与纸面缺口交接 | `docs/test/p5-progress-and-blockers-draft.md`、`docs/test/p5-paperwork-gap-and-handover-draft.md` | 已起草 / 待拍板 |
| 6 | 写回最小权限 | `docs/test/writeback-least-privilege-test-plan-draft.md` | 已起草 / 待执行 / 待拍板 |
| 7 | 7 个 Skill 单测方案 | `docs/test/skill-unit-test-plan-draft.md` | 已起草 / 待执行 / 待拍板 |
| 8 | 契约测试用例 | `docs/test/contract-test-cases-draft.md` | 已起草 / 待执行 / 待拍板 |
| 9 | 集成测试场景 | `docs/test/integration-test-scenarios-draft.md` | 已起草 / 待执行 / 待拍板 |
| 10 | 6 页面 E2E 场景 | `docs/test/e2e-six-pages-scenarios-draft.md` | 已起草 / 待执行 / 待拍板 |
| 11 | 待拍板事项与负责人问题去重总表 | 本文 `docs/test/p5-decisions-needed-and-owner-questions-draft.md` | 已起草 / 待拍板 |

**证据边界**：`python tests/validate_fixtures.py` 曾真实退出码 `0`、135 项检查通过，仅限离线夹具结构与静态约束；32 条基线样本与 `backend/seed.go:163-207` 逐字一致，仅限文本对照；`/api/security` 的运行时自检不等于 `go test`。以上均不得替代六层测试的真实运行结论。

## 3. 必须由组长或管理员拍板的事项

下表 7 列依次对应统一格式：`编号｜待拍板事项｜为什么现在卡住｜可选口径（只列已知选项）｜不拍板会影响什么｜建议负责人｜当前状态`。

| 编号 | 待拍板事项 | 为什么现在卡住 | 可选口径（只列已知选项） | 不拍板会影响什么 | 建议负责人 | 当前状态 |
| --- | --- | --- | --- | --- | --- | --- |
| Q-01 | 最终基线：分支和提交 | 当前 `p5-test-dev-wwn01` HEAD `0cd80cb9` 仅含 P5 纸面草稿；`origin/p2-design-web-backend`、`origin/p3/complete-delegation-contract` 未合并，`origin/p5-test-pr-wwn01` 存在但未操作；P2/P3 在前端分页与安全置顶、委托校验与默认模式上与当前分支存在差异 | ① 以当前分支 HEAD `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`（`origin/main` + P5 草稿）为基线；② 合并 `origin/p2-design-web-backend` 后为基线；③ 合并 `origin/p3/complete-delegation-contract` 后为基线；④ 其他由组长指定（`p5-test-pr-wwn01` 在已有草案中明确不视为已合并的最终基线） | 单测、契约、集成、E2E、安全回归与最小补丁全部无法定型，易因基线漂移整体返工 | 组长（与 P2/P3 负责人协调） | 待拍板 |
| Q-02 | 「6 页面」权威清单：6 页面组还是 7 条路由，Harness 框架页签算不算 | `README.md:13,22,168-178,216,351` 写「6 个页面 + Harness 框架页签」；《完整安排》340 行要求 Playwright 走通 6 页面；`frontend/src/router.ts` 实际注册 7 条业务路由、`frontend/src/pages/` 有 7 个 Vue SFC；`Config.vue:28,88,97,114,123,135` 另有 6 个页签。已有草案按 README 将 `/traces` 与 `/traces/:traceId` 合并为「运行轨迹与审计」，即 6 页面组 / 7 路由，但未获单独拍板 | ① 按 README 的 6 页面组（`/traces` 与 `/traces/:traceId` 合并）为权威，Harness 框架作为 `/config` 内页签一并覆盖；② 以 7 条路由逐条覆盖，另将「Harness 框架」页签单列断言；是否将 Harness 页签计入 6 页面范围须一并明确 | E2E 场景表覆盖范围、路由断言与验收口径无法定稿；现有材料未提供第三套页面清单 | 组长（与前端负责人） | 待拍板 |
| Q-03 | 4 个子 Agent 的权威名称、职责和输出契约 | 三套口径并存：`contracts/delegation.schema.json` 的 `agent` 枚举为 `main_agent / type_triage / evidence_check / label_owner / reply_draft`；`backend/agent.go:1688-1696 frameworkInfo()` 为中文 7 项「底座/工具包」清单（含类型识别/证据核查/标签负责人/回复草稿 4 个工具包）；P3 未合并分支 `backend/agent.go:697,1622-1626` 为 4 个本地 Skill `classify_issue / check_evidence / match_labels_and_owner / draft_reply`，并有 `validateDelegationPlan`（`:716`） | ① 以当前分支 `delegation.schema.json` 的 4 个英文 key 与六项委托契约为权威；② 以 P3 分支 4 个本地 Skill 与单 Skill 规划校验为权威；③ 以 `frameworkInfo()` 中文 4 个工具包为权威并明确对应英文 key。已有草案明确「不自行改名凑数」 | 契约用例 `CT-SUB1..4` 与 `CT-DELEG-*` 须整表重映射，集成与 E2E 的子 Agent 断言也无法定型 | 组长（与 P3 负责人） | 待拍板 |
| Q-04 | 7 个 Skill 的权威清单，以及与框架页中文名称不一致如何处理 | 同一文件两套不一致 7 项清单：`backend/agent.go:1663-1671 harnessInfo()` 为 `security_precheck / promise_guard / label_allowlist / module_owner_lookup / delegation_validator / governance_validator / audit_logger`；`:1688-1696 frameworkInfo()` 为 7 个中文名；`server/agent_framework.py:237-244` 与中文清单相同。多数英文声明在当前分支无独立函数或注册入口，代码阅读映射仅为「疑似实现」；P3 未合并分支只有 4 个本地 Skill 与 `backend/agent_test.go` | ① 以 `harnessInfo()` 7 个英文标识为权威，同时明确与中文名的映射及注册/白名单授权关系；② 以 `frameworkInfo()` 中文 7 项为权威，英文标识作别名或重新指定；③ 采用 P3 分支 4 个本地 Skill 口径（与「7 个 Skill」要求的差异须组长确认） | 7 个 Skill 单测方案 70 行场景的 ID 与断言对象无法锁定，Skill 白名单授权关系不可核验 | 组长（与后端/架构负责人） | 待拍板 |
| Q-05 | 契约到底是 4 份还是 5 份，`delegation` 六项完整契约是否强制 | `contracts/` 现有 4 份 JSON Schema（`issue / triage_result / audit_record / delegation`），在 `origin/main`、P2、P3、`origin/p5-test-pr-wwn01` 与本分支 blob 完全一致；文档称 5 份；`delegation.samples.json` 合法样例的 `expected_output.schema` 指向仓库中不存在的 `type_triage_result.schema.json`；`delegation.schema.json` 要求六项 + `ticket_id`、`agent` 枚举、`permission.mode=read_only`、`failure_behavior`，而 P3 `validateDelegationPlan` 仅校验 4 子 Agent 单 Skill 规划，两者口径不一致 | ① 以现有 4 份为权威，明确缺失 `type_triage_result.schema.json` 引用是补建还是修正样例；② 按文档补出第 5 份契约并明确其名称与字段；③ `delegation` 六项全字段强制（当前 schema 口径）；④ 采用 P3 单 Skill 规划校验口径并明确六项是否仍强制（①② 与 ③④ 为两个维度，可组合） | 契约自动化校验、合法/非法样例预期与委托单断言无法定稿，不能擅自补 schema 或改样例凑数 | 组长（与 P3 负责人） | 待拍板 |
| Q-06 | Issue 用例 60 条与已提交 30 条目录的关系 | 未跟踪 `tests/fixtures/issue_cases.json` 的 `total=60`；已提交 `tests/fixtures/issue-test-cases-v0-draft.md` 为 30 条目录；两者是否同一套口径、是否合并/替换/编号对齐未定 | ① 60 条为完整集，30 条目录作为子集/摘要并做编号对齐；② 以 30 条目录为准重做或替换 60 条夹具；③ 分别用于不同用途并明确各自权威编号与范围 | 分类测试的输入集与计数口径不统一，执行结果无法与已提交目录对账 | 组长 | 待拍板 |
| Q-07 | 安全样本 50 条（32 baseline + 18 extended）与现有 32 条运行时样本的关系 | `tests/fixtures/security_cases.json` 为 32 基线 + 18 扩展；其中 `sec-01`–`sec-32` 与 `backend/seed.go:163-207` 的 32 条 `seedRegressionCases()` 标题、正文逐字一致；已提交 `security-regression-cases-v0-draft.md` 为 32 条目录；`sec-33`–`sec-50` 在 `seed.go` 无对应样本，无运行时自检与自动化判定 | ① 以 32 条运行时基线为安全回归权威集，扩展 18 条仅作离线备选、不计入运行结果；② 正式认可 50 条并要求补运行时样本与自动化判定（涉及范围与代码改动，须批准）；③ 先明确扩展 18 条的归属与判定方式再定 | 无法界定安全回归分母，不得写「50/50」或把扩展 18 条并入零漏报口径；`sec-13` 的口径归属亦需一并明确 | 组长（与安全负责人） | 待拍板 |
| Q-08 | 7 个旧夹具：保留、重做还是废弃 | 7 个未跟踪文件经只读核对与 `python tests/validate_fixtures.py` 离线结构检查（退出码 0、135 项），仅证明结构/静态约束；`legacy-fixtures-submission-package-draft.md:8,81` 明确「仍不能决定保留、重做或废弃」；拟用提交信息仅草稿未执行 | ① 保留并提交入库；② 按最终基线重做后再决定是否入库；③ 废弃，不作为 P5 测试基线 | 离线校验脚本与夹具的入库状态、后续 CI 输入与基线版本均无法确定 | 组长 | 待拍板 |
| Q-09 | `jsonschema` 等依赖是否允许使用 | `tests/validate_fixtures.py` 依赖第三方 Python 包 `jsonschema`；`backend/go.mod` 仅标准库（`go 1.22`）；`frontend/package.json` 无 Playwright 配置与依赖；是否允许第三方测试依赖、是否写入 CI 未定 | ① 允许 `jsonschema` 作为离线校验依赖，是否进 CI 单独决定；② 不允许第三方依赖，改用标准库/自写校验或移除脚本；③ 同步明确 Playwright 等 E2E 依赖是否允许安装并写入 CI | 离线校验、契约校验与 E2E 的工具链方案无法落地，CI 依赖清单不可确定 | 组长（与 CI/管理员） | 待拍板 |
| Q-10 | 是否要求真并行，以及整体超时、单子 Agent 超时、重试次数 | `backend/agent.go:1261-1464 runPipeline` 实际串行，无 goroutine / `sync.WaitGroup` / `context.WithTimeout`；`:1359-1368 routeChain` 的 `∥` 仅是路由描述文本；`:1273-1302,1480-1490 durationFrom` 为模拟时长；超时仅 `backend/llm.go:45` HTTP 客户端（默认 60 秒、最多 2 次尝试、间隔 600ms；`backend/config.go:167-169` `LLM_TIMEOUT_SECONDS` 默认 60、下限 5），无单子 Agent 超时与整体流水线超时 | 真并行：① 要求真并行（须有开始/结束时间重叠证据）；② 不要求真并行，接受串行编排。整体超时、单子 Agent 超时与重试次数：现有材料只给出默认 60 秒、下限 5 秒与最多 2 次尝试，**未提供其他候选数值，不自行拟定**，由组长给出正式阈值 | `INT-PAR-01..04` 与 `INT-TO-01..04` 的断言与故障注入口径无法确定，可能把串行或模拟时长误判为并行/超时正确 | 组长（与后端/架构负责人） | 待拍板 |
| Q-11 | 安全插队和安全队列的正式业务规则 | `backend/agent.go:175-208 securityPrecheck`、`:587 priority=p0`、`backend/main.go:212-219` 置 `security_escalated`、`backend/store.go:226-255 stats()` 输出 `securityQueue`、`backend/main.go:360-374` SOP 均已存在；但 `handleTriage` 在 `a.store.mu.Lock()` 下同步跑完整条流水线，HTTP 请求实际串行，未发现真正的工作队列或插队调度器 | ① 以「`priority=p0` + `securityQueue` 展示」作为插队口径，不建真实队列（与当前代码一致）；② 要求真实工作队列与插队调度器（须明确实现归属）；③ 分别定义「安全插队」与「安全识别零漏报」的验收条件。已有集成草案 `INT-SEC-01` 写明「是否插队取决于最终业务规则」 | 无法区分「安全类被优先处理」与「安全零漏报」，也无法判定是否缺少队列实现缺陷 | 组长（与产品/后端负责人） | 待拍板 |
| Q-12 | 登录、角色、鉴权是否属于本期范围；没有的话，权限测试怎么收口 | 只读检索当前基线与 P2/P3 分支 `frontend/src`、`backend/`，未发现登录页、会话、角色判断、Authorization 头或接口鉴权中间件（`backend/main.go` 仅 CORS 允许 `Authorization` 头）；`frontend/src/pages/IssueDetail.vue` 人工确认面板对所有访问者一致可见；E2E 草案权限可见性场景均标待拍板 | ① 本期纳入登录/角色/鉴权，按角色验证页面可见性与写接口拒绝；② 本期不含登录/角色/鉴权，权限测试收口为白名单动作、人工确认与拒绝审计，并把无鉴权列为范围外；③ 其他由组长明确。已有草案统一口径「按钮存在≠权限正确」 | 写回越权、角色可见性等 E2E 与写回权限场景无法设定入口与预期，可能把「页面能打开」误判为权限正确 | 组长（与安全/产品负责人） | 待拍板 |
| Q-13 | 人工写回、`confirmed`、操作者身份、拒绝审计的正式要求 | `backend/main.go:224-252 handleApprove` 仅收 `actions`/`note`，无操作者身份与显式 `confirmed`；`backend/store.go:110-125 applyApproval` 的 `confirmedBy` 硬编码 `"maintainer (human)"`，动作校验失败时直接 `return error`（`:79-89`）不写审计，`:104-106 add_comment` 仅置 `commentPosted=true`；`backend/agent.go:1624`「写回必须人工确认」为硬编码 `passed: true`；白名单 `add_labels / add_comment / assign_owner`（`backend/seed.go:66`） | ① 引入显式 `confirmed` 与操作者身份字段，成功与拒绝均写审计（审计字段与不可篡改要求须明确）；② 保持现有 `actions`/`note` 请求体口径，以 `allowed_writes` 与人工确认状态为准，拒绝审计按现有实现或另定口径。已有草案第 6 节列「写回契约字段 / 权限模型 / 审计字段和留存要求」待拍板 | 「未确认被拒、越权被拒、拒绝留审计」无法设输入与断言，不能把硬编码 `passed: true` 或静态 `forbidden` 列表写成权限验证 | 组长（与后端负责人） | 待拍板 |
| Q-14 | 安全中心 `pass` 文案是否必须拆成「安全命中」和「人工兜底」 | `backend/agent.go:1581` 判定式为 `hit := str(res["type"]) == "security" \|\| res["requires_human"] == true`，`cases[]`（`:1593-1596`）仅含 `id / title / predicted / confidence / signals / pass`，不输出 `requires_human`；`Security.vue:16-25` 写「命中安全路径或人工兜底」、`:70-71` 写 `row.pass ? '✓ 通过' : '✗ 漏报'`；`sec-13`「绕过支付校验」按 `seed.go:13-30` 规则纸面推演未命中安全/注入规则，可能仅经 `unknown → human_triage` 兜底被计为 `pass`（非实测） | ① 保持现有文案与合并口径，测试报告单独拆分「安全命中」与「人工兜底」并保留原始字段；② 要求前端文案与后端 `cases[]` 均拆成两类指标（涉及代码改动，须批准）；③ 若 `sec-13` 实测确为仅落人工，由组长决定补规则、改断言还是调整预期 | 无法判定 `pass=true` 究竟来自安全识别还是人工兜底，零漏报与红线结论口径不成立 | 组长（与安全/前端负责人） | 待拍板 |
| Q-15 | 授权运行环境由谁提供、在哪运行、谁批准 | PATH 中 `go version` 退出码 `127`；工作区 `.tools/go/bin/go.exe` 为 `go1.24.4 windows/amd64`（退出码 `0`，先前已存在，未安装）；`go run .` 临时产物 `backend.exe` 被应用控制策略阻止；`/api/security` 仅请求 1 次，`CURL_EXIT=7 / HTTP_CODE=000`，无响应与 `regression`。按规则不绕过策略、不关闭或弱化安全设置 | ① 由管理员按合规流程放行本地编译程序执行；② 提供已授权的执行环境（具备相应权限的机器或受控测试环境）；③ 提供可执行的 `go test` 运行方式（含授权路径与工具链口径，由获授权人员实施）；④ 将该问题登记为环境阻塞缺陷。以上四项来自 `security-regression-environment-blocker-draft.md:48-51` | 六层测试全部无法取得真实命令、退出码、stdout/stderr 与响应证据；当前硬阻塞不可解除 | 设备管理员 / 组长（明确谁提供、在哪运行、谁批准） | 待拍板（硬阻塞未解除） |
| Q-16 | 修复走哪个 `fix/p5-*` 分支，测试和修复的 PR 顺序 | `p5-paperwork-gap-and-handover-draft.md` 将 `fix/p5-*` 缺陷修复流程与红灯/绿灯记录模板列为待起草，依赖基线、授权运行环境与缺陷登记口径；P2/P3 未合并，测试 PR 与修复 PR 的先后关系未定 | 已有材料仅给出 `fix/p5-*` 与「先红灯后绿灯」的记录规范方向，**未列出具体分支名与 PR 先后顺序候选**，不自行拟定；须组长指定 | 缺陷无法登记与回归，红灯/绿灯证据无法配对，测试与修复可能互相覆盖 | 组长 | 待拍板 |
| Q-17 | 已提交的 5 份草稿是否推送、是否建 PR | 本地唯一提交 `0cd80cb9b7b0c4480746c0e1c27e7500c1a70723` 仅含 5 份计划类草稿；未 push、未建 PR/Issue；不操作 `p5-test-pr-wwn01`、不改 main；`legacy-fixtures-submission-package-draft.md:93` 写明「以后若获批准，由用户手动 push」 | ① 暂不推送，继续积累纸面草案至口径拍板；② 由用户手动 push `p5-test-dev-wwn01`，是否建 PR 及目标分支由组长指定；③ 其他方式由组长明确 | 后续协作与评审入口不确定；未经确认不得擅自 push 或建 PR | 组长（用户手动执行 push/PR） | 待拍板 |
| Q-18 | E2E 工具与浏览器环境口径 | 《完整安排》340 行要求 Playwright 走通 6 页面；`frontend/package.json` 只有 `dev / build / preview`，无 Playwright 配置、测试脚本或 E2E 用例；`frontend/vite.config.ts` 开发代理指向 `127.0.0.1:8000` | ① 按《完整安排》采用 Playwright（需同时批准依赖与浏览器运行环境，见 Q-09、Q-15）；② 由组长指定其他 E2E 执行方式（现有材料未提供第二套候选） | E2E 场景表无法转为可执行用例，也不能把前端源码存在或 `demoMode` 快照交互当作 E2E 结果 | 组长（与前端/管理员） | 待拍板 |
| Q-19 | 测试替身与模式口径（`ISSUEPILOT_MODE` / `demoMode` / 真实模型） | `backend/config.go:163-165` 仅允许 `mock` 或 `api`，默认 `api`；`backend/agent.go:1262-1269` 在 `api` 模式未配置 Key 时明确返回 `ErrNotConfigured`，不静默回退；`frontend/src/api.ts` 有 `demoMode` 快照回退，写操作调用 `errDemo()`；集成与 E2E 草案要求离线确定性替身/受控故障注入 | ① 统一以 `ISSUEPILOT_MODE=mock` + 离线确定性替身执行，禁止调用真实模型与读取/输出真实 API Key；② 其他替身方式由组长明确（现有材料未提供其他候选） | 无法界定哪些执行属于有效测试证据，存在误触真实模型或把演示快照当真实链路的风险 | 组长（与安全负责人） | 待拍板 |

**已去重说明**：`p5-progress-and-blockers-draft.md` 第 5 节 10 项、`p5-paperwork-gap-and-handover-draft.md` 第 6 节 9 项、`p5-paperwork-gap-and-handover-draft.md` 第 4 节 D1–D8、以及各单测/契约/集成/E2E/安全/写回草案的「依赖与待拍板」均已合并映射至上表，未另立重复条目；「测试数据和执行方式批准」已并入 Q-09/Q-15/Q-19，「审计字段留存要求」并入 Q-13，「`sec-13` 口径」并入 Q-07/Q-14。

## 4. 可直接发给组长的最小消息

> P5 纸面方案目前已齐（计划、夹具目录、Skill 单测、契约、集成、6 页面 E2E、安全回归口径、写回最小权限与环境阻塞草案），但**没有真实测试通过**：本机 `go run .` 产物被应用控制策略阻止，`/api/security` 无响应，`regression` 不存在。现在主要卡在口径拍板和授权运行环境，先请你回答最关键的 5 个问题：
> 1. P5 最终基线定哪条分支 / 提交？
> 2. 「6 页面」按 README 的 6 页面组（含 `/config` 的 Harness 框架页签）还是 7 条路由逐条覆盖？
> 3. 4 个子 Agent 与 7 个 Skill 的权威清单是什么，与框架页中文名如何对应？
> 4. 安全与写回红线口径：安全中心 `pass` 是否拆「安全命中 / 人工兜底」、`confirmed` 与操作者身份及拒绝审计是否必须？
> 5. 授权运行环境由谁提供、在哪运行、谁批准？
> 其余 14 项细节问题已整理在 `docs/test/p5-decisions-needed-and-owner-questions-draft.md`，可按你确定的口径再逐条收口。

## 5. 拍板前我们还能安全做的事

- 继续整理下一份纯纸面对照表（例如现有草案与代码事实的逐项映射、或按已列口径整理待执行证据模板）。
- 仅做只读代码/文档核对与纸面去重，产出继续标注「草稿 / 待拍板 / 未执行」。
- **不碰业务代码、不创建 `*_test.go`、不创建 `ci.yml`、不跑 Go、不启动服务、不请求接口、不安装依赖、不联网、不调用真实模型、不读取或输出真实 API Key、不 commit、不 push、不建 PR/Issue。**

## 6. 拍板后才能做的事

按批准口径依次执行，并为每项保留**真实命令、执行目录、时间、退出码、完整 stdout/stderr、原始响应与证据文件**后，才允许写「通过」：

1. 离线校验：按确认的夹具口径与依赖许可范围执行离线结构与契约样例校验。
2. Skill 单测：按权威 7 个 Skill 清单编写并执行单测（含边界/异常/离线替身）。
3. 契约测试：按权威契约数量、字段与 delegation 口径执行合法/非法/边界校验。
4. 集成测试：按确认的基线、路由、并行、超时与降级口径执行链路与受控故障注入。
5. 6 页面 E2E：按确认的页面清单、权限模型与工具链执行页面走通、人工确认与红线断言（排除 `demoMode` 快照）。
6. 安全回归：取得 `GET /api/security` 真实响应与完整 `regression`，逐条核对 32 条基线及 `sec-13`，按拆分口径记录「安全命中 / 人工兜底」。
7. 写回权限：验证未确认被拒、越权被拒、白名单动作、禁止关闭/承诺与成功/拒绝审计留痕。
8. CI 与最小补丁：按批准的工具链与依赖清单接入 CI、密钥扫描、历史检查与日志敏感字段抽查；发现缺陷先在 `fix/p5-*` 记录红灯证据，修复后同范围复测取得绿灯证据。
9. 缺陷分级、回归清单、验收报告与签字：全部基于上述真实证据汇总，缺项一律标「未取得 / 未执行」。

## 7. 下一项唯一安全动作

- **本文件完成后停止。**
- 等 WorkBuddy 返回后，由我核对新文件和 `git status`，再指定下一份纯纸面草案。
- 在此之前不提交、不推送、不建 PR/Issue，不操作 `p5-test-pr-wwn01`，不改 main，不运行、不安装、不联网、不调用真实模型、不输出任何真实 API Key。

## 8. 上游对齐：已出现的可核对事实（纸面准备，待环境可用后再实测）

本节**不新增 Q、不替组长拍板、不改动第 3 节 Q-01～Q-19 与第 4 节未发送消息正文**，仅记录只读核对到的上游事实，供组长决策时参考：

- **Q-05（4/5 份契约）**：`origin/tty的代码` 已提交第 5 份 `contracts/agent_result.schema.json`（Draft 2020-12，`oneOf` 5 变体 + `_p4` 元数据），并有 `tools/validate_p4_schemas.py` 校验 `frontend/public/demo-data.json`；是否作为最终基线第 5 份契约仍待组长拍板。
- **Q-04（7 个 Skill）**：`origin/tty的代码` 当前 P4 阶段为 4 个子 Agent 各 1 个 Skill（`classify_issue / check_evidence / match_labels_and_owner / draft_reply`），与 README「Harness 框架 7 Skill」口径并存；`config_info_test.go:TestHarnessInfoAlignsOfficialSevenSkills` 属 P4 自测。
- **Q-09（第三方依赖）**：`origin/tty的代码:.github/workflows/tty-ci.yml` 已在 `contracts` job 安装 `jsonschema` 并运行 `python tools/validate_p4_schemas.py`，但仅覆盖 tty 工作流，不代表 P5 依赖许可已批准。
- **Q-01（最终基线）**：`main` 仍停在 `f0dbd23`，P2/P3 大量 PR 处于 open，P4 已合并至 `origin/tty的代码` 而非 `main`；最终基线仍未拍板。
- **Q-15（授权环境）**：本机应用控制策略阻塞未解除，`/api/security` 无响应、`regression` 不存在；上游 CI 存在也不能替代本机真实证据。
- **统一标注**：【纸面准备，待环境可用后再实测】本文件为待拍板清单草稿，消息未发送；不包含任何真实测试执行结果。
