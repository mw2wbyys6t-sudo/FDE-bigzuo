# -*- coding: utf-8 -*-
"""IssuePilot 原型内存存储（P2 后续可替换为 SQLite / 持久化实现）。"""

from __future__ import annotations

from datetime import datetime, timezone


class Store:
    def __init__(self) -> None:
        self.issues: dict[str, dict] = {}
        self.triages: dict[str, dict] = {}
        self.traces: dict[str, dict] = {}
        self.audit: list[dict] = []

    def add_issue(self, issue: dict) -> None:
        self.issues[issue["id"]] = issue

    def get_issue(self, issue_id: str) -> dict | None:
        return self.issues.get(issue_id)

    def get_triage(self, triage_id: str) -> dict | None:
        return self.triages.get(triage_id)

    def get_trace(self, trace_id: str) -> dict | None:
        return self.traces.get(trace_id)

    def save_triage(self, triage: dict, trace: dict, audit: list[dict]) -> None:
        self.triages[triage["id"]] = triage
        self.traces[trace["traceId"]] = trace
        self.audit.extend(audit)
        issue = self.issues.get(triage["issueId"])
        if issue:
            issue["triageId"] = triage["id"]
            issue["traceId"] = triage["traceId"]
            issue["updatedAt"] = triage["createdAt"]

    def triage_approved(self, issue: dict, triage: dict) -> None:
        self.issues[issue["id"]] = issue
        self.triages[triage["id"]] = triage

    def add_audit(self, trace_id: str, items: list[dict]) -> None:
        self.audit.extend(items)

    def list_issues(self) -> list[dict]:
        return list(self.issues.values())

    def list_traces(self) -> list[dict]:
        return list(self.traces.values())

    def list_audit(self, issue_id: str | None = None, trace_id: str | None = None) -> list[dict]:
        items = self.audit
        if issue_id:
            items = [a for a in items if a.get("issueId") == issue_id]
        if trace_id:
            items = [a for a in items if a.get("traceId") == trace_id]
        return sorted(items, key=lambda a: a.get("timestamp", ""), reverse=True)

    def next_issue_number(self) -> int:
        if not self.issues:
            return 1000
        return max(i.get("number", 0) for i in self.issues.values()) + 1


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
