# 契约与离线夹具测试

## 1. JSON Schema 契约（`contracts/`）

| 文件 | 用途 |
|---|---|
| `issue.schema.json` | Issue 输入结构 |
| `delegation.schema.json` | Yuyi 委托单结构与六项委托字段 |
| `triage_result.schema.json` | 分诊结果结构 |
| `audit_record.schema.json` | 审计记录结构 |
| `agent_result.schema.json` | P4 四类子 Agent 输出契约（含 skipped 占位） |

## 2. P4 AgentResult 样例校验

命令：

```bash
python3 tools/validate_p4_schemas.py
```

实际结果（2026-12-31）：

```text
P4 schema validation passed: evidence_check=11, label_owner=11, reply_draft=11, skipped=3, type_triage=12
```

合计 **48/48** 个样例通过。

## 3. P5 离线夹具（`tests/fixtures/`）

| 文件 | 数量 | 说明 |
|---|---|---|
| `contract_samples/triage_result.samples.json` | 6 | 分诊结果合法/非法样例 |
| `contract_samples/delegation.samples.json` | 5 | 委托契约样例 |
| `contract_samples/issue.samples.json` | 4 | Issue 输入样例 |
| `contract_samples/audit_record.samples.json` | 3 | 审计记录样例 |
| `issue_cases.json` | 60 条 | Issue 测试集（字段完整、ID 唯一） |
| `security_cases.json` | 50 条 | 32 条 baseline + 18 条 extended |

命令与结果：

```bash
python3 tests/validate_fixtures.py
# P5 夹具校验：136 项检查 | 契约 5 份 | 契约样例 18 条 | Issue 用例 60 条 | 安全对抗样例 50 条
# PASS：全部通过
```

说明：`contract_samples` 18 个样例全部可解析并与对应 Schema 一致；校验脚本已按当前 5 份契约修正断言（原脚本曾只期待 4 份，缺少 `agent_result.schema.json`）。

## 4. 相关责任人与代码

- 王文娜（P5）：离线夹具、用例集、校验脚本、缺陷记录与发布清单；
- 童天瑜（P4）：`backend/p4_agents.go`、`backend/p4_contracts.go`、4 份 `p4_*_data.go`、`contracts/agent_result.schema.json`、`tools/validate_p4_schemas.py`；
- 朱胤陈（P1/组长）：CI 契约校验接入与最终集成。
