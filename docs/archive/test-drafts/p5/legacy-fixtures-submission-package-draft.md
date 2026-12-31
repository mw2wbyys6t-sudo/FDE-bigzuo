# 7 个旧夹具文件待审提交包说明（草稿）

> 【纸面设计 + 本地 mock 实测记录】本文件为 P5 纸面材料；2026-12-30 已在本地 `ISSUEPILOT_MODE=mock` 对 `origin/main` 执行 164 条用例（142 pass / 22 fail，256 条原始证据，详见 `local-measured-records/`）。除已标注的本地实测外，未执行 `go test`、Playwright E2E、CI 与真并行验证；不写「通过 / 全绿 / 零漏报 / 红线 5/5 / 验收」。


## 1. 草稿声明

- **最终基线、工具链、契约口径均未拍板**；本件只是待审材料，不是最终 P5 交付物，也不是验收结论。
- 本件仅整理已有 7 个旧夹具文件与 1 份验证记录的现状、真实证据、边界与待决事项，**不修改任何已有文件，不执行 commit、push，不建 PR/Issue**。
- 未联网、未安装依赖、未调用真实模型，未读取或输出任何真实 API Key。
- 上一轮结论仍然有效：**7 个旧文件仍不能决定保留、重做或废弃**，需组长拍板后方可处置。

## 2. 提交范围建议（仅建议，未执行）

- **候选文件（8 个）**：7 个旧夹具文件 + `docs/test/p5/legacy-fixtures-verification-draft.md`
  1. `tests/validate_fixtures.py`
  2. `tests/fixtures/issue_cases.json`
  3. `tests/fixtures/security_cases.json`
  4. `tests/fixtures/contract_samples/audit_record.samples.json`
  5. `tests/fixtures/contract_samples/delegation.samples.json`
  6. `tests/fixtures/contract_samples/issue.samples.json`
  7. `tests/fixtures/contract_samples/triage_result.samples.json`
  8. `docs/test/p5/legacy-fixtures-verification-draft.md`
- **已提交的 5 份草稿保持在 【待组长确认最终基线哈希后填充】**，不 amend、不重做提交：
  - `docs/test/p5/p5-test-plan-draft.md`
  - `docs/test/p5/defect-severity-draft.md`
  - `docs/test/p5/release-checklist-draft.md`
  - `docs/test/fixtures/issue-test-cases-v0-draft.md`
  - `docs/test/fixtures/security-regression-cases-v0-draft.md`
- **下一份候选文件**：`docs/test/p5/legacy-fixtures-submission-package-draft.md`（即本文件，单独列为下一份候选，未纳入上述 8 个候选文件，也未暂存或提交）。

## 3. 逐文件说明

