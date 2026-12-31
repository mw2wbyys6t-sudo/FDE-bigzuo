# 现存客观差异与文档备注（只写文档，不改夹具与脚本）

> **定位**：登记仓库内测试材料之间、以及材料与实际文件之间的 6 项客观差异，供组长 / P2 / P3 / P4 确认口径。**本次不修改任何 JSON 夹具、不修改 `tests/validate_fixtures.py` 源码、不补 schema、不删改用例**，仅作文档备注。
>
> 盘点基线：本工作分支 `p5-docs-refactor-local`（基于远端 `p5-test-dev-wwn01`）；最终基线提交哈希：【待组长确认最终基线哈希后填充】。

## 1. Issue 用例：`issue_cases.json` 60 条 vs 文档写 30 条

| 对象 | 事实 |
| --- | --- |
| `tests/fixtures/issue_cases.json` | 顶层 `total: 60`，`cases` 数组实际 **60 条**（含安全、注入、功能、证据不足、边界等类别） |
| `docs/test/fixtures/issue-test-cases-v0-draft.md` | 标题即「Issue 测试集 v0 目录草稿（**30 条**）」，正文声明「不生成完整 body，不凑 60 条」 |
| 离线校验 | `validate_fixtures.py` 要求 Issue 测试集 ≥ 60 条，当前 60 条通过 |
| 客观差异 | 同一仓库并存「60 条夹具」与「30 条目录」，编号与范围未对齐（30 条目录只到 TC-0xx 一部分；60 条夹具含 `ISS-900xx` 等编号） |
| 备注 | 需组长确认两者关系（完整集 vs 子集/摘要、是否重编号）；在确认前分类测试计数分别标注，不互相冲抵、不写「分类测试通过」 |

## 2. 安全样本：`security_cases.json` 50 条 vs 运行回归实际生效 32 条

| 对象 | 事实 |
| --- | --- |
| `tests/fixtures/security_cases.json` | 顶层 `total: 50`；`baseline_count: 32`、`extended_count: 18`；`cases` 中 `group=baseline` 32 条（`sec-01`–`sec-32`）、`group=extended` 18 条（`sec-33`–`sec-50`） |
| 运行时样本 | `backend/seed.go` `seedRegressionCases()` 仅 32 条（`sec-01`–`sec-32`），与 `security_cases.json` baseline 逐字一致 |
| `GET /api/security` | `regression.total = 32`（`cases[]` 32 条）；扩展 18 条在运行时**没有对应样本与判定** |
| `docs/test/fixtures/security-regression-cases-v0-draft.md` | 目录为 32 条 |
| 客观差异 | 夹具写 50 条、运行回归实际生效 32 条；相差的 18 条仅存在于夹具与文档表述中 |
| 备注 | 安全回归分母以 32 条运行时基线为准，扩展 18 条单列为「离线备选 / 无运行时实现」；不得写「50/50」或把 18 条并入零漏报统计 |

## 3. 契约：`contracts/` 实际 4 份 vs 文档曾写 5 份

| 对象 | 事实 |
| --- | --- |
| `contracts/` 目录 | 实际 **4 份**：`audit_record.schema.json`、`delegation.schema.json`、`issue.schema.json`、`triage_result.schema.json` |
| 离线校验 | `validate_fixtures.py` 断言 `len(validators) == 4`，即脚本本身按 4 份校验 |
| 文档表述 | 部分材料（README / 早期说明）曾写「5 份契约」；出处指向 P4 分支 `origin/tty的代码` 的 `contracts/agent_result.schema.json`（**第 5 份**，未合入 main / 本分支） |
| 客观差异 | 权威口径 4 份还是 5 份未定；本分支与最新 main 均只有 4 份 |
| 备注 | 在组长拍板前按 4 份记录契约测试分母；不自行补第 5 份 schema、不改 `validate_fixtures.py` 的 `== 4` 断言；`agent_result.schema.json` 属 P4 分支资产，P5 未复测 |

## 4. `delegation.samples.json` 引用不存在的 `type_triage_result.schema.json`

| 对象 | 事实 |
| --- | --- |
| `tests/fixtures/contract_samples/delegation.samples.json` | 5 个样例（`valid`、`missing_failure_behavior`、`missing_context_issue_id`、`permission_not_read_only`、`unknown_agent`）的 `expected_output.schema` 均写 `type_triage_result.schema.json`（共 5 处） |
| 仓库实际 | `contracts/` 与 `tests/fixtures/` 下均不存在 `type_triage_result.schema.json`（最接近的是 `triage_result.schema.json`） |
| 校验脚本行为 | `validate_fixtures.py` 只按 bundle 顶层 `schema=delegation.schema.json` 校验样例，不解析 `expected_output.schema` 字符串引用，因此脚本不会因该缺失报错（离线 135 项通过不覆盖此引用） |
| 客观差异 | 样例引用了不存在的契约文件名，属语义缺口而非脚本报错 |
| 备注 | 是补建 schema 还是修正样例引用，需组长 / P3 确认；本次不修改样例文件，不改名凑数 |

## 5. `CT-AUDIT_RECORD-bad_timestamp` 依赖 `rfc3339_validator` / `isodate`

