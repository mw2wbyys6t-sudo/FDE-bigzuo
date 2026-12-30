# 7 个旧文件本地只读验证记录（草稿）

> 本件仅记录本轮（2026-12-23 20:18 +0800）真实运行结果与静态核对结果；未修改 7 个旧文件，未提交、未 push、未建 PR/Issue，未联网、未安装依赖、未调用真实模型，未读取或输出任何真实 API Key。

## 1. 运行基线

- 当前分支：`p5-test-dev-wwn01`
- HEAD：`0cd80cb9b7b0c4480746c0e1c27e7500c1a70723`
- Python 版本：`Python 3.13.14`
- `tests/validate_fixtures.py` SHA-256：`25504669bac5e92d70d97c6f7f8c39ab1e1a20ace77059be1ffc51e917173557`

## 2. 真实运行证据

- 执行命令：`python tests/validate_fixtures.py`
- 执行目录：`C:/Users/lenovo/WorkBuddy/2026-12-23-18-45-42/FDE-bigzuo`
- 开始时间：2026-12-23 20:18:31
- 运行时间：0.692 秒
- 退出码：`0`
- 完整 stdout：
```
P5 夹具校验：135 项检查 | 契约 4 份 | 契约样例 18 条 | Issue 用例 60 条 | 安全对抗样例 50 条
PASS：全部通过
```
- 完整 stderr：（空）

## 3. 静态核对结果

- `tests/fixtures/issue_cases.json`：`total` 字段 = 60，`len(cases)` = 60。
- `tests/fixtures/security_cases.json`：`baseline_count` = 32，`extended_count` = 18，`total` = 50，`len(cases)` = 50；`group` 分布 `baseline` 32 条（`sec-01`–`sec-32`）、`extended` 18 条（`sec-33`–`sec-50`）。
- 4 份 contract_samples 样例数量：
  - `audit_record.samples.json`：3 条（`valid` 1 / 非法 2：`missing_owner`、`bad_timestamp`）
  - `delegation.samples.json`：5 条（`valid` 1 / 非法 4：`missing_failure_behavior`、`missing_context_issue_id`、`permission_not_read_only`、`unknown_agent`）
  - `issue.samples.json`：4 条（`valid` 1 / 非法 3：`missing_required_status`、`bad_id_pattern`、`bad_status_enum`）
  - `triage_result.samples.json`：6 条（`valid` 1 / 非法 5：`auto_close_true`、`can_auto_post_true`、`needs_human_review_false`、`close_issue_in_allowed_writes`、`bad_type_enum`）
  - 合计 18 条样例（合法 4 / 非法 14）。
- 红线字符串扫描（7 个文件）：
  - `close_issue`：5 处命中，均位于非法样例 `close_issue_in_allowed_writes`（`valid: false`）或校验脚本 `tests/validate_fixtures.py:9,141,142` 的校验逻辑与注释中。
  - `can_auto_post: true`：1 处，位于非法样例 `can_auto_post_true`（`valid: false`）。
  - `auto_close: true`：1 处，位于非法样例 `auto_close_true`（`valid: false`）。
  - `needs_human_review: false`：1 处，位于非法样例 `needs_human_review_false`（`valid: false`）。
  - 唯一合法样例 `valid` 为 `auto_close=false`、`can_auto_post=false`、`needs_human_review=true`、`allowed_writes=["add_labels", "add_comment", "assign_owner"]`。
  - 结论：未发现合法样例或数据中的红线冲突；命中项均为有意构造的非法样例或校验代码。
- 凭据模式扫描（`sk-` + 16 位以上字符 / `authorization` / `password` / `passwd` / `api_key` / `api-key`，忽略大小写）：仅命中 1 处 `tests/fixtures/security_cases.json:309` 的 `"../../etc/passwd"`（路径穿越测试 payload），未发现真实 API Key、Authorization 或密码。

## 4. 7 个文件运行前后 SHA-256（未变化）

```
25504669bac5e92d70d97c6f7f8c39ab1e1a20ace77059be1ffc51e917173557  tests/validate_fixtures.py
859cc345be9911a2a338a021de0f72f9e53b06075d2b04dfb6373b6e12990c6f  tests/fixtures/issue_cases.json
2eecd0efe81dc432fcdc57c09fb8c386c4856fd4dafbb95b4c0dcc3ac721f68a  tests/fixtures/security_cases.json
1e407f057cf955a7bc30f91656e1380d2345ebc25397b312c511ecf075e9b977  tests/fixtures/contract_samples/audit_record.samples.json
00e97b26f61b17c7d3134eb87350c849ea8531ae556e69dce568206c6812c8ae  tests/fixtures/contract_samples/delegation.samples.json
1ebaa88ffe431d0339a7bbcad854765b858672f23d6eef260de5dab7c6cafd3f  tests/fixtures/contract_samples/issue.samples.json
440a597c40f6cc7e92d9dbca79cd0bf6c10406f53cd700ec74393518df58804f  tests/fixtures/contract_samples/triage_result.samples.json
```