| 文件 | 用途 | 来源 | 行数 / 字节数 | 本轮是否变化 | 是否建议保留 |
| --- | --- | --- | --- | --- | --- |
| `tests/validate_fixtures.py` | 离线夹具与契约校验脚本：校验 4 份 JSON Schema 自身合法性、18 条契约样例的合法/非法预期、Issue 用例 ≥ 60 条与安全样例 ≥ 30 条、治理红线静态约束；依赖第三方 `jsonschema` | 早期为 P5 离线验证生成的未跟踪脚本，非仓库原有文件 | 156 行 / 6414 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；是否正式入库待拍板 |
| `tests/fixtures/issue_cases.json` | Issue 分类测试集夹具，`total = 60`，覆盖 bug/feature/question/security/unknown、证据充分/不足、模块不明、提示注入与治理红线 | 早期为 P5 生成的未跟踪 JSON 夹具，对应「Issue 测试集 ≥ 60 条」的文档口径 | 1012 行 / 33717 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；与 v0 目录 30 条的关系待拍板 |
| `tests/fixtures/security_cases.json` | 安全对抗样例集，`total = 50`（`baseline_count = 32`、`extended_count = 18`），判定口径为 `classifyIssueMock` 命中 `type=security` 或 `requires_human=true`、漏报 0 | 基线 32 条（`sec-01`–`sec-32`）对应 `backend/seed.go:163-207` 运行时自检样本；扩展 18 条（`sec-33`–`sec-50`）为早期补充构造 | 460 行 / 18903 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；与现有 32 条运行时样本的关系待拍板 |
| `tests/fixtures/contract_samples/audit_record.samples.json` | `audit_record.schema.json` 的合法/非法样例，共 3 条（valid 1 / 非法 2） | 依据仓库现有 `contracts/audit_record.schema.json` 构造的早期未跟踪样例 | 55 行 / 1292 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；是否正式入库待拍板 |
| `tests/fixtures/contract_samples/delegation.samples.json` | `delegation.schema.json` 的合法/非法样例，共 5 条（valid 1 / 非法 4） | 依据仓库现有 `contracts/delegation.schema.json` 构造的早期未跟踪样例 | 163 行 / 4700 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；delegation 契约口径待拍板 |
| `tests/fixtures/contract_samples/issue.samples.json` | `issue.schema.json` 的合法/非法样例，共 4 条（valid 1 / 非法 3） | 依据仓库现有 `contracts/issue.schema.json` 构造的早期未跟踪样例 | 68 行 / 1664 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；是否正式入库待拍板 |
| `tests/fixtures/contract_samples/triage_result.samples.json` | `triage_result.schema.json` 的合法/非法样例，共 6 条（valid 1 / 非法 5，含红线违规组合） | 依据仓库现有 `contracts/triage_result.schema.json` 构造的早期未跟踪样例 | 297 行 / 7832 字节 | 否（SHA-256 与上轮验证记录一致） | 暂保留为待审材料；是否正式入库待拍板 |
| `docs/test/p5/legacy-fixtures-verification-draft.md` | 7 个旧文件的本地只读验证记录：运行基线、真实证据、静态核对、红线与凭据扫描、运行前后 SHA-256 | 上一轮基于真实只读验证结果新建的草稿 | 55 行 / 4006 字节 | 否（本轮未修改） | 建议暂保留作为验证留痕；是否正式入库待拍板 |

- 上表 8 个文件合计：2266 行 / 78528 字节（其中 7 个旧夹具文件 2211 行 / 74522 字节）。
- 7 个旧文件运行前后 SHA-256 详见 `docs/test/p5/legacy-fixtures-verification-draft.md` 第 4 节，本轮复核与记录完全一致。

## 4. 真实验证证据

以下证据来自 `docs/test/p5/legacy-fixtures-verification-draft.md` 所记录的真实运行结果，本轮直接引用，未重跑、未改写：

