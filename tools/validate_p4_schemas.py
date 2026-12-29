#!/usr/bin/env python3
"""Validate P4 AgentResult schema against the committed static demo snapshot.

CI installs jsonschema before running this script. The static snapshot is
produced from the real mock backend, so this is an offline end-to-end check of
the JSON Schema contract alongside the Go schema adapters.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "contracts" / "agent_result.schema.json"
DEMO_PATH = ROOT / "frontend" / "public" / "demo-data.json"
EXPECTED_SKILL = {
    "type_triage": "classify_issue",
    "evidence_check": "check_evidence",
    "label_owner": "match_labels_and_owner",
    "reply_draft": "draft_reply",
}


def main() -> int:
    try:
        from jsonschema import Draft202012Validator
    except ImportError:
        print("jsonschema is required: python -m pip install jsonschema", file=sys.stderr)
        return 2

    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    demo = json.loads(DEMO_PATH.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)

    defs = schema["$defs"]
    variant_validators = {
        key: Draft202012Validator(
            {
                "$schema": schema["$schema"],
                "$id": schema["$id"],
                "$ref": f"#/$defs/{key}",
                "$defs": defs,
            }
        )
        for key in ("type_triage", "evidence_check", "label_owner", "reply_draft", "skipped")
    }

    failures: list[str] = []
    variant_counts: Counter[str] = Counter()
    agent_counts: Counter[str] = Counter()
    for issue_id, detail in (demo.get("details") or {}).items():
        triage = (detail or {}).get("triage") or {}
        for result in triage.get("agentResults") or []:
            if result.get("owner") != "P4":
                continue
            agent = str(result.get("agent") or "")
            payload = result.get("data") or {}
            # A skipped route can still carry a real Skill result (for example
            # evidence status=not_applicable). Only the {"skipped": true}
            # placeholder means the Agent did not execute.
            skipped = payload.get("skipped") is True
            variant = "skipped" if skipped else agent
            agent_counts[agent] += 1
            variant_counts[variant] += 1
            if variant not in variant_validators:
                failures.append(f"{issue_id} {agent}: unknown P4 variant {variant!r}")
                continue
            for error in variant_validators[variant].iter_errors(payload):
                location = "/".join(str(part) for part in error.absolute_path) or "$"
                failures.append(f"{issue_id} {agent} {location}: {error.message}")
            if not skipped:
                meta = payload.get("_p4")
                if not isinstance(meta, dict):
                    failures.append(f"{issue_id} {agent}: missing _p4 metadata")
                else:
                    if meta.get("skill_calls") != 1 or meta.get("brain_used") is not False:
                        failures.append(f"{issue_id} {agent}: invalid _p4 {meta!r}")
                    if meta.get("skill") != EXPECTED_SKILL.get(agent):
                        failures.append(f"{issue_id} {agent}: wrong skill {meta.get('skill')!r}")

    for agent in EXPECTED_SKILL:
        if agent_counts[agent] == 0:
            failures.append(f"static snapshot has no result for {agent}")
    if failures:
        print("\n".join(failures[:100]), file=sys.stderr)
        print(f"P4 schema validation failed: {len(failures)} error(s)", file=sys.stderr)
        return 1
    summary = ", ".join(f"{key}={value}" for key, value in sorted(variant_counts.items()))
    print(f"P4 schema validation passed: {summary}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