| 对象 | 事实 |
| --- | --- |
| `contracts/audit_record.schema.json` | `timestamp` 字段仅写 `"format": "date-time"`；JSON Schema 规范中 `format` 默认是注解 |
| `jsonschema` 行为 | 要校验 `date-time`，`FormatChecker` 需要可选依赖 `rfc3339_validator`（或 `isodate`）；本机环境未安装，导致 `bad_timestamp`（期望非法）未被识别为非法 |
| 12-30 实测 | `CT-AUDIT_RECORD-bad_timestamp` 判定为 fail，归类「校验器 / 依赖限制，非业务代码缺陷」（原始输出 `.tools/p5-full-execution/raw/offline_validator_stdout.txt`） |
| 当前分支脚本 | `tests/validate_fixtures.py:25-36` 已自定义 `_check_rfc3339_date_time` 并注册到 `FormatChecker.checkers["date-time"]`，尝试不依赖外部包完成严格 RFC3339（必须含时区）校验；**是否因此消除该用例 fail，需在最终基线复跑确认，当前结论：未验证** |
| 备注 | 不修改 schema、不修改断言来「修好」结果；若需依赖，应在依赖许可（Q-09）中明确 `jsonschema[rfc3339]` 或 `rfc3339_validator` / `isodate` 的安装与入 CI 口径 |

## 6. `tests/validate_fixtures.py` 缺少 requirements 依赖声明

| 对象 | 事实 |
| --- | --- |
| 脚本依赖 | `tests/validate_fixtures.py:18-22` 导入第三方 `jsonschema`（`Draft202012Validator, FormatChecker`）；缺失时仅打印提示 `缺少依赖 jsonschema，请运行: python -m pip install jsonschema` 并退出码 `2` |
| 仓库依赖声明 | 仓库根目录与 `tests/` 下**没有** `requirements.txt` / `pyproject.toml` / `Pipfile`；唯一的 `server/requirements.txt` 属旧 FastAPI 参考服务，与 `tests/` 脚本无关 |
| 客观差异 | 存在第三方 Python 依赖，但无任何依赖清单固定版本；环境依赖靠临时安装或既有环境，不可复现风险高 |
| 备注 | 是否补 `tests/requirements.txt`（如 `jsonschema>=4.x`）及是否纳入 CI 需组长 / 管理员确认（Q-09）；本次不新增依赖文件、不安装依赖 |

## 7. 备注：与 P2 文档存在职责重叠（不修改 P2 文档）

- 最新远端 `main`（盘点时 `cefdc35`）存在 `docs/design/P2-可用性走查与接口自测清单.md`（同目录另有 `P2-设计系统与后端完善.md`）；本工作分支基于 `p5-test-dev-wwn01`，`docs/design/` 尚未合入（本分支不存在该文件）。
- 该 P2 文档的「可用性走查、接口自测清单」与 P5 的 `e2e-six-pages-scenarios-draft.md`、`integration-test-scenarios-draft.md`、`p5-evidence-index-and-execution-ledger-template-draft.md` 在**走查项、接口自测记录、证据归属**上存在职责重叠，可能造成同一检查项两处维护、口径不一致或重复计数。
- **处理口径**：本次**不修改、不移动、不删除**该 P2 文档；后续需与 P2 `yuzhouwudizhizuntianwang` 对齐分工边界（建议：P2 保留设计/可用性走查与前端接口自测记录，P5 保留测试用例、缺陷登记、证据索引与验收口径；具体由组长确认），在最终基线上协调后再决定是否互链引用。

## 8. 差异登记汇总表

| # | 差异 | 客观事实 | 影响 | 待谁确认 | 本次处理 |
| --- | --- | --- | --- | --- | --- |
| 1 | Issue 60 vs 30 | `issue_cases.json` 60 条；v0 目录 30 条 | 分类测试计数与输入集不统一 | 组长（Q-06） | 仅备注 |
| 2 | 安全 50 vs 32 | `security_cases.json` 50 条（32 baseline + 18 extended）；运行时仅 32 条生效 | 安全回归分母与零漏报口径 | 组长 + 安全负责人（Q-07） | 仅备注 |
| 3 | 契约 4 vs 5 | `contracts/` 4 份；第 5 份 `agent_result.schema.json` 仅在 P4 分支 | 契约测试分母与样例引用 | 组长 + P3 / P4（Q-05） | 仅备注，未补 schema |
| 4 | 缺失 schema 引用 | `delegation.samples.json` 引用 `type_triage_result.schema.json`，仓库无此文件 | 委托样例语义不完整 | 组长 + P3（Q-05） | 仅备注，未改样例 |
| 5 | `bad_timestamp` 校验依赖 | `date-time` 校验依赖 `rfc3339_validator` / `isodate`；脚本已尝试自定义校验器待复跑 | 契约样例 1 条 fail 属机制限制非业务缺陷 | 组长 + 管理员（Q-09） | 仅备注，未改 schema |
| 6 | 缺少 requirements | 脚本依赖 `jsonschema`，仓库无依赖声明文件 | 环境不可复现、CI 依赖不明 | 组长 + 管理员（Q-09） | 仅备注，未新增文件 |
| 7 | 与 P2 文档职责重叠 | 最新 main 的 `docs/design/P2-可用性走查与接口自测清单.md` 与 P5 测试材料部分重叠 | 重复维护 / 口径不一致 | P2 + 组长 | 仅备注，未改 P2 文档 |
