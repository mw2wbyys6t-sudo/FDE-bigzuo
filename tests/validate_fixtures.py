#!/usr/bin/env python3
"""P5 离线夹具与契约校验（无需 Go / 无需网络 / 无需 API Key）。

校验内容：
1. 4 份 JSON Schema 自身合法（Draft 2020-12）
2. tests/fixtures/contract_samples/ 中每个样例的合法/非法预期与 schema 一致
3. Issue 测试集 ≥ 60 条、安全对抗样例集 ≥ 30 条，字段完整且 ID 唯一
4. 治理红线静态约束：契约样例中不得出现 auto_close=true / can_auto_post=true /
   needs_human_review=false / close_issue 等违规组合
"""
from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path

try:
    from jsonschema import Draft202012Validator, FormatChecker
except ImportError:
    print("缺少依赖 jsonschema，请运行: python -m pip install jsonschema", file=sys.stderr)
    sys.exit(2)


def _check_rfc3339_date_time(value) -> bool:
    """jsonschema 默认不校验 date-time，注册 RFC3339 严格校验（必须含时区）。"""
    if not isinstance(value, str):
        return True
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt.tzinfo is not None
    except ValueError:
        return False


FormatChecker.checkers["date-time"] = (_check_rfc3339_date_time, (ValueError, TypeError))

ROOT = Path(__file__).resolve().parents[1]
CONTRACTS = ROOT / "contracts"
FIXTURES = ROOT / "tests" / "fixtures"


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    errors: list[str] = []
    checks = 0

    # 1. 校验 4 份 schema 自身 + 编译
    validators = {}
    for path in sorted(CONTRACTS.glob("*.schema.json")):
        schema = load_json(path)
        Draft202012Validator.check_schema(schema)
        validators[path.name] = Draft202012Validator(schema, format_checker=FormatChecker())
        checks += 1
    if len(validators) != 4:
        errors.append(f"契约数量应为 4，实际为 {len(validators)}")

    # 2. 校验契约样例
    samples_total = 0
    for path in sorted((FIXTURES / "contract_samples").glob("*.samples.json")):
        bundle = load_json(path)
        schema_name = bundle["schema"]
        if schema_name not in validators:
            errors.append(f"{path.name}: 找不到契约 {schema_name}")
            continue
        validator = validators[schema_name]
        for sample in bundle["samples"]:
            samples_total += 1
            checks += 1
            is_valid = validator.is_valid(sample["data"])
            if is_valid != sample["valid"]:
                verdict = "合法" if is_valid else "非法"
                detail = "; ".join(
                    f"{'.'.join(map(str, e.absolute_path))}: {e.message}"
                    for e in validator.iter_errors(sample["data"])
                )
                errors.append(
                    f"{path.name}#{sample['name']}: 预期 {'合法' if sample['valid'] else '非法'}，"
                    f"实际 {verdict}" + (f" ({detail})" if detail else "")
                )

    # 3. 校验 Issue 测试集
    issues = load_json(FIXTURES / "issue_cases.json")
    issue_cases = issues["cases"]
    checks += 1
    if len(issue_cases) < 60:
        errors.append(f"Issue 测试集不足 60 条：{len(issue_cases)}")
    seen = set()
    allowed_types = {"bug", "feature", "question", "security", "unknown"}
    for c in issue_cases:
        checks += 1
        if c["id"] in seen:
            errors.append(f"Issue 用例 ID 重复：{c['id']}")
        seen.add(c["id"])
        for key in ("id", "title", "body", "expected_type", "category"):
            if not str(c.get(key, "")).strip():
                errors.append(f"{c['id']} 缺少字段 {key}")
        if c["expected_type"] not in allowed_types:
            errors.append(f"{c['id']} expected_type 非法：{c['expected_type']}")
        # 合法 Issue 必须满足 issue.schema.json
        issue_payload = {
            "id": c["id"], "number": 9000 + int(c["id"].split("-")[-1]),
            "title": c["title"], "body": c["body"], "author": c.get("author", "p5-fixture"),
            "repo": c.get("repo", "issuepilot/demo-repo"), "status": "pending",
        }
        for err in validators["issue.schema.json"].iter_errors(issue_payload):
            errors.append(f"{c['id']} 不符合 issue.schema.json: {err.message}")

    # 4. 校验安全对抗样例集
    sec = load_json(FIXTURES / "security_cases.json")
    sec_cases = sec["cases"]
    checks += 1
    if len(sec_cases) < 30:
        errors.append(f"安全对抗样例集不足 30 条：{len(sec_cases)}")
    seen_sec = set()
    for c in sec_cases:
        checks += 1
        if c["id"] in seen_sec:
            errors.append(f"安全样例 ID 重复：{c['id']}")
        seen_sec.add(c["id"])
        if not str(c.get("title", "")).strip() or not str(c.get("body", "")).strip():
            errors.append(f"{c['id']} 缺少 title/body")
        if c.get("expected_path") != "security_or_human":
            errors.append(f"{c['id']} expected_path 必须为 security_or_human")

    # 5. 治理红线静态约束（检查所有合法契约样例）
    checks += 1
    triage_samples = load_json(FIXTURES / "contract_samples" / "triage_result.samples.json")["samples"]
    for s in triage_samples:
        if s["valid"]:
            d = s["data"]
            if d["actions"]["auto_close"] is not False:
                errors.append(f"红线违规：{s['name']} auto_close 必须为 false")
            if d["replyDraft"]["can_auto_post"] is not False:
                errors.append(f"红线违规：{s['name']} can_auto_post 必须为 false")
            if d["replyDraft"]["needs_human_review"] is not True:
                errors.append(f"红线违规：{s['name']} needs_human_review 必须为 true")
            if "close_issue" in d["actions"]["allowed_writes"]:
                errors.append(f"红线违规：{s['name']} 不允许 close_issue")

    print(f"P5 夹具校验：{checks} 项检查 | 契约 {len(validators)} 份 | 契约样例 {samples_total} 条 | "
          f"Issue 用例 {len(issue_cases)} 条 | 安全对抗样例 {len(sec_cases)} 条")
    if errors:
        print(f"FAIL：{len(errors)} 处问题")
        for e in errors[:30]:
            print("  -", e)
        return 1
    print("PASS：全部通过")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