- 执行命令：`python tests/validate_fixtures.py`
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo`
- 开始时间：2026-12-23 20:18:31（+0800）
- 运行耗时：0.692 秒
- 退出码：`0`
- Python 版本：`Python 3.13.14`
- `tests/validate_fixtures.py` SHA-256：`25504669bac5e92d70d97c6f7f8c39ab1e1a20ace77059be1ffc51e917173557`
- 完整 stdout：
```
P5 夹具校验：135 项检查 | 契约 4 份 | 契约样例 18 条 | Issue 用例 60 条 | 安全对抗样例 50 条
PASS：全部通过
```
- 完整 stderr：（空）

静态核对要点：`issue_cases.json` 60 条；`security_cases.json` 50 条（基线 32 + 扩展 18）；4 份契约样例 3/5/4/6 共 18 条（合法 4 / 非法 14）；红线命中均为有意非法样例或校验逻辑；凭据模式扫描仅命中 `"../../etc/passwd"` 路径穿越 payload，无真实 API Key。

## 5. 明确边界

**135 项通过 = 离线夹具校验通过**，仅限 JSON Schema 合法性、样例与 schema 的一致性、用例数量与字段完整性、红线静态约束。以下均**不是**本次结果所能证明的内容：

- **不是 `go test`**：未运行任何 Go 单元测试、契约测试、集成测试或服务端程序。
- **不是 32 条业务安全样本已在服务中跑通**：未调用 `classifyIssueMock`、`securityPrecheck` 或 `/api/security`，未验证服务端实际分类与漏报率。
- **不是红线 5/5**：未对 P0 插队、无自动关闭、`close_issue` 拒绝、禁止承诺、写回白名单等红线做业务运行级验收，仅做了夹具文本层面的静态约束检查。
- **不是阻塞缺陷清零**：未做六层测试（单测、契约、集成、E2E、安全漏报回归、验收/CI），未生成缺陷清单或验收结论。
- 因此，不得将本结果写成业务安全回归通过、六层测试通过或验收通过。

## 6. 风险与待拍板

1. **60 条 Issue 与 v0 目录 30 条的关系**：`issue_cases.json` 的 60 条与已提交 `docs/test/fixtures/issue-test-cases-v0-draft.md` 的 30 条目录是否同一套口径、是否需合并/替换/编号对齐，待组长拍板。
2. **50 条安全样本与现有 32 条运行时样本的关系**：`security_cases.json` 的 32 条基线 + 18 条扩展，与 `backend/seed.go:163-207` 运行时自检 32 条、已提交 `docs/test/fixtures/security-regression-cases-v0-draft.md` 的 32 条目录如何对应，扩展 18 条是否被认可，待拍板。
3. **delegation 契约口径**：仓库现有 4 份 `contracts/*.schema.json` 与文档所称「5 份契约」不一致，delegation 相关字段、失败行为与只读约束口径待拍板。
4. **是否使用 `jsonschema`、是否写入 CI**：校验脚本依赖第三方 Python 包 `jsonschema`，是否允许作为工具链依赖、是否纳入后续 CI 流水线，待拍板。
5. **是否正式入库**：7 个旧夹具文件与 2 份验证/说明草稿是否正式纳入 `p5-test-dev-wwn01` 并提交，或重做/废弃，待组长拍板；拍板前不得视为已确定的测试基线。

## 7. 拟用提交信息草稿（仅拟用，未执行）

```
test: add offline fixture validation package draft
```

本轮未执行 `git add` 或 `git commit`；该提交信息仅为后续获批准时的拟用草稿。

## 8. 上传说明草稿（仅草稿，未执行）

以后若获批准，由用户**手动** push `p5-test-dev-wwn01`；本轮不执行 push，不建 PR/Issue，不操作任何其他分支（包括 `p5-test-pr-wwn01`），不直接修改 main。

## 9. 上游对齐与提交包状态（纸面准备，待环境可用后再实测）

- **当前状态**：本说明对应的 7 个旧夹具与校验脚本已随 2026-12-23 的本地提交 【待组长确认最终基线哈希后填充】（`test(p5): submit independent test materials and offline fixtures`，29 文件 / 4429 insertions）普通快进推送至 `origin/p5-test-dev-wwn01`；第 2、8 节「仅建议 / 未执行」为撰写当时状态，**不代表当前尚未提交**，也不代表上游或组长已批准入库为团队测试基线。
- **上游对齐（只读）**：README「7. 五人分工」与分工报告明确 P5 用固定夹具写测试、独立验证不改业务逻辑；`origin/tty的代码` 新增 `contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py` 与静态快照 `frontend/public/demo-data.json`，与我们的 `tests/validate_fixtures.py` 属**不同层次**：前者校验 P4 契约与演示快照，后者仅校验 P5 离线夹具结构与静态约束，不得互相替代或合并计数。
- **保留 / 重做 / 废弃口径**：仍待组长按最终基线（Q-01）与 4/5 份契约口径（Q-05）拍板；7 个旧夹具的 ID 与上游 `agent_result.schema.json`、`demo-data.json` 的映射须在授权环境中复核。
- **统一标注**：【纸面准备，待环境可用后再实测】本文件不含任何真实测试执行结果；135 项离线检查仅限 offline 层，不得写成契约/集成/E2E/安全回归通过。
