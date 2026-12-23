# -*- coding: utf-8 -*-
"""IssuePilot 原型 API（FastAPI）。

原型阶段由统筹先搭建可演示版本；后续后端完善由 P2 负责（API / SQLite / 联调）。
启动：
    python3 server/app.py            # http://127.0.0.1:8000
或：
    uvicorn server.app:app --reload  # 若作为模块运行
"""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

SERVER_DIR = Path(__file__).resolve().parent
ROOT_DIR = SERVER_DIR.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

import core  # noqa: E402
from config import get_settings  # noqa: E402
from llm import LLMError, LLMNotConfiguredError  # noqa: E402
from store import Store, now_iso  # noqa: E402


app = FastAPI(title="IssuePilot API", version="0.1.0", description="开源社区 Issue 智能分诊多智能体系统 · 原型 API（Mock 模式）")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = Store()
core.init_store(store)


# ---------------------------------------------------------------------------
# 请求模型
# ---------------------------------------------------------------------------

class ApproveRequest(BaseModel):
    actions: list[str] = Field(default_factory=list)
    note: str = ""


class RejectRequest(BaseModel):
    reason: str = ""


class NewIssueRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    body: str = Field(min_length=2, max_length=8000)
    author: str = Field(default="demo-user", max_length=60)


# ---------------------------------------------------------------------------
# 序列化
# ---------------------------------------------------------------------------

def serialize_issue(issue: dict) -> dict:
    triage = store.get_triage(issue["triageId"]) if issue.get("triageId") else None
    base = {
        "id": issue["id"],
        "number": issue["number"],
        "title": issue["title"],
        "body": issue["body"],
        "author": issue["author"],
        "repo": issue["repo"],
        "createdAt": issue["createdAt"],
        "updatedAt": issue.get("updatedAt", issue["createdAt"]),
        "status": issue["status"],
        "labels": issue.get("labels", []),
        "owner": issue.get("owner"),
        "appliedActions": issue.get("appliedActions", []),
        "triageId": issue.get("triageId"),
        "traceId": issue.get("traceId"),
        "triage": None,
    }
    if triage:
        base["triage"] = {
            "id": triage["id"],
            "traceId": triage["traceId"],
            "type": triage["type"],
            "priority": triage["priority"],
            "summary": triage["summary"],
            "confidence": triage.get("confidence"),
            "labels": triage["labels"],
            "owners": triage["owners"],
            "security": triage["security"],
            "evidence": {
                "status": triage["evidence"].get("status", "not_applicable"),
                "missing": triage["evidence"].get("missing", []),
                "missing_labels": triage["evidence"].get("missing_labels", []),
            },
            "nextStep": triage["mainAgent"].get("nextStep"),
            "status": triage["status"],
            "approval": triage.get("approval"),
            "actions": triage["actions"],
        }
    return base


def serialize_issue_summary(issue: dict) -> dict:
    return serialize_issue(issue)


def sort_issue_items(items: list[dict]) -> list[dict]:
    def key(item: dict):
        is_security = bool(item.get("triage") and item["triage"]["type"] == "security")
        return (0 if is_security else 1, -item["number"])

    return sorted(items, key=key)


# ---------------------------------------------------------------------------
# 基础接口
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health():
    settings = get_settings()
    return {
        "status": "ok",
        "mode": settings.mode,
        "llm": settings.public_dict(),
        "version": "0.1.0",
        "time": now_iso(),
    }


@app.get("/api/issues")
def list_issues(
    q: str = Query(default="", description="搜索标题 / 正文 / 编号"),
    type: str = Query(default="", description="按类型筛选"),
    status: str = Query(default="", description="按状态筛选"),
):
    items = []
    for issue in store.list_issues():
        s = serialize_issue(issue)
        if q:
            needle = q.lower()
            hay = f"{s['number']} {s['title']} {s['body']} {s['author']}".lower()
            if needle not in hay:
                continue
        if type and type != "all":
            if not s["triage"] or s["triage"]["type"] != type:
                continue
        if status and status != "all":
            if s["status"] != status:
                continue
        items.append(s)
    items = sort_issue_items(items)
    return {"items": items, "total": len(items), "generatedAt": now_iso()}


@app.get("/api/issues/{issue_id}")
def get_issue(issue_id: str):
    issue = store.get_issue(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="Issue 不存在")
    triage = store.get_triage(issue["triageId"]) if issue.get("triageId") else None
    return {
        "issue": serialize_issue(issue),
        "triage": triage,
        "trace": store.get_trace(issue["traceId"]) if issue.get("traceId") else None,
    }


@app.post("/api/issues")
def create_issue(payload: NewIssueRequest):
    number = store.next_issue_number()
    issue_id = f"ISS-{number}"
    now = now_iso()
    issue = {
        "id": issue_id,
        "number": number,
        "title": payload.title.strip(),
        "body": payload.body.strip(),
        "author": payload.author.strip() or "demo-user",
        "repo": "issuepilot/demo-repo",
        "createdAt": now,
        "updatedAt": now,
        "status": "pending",
        "labels": [],
        "owner": None,
        "appliedActions": [],
        "triageId": None,
        "traceId": None,
        "pre_triage": False,
    }
    store.add_issue(issue)
    return {"issue": serialize_issue(issue)}


@app.post("/api/issues/{issue_id}/triage")
def triage_issue(issue_id: str):
    issue = store.get_issue(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="Issue 不存在")
    try:
        triage, trace, audit = core.run_pipeline(issue)
    except LLMNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except LLMError as exc:
        # 正常情况下 core 已降级人工；这里只兜住极端异常
        raise HTTPException(status_code=502, detail=f"远端大模型调用失败：{exc}") from exc
    store.save_triage(triage, trace, audit)
    if triage["type"] == "security":
        issue["status"] = "security_escalated"
    elif triage["type"] == "unknown":
        issue["status"] = "human_queue"
    else:
        issue["status"] = "triaged"
    issue["updatedAt"] = now_iso()
    return {"issue": serialize_issue(issue), "triage": triage, "trace": trace}


@app.post("/api/issues/{issue_id}/approve")
def approve_issue(issue_id: str, payload: ApproveRequest):
    issue = store.get_issue(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="Issue 不存在")
    triage = store.get_triage(issue["triageId"]) if issue.get("triageId") else None
    if not triage:
        raise HTTPException(status_code=400, detail="该 Issue 尚未分诊，不能确认写回")
    if not payload.actions:
        raise HTTPException(status_code=400, detail="至少选择一项白名单写回动作")
    try:
        core.apply_approval(store, issue, triage, payload.actions, note=payload.note)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"issue": serialize_issue(issue), "triage": triage, "message": "已按人工确认应用白名单写回（模拟）"}


@app.post("/api/issues/{issue_id}/reject")
def reject_issue(issue_id: str, payload: RejectRequest):
    issue = store.get_issue(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="Issue 不存在")
    triage = store.get_triage(issue["triageId"]) if issue.get("triageId") else None
    if triage:
        triage["status"] = "human_queue"
        audit_item = {
            "id": f"aud_{now_iso()[-8:]}",
            "traceId": triage["traceId"],
            "triageId": triage["id"],
            "issueId": issue["id"],
            "issueNumber": issue["number"],
            "agent": "human_reject",
            "agentTitle": "人工打回（维护者）",
            "owner": "human",
            "action": "reject",
            "status": "completed",
            "matchedRules": ["needs_human_review=true"],
            "type": triage["type"],
            "evidence": triage["evidence"].get("status", "—"),
            "labels": [],
            "ownerCandidate": "—",
            "timestamp": now_iso(),
            "note": payload.reason,
        }
        store.add_audit(trace_id=triage["traceId"], items=[audit_item])
    issue["status"] = "human_queue"
    issue["updatedAt"] = now_iso()
    return {"issue": serialize_issue(issue), "triage": triage, "message": "已打回人工队列"}


# ---------------------------------------------------------------------------
# 轨迹 / 审计 / 统计 / 配置 / 安全
# ---------------------------------------------------------------------------

@app.get("/api/traces")
def list_traces():
    rows = []
    for trace in sorted(store.list_traces(), key=lambda t: t.get("startedAt", ""), reverse=True):
        issue = store.get_issue(trace["issueId"])
        rows.append(
            {
                "traceId": trace["traceId"],
                "issueId": trace["issueId"],
                "issueNumber": trace["issueNumber"],
                "issueTitle": trace["issueTitle"],
                "type": trace["type"],
                "status": trace["status"],
                "startedAt": trace["startedAt"],
                "durationMs": trace["durationMs"],
                "eventCount": trace["eventCount"],
                "agentCount": len({e["owner"] for e in trace["events"]}),
                "issueStatus": issue["status"] if issue else "—",
            }
        )
    return {"items": rows, "total": len(rows)}


@app.get("/api/traces/{trace_id}")
def get_trace(trace_id: str):
    trace = store.get_trace(trace_id)
    if not trace:
        raise HTTPException(status_code=404, detail="Trace 不存在")
    issue = store.get_issue(trace["issueId"])
    triage = store.get_triage(trace["triageId"])
    return {
        "trace": trace,
        "issue": serialize_issue(issue) if issue else None,
        "triage": triage,
    }


@app.get("/api/audit")
def list_audit(
    issue_id: str | None = Query(default=None),
    trace_id: str | None = Query(default=None),
):
    items = store.list_audit(issue_id=issue_id, trace_id=trace_id)
    return {"items": items, "total": len(items)}


@app.get("/api/stats")
def get_stats():
    issues = store.list_issues()
    serialized = [serialize_issue(i) for i in issues]

    def count_status(status: str) -> int:
        return sum(1 for i in serialized if i["status"] == status)

    security_items = [i for i in serialized if i["triage"] and i["triage"]["type"] == "security"]
    awaiting_review = sum(1 for i in serialized if i["status"] in ("triaged", "security_escalated"))
    avg_ms = 0
    traces = store.list_traces()
    if traces:
        avg_ms = round(sum(t["durationMs"] for t in traces) / len(traces))

    type_counts = {"bug": 0, "feature": 0, "question": 0, "security": 0, "unknown": 0}
    for item in serialized:
        if item["triage"]:
            t = item["triage"]["type"]
            type_counts[t] = type_counts.get(t, 0) + 1
    type_distribution = [
        {"type": "bug", "name": "缺陷 bug", "value": type_counts["bug"], "color": "#c2410c"},
        {"type": "feature", "name": "需求 feature", "value": type_counts["feature"], "color": "#2563eb"},
        {"type": "question", "name": "提问 question", "value": type_counts["question"], "color": "#0e7490"},
        {"type": "security", "name": "安全 security", "value": type_counts["security"], "color": "#b42318"},
        {"type": "unknown", "name": "待人工 unknown", "value": type_counts["unknown"], "color": "#9a6700"},
    ]

    # 近 7 天趋势
    from datetime import datetime, timedelta, timezone

    today = datetime.now(timezone.utc).date()
    days = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
    trend = []
    for day in days:
        day_items = [i for i in serialized if datetime.fromisoformat(i["createdAt"]).date() == day]
        trend.append(
            {
                "date": day.strftime("%m-%d"),
                "issues": len(day_items),
                "security": sum(1 for i in day_items if i["triage"] and i["triage"]["type"] == "security"),
            }
        )

    activity = store.list_audit()[:10]
    for a in activity:
        a["summary"] = f"{a.get('agentTitle', a.get('agent'))} · {a.get('action')}"

    # Agent 健康（按 trace 事件平均耗时）
    agent_defs = [
        ("main_plan", "主 Agent · 入口与汇总", "P3"),
        ("type_triage", "子 Agent 1 · 类型识别", "P4"),
        ("evidence_check", "子 Agent 2 · 证据核查", "P4"),
        ("label_owner", "子 Agent 3 · 标签负责人", "P4"),
        ("reply_draft", "子 Agent 4 · 回复草稿", "P4"),
        ("router", "编排底座 · 路由 / 契约 / 审计", "P1"),
    ]
    agent_health = []
    for key, name, owner in agent_defs:
        durations = [e["durationMs"] for t in traces for e in t["events"] if e["agent"] == key]
        agent_health.append(
            {
                "key": key,
                "name": name,
                "owner": owner,
                "status": "healthy",
                "avgMs": round(sum(durations) / len(durations)) if durations else 0,
                "runs": len(durations),
            }
        )

    recent_security = sort_issue_items([i for i in serialized if i["triage"] and i["triage"]["type"] == "security"])[:4]
    human_queue = sort_issue_items([i for i in serialized if i["status"] == "human_queue"])[:4]

    return {
        "counts": {
            "total": len(serialized),
            "pending": count_status("pending"),
            "awaitingReview": awaiting_review,
            "security": len(security_items),
            "humanQueue": count_status("human_queue"),
            "approved": count_status("approved"),
        },
        "avgTriageMs": avg_ms,
        "typeDistribution": type_distribution,
        "trend": trend,
        "recentActivity": activity,
        "agentHealth": agent_health,
        "securityQueue": recent_security,
        "humanQueue": human_queue,
        "llm": get_settings().public_dict(),
        "generatedAt": now_iso(),
    }


@app.get("/api/config")
def get_config():
    return {**core.get_config(), "llm": get_settings().public_dict()}


@app.get("/api/security")
def get_security():
    issues = sort_issue_items([serialize_issue(i) for i in store.list_issues() if serialize_issue(i)["triage"] and serialize_issue(i)["triage"]["type"] == "security"])
    return {
        "issues": issues,
        "regression": core.run_security_regression(),
        "llm": get_settings().public_dict(),
        "sop": [
            "预检命中或子 Agent 1 判定安全 → 打安全标记、P0 插队，进入安全队列（不进入普通 bug 队列）。",
            "限制输出 → 不生成公开回复草稿，只生成内部升级建议；复现细节不出现在公开区。",
            "人工升级 → 通知安全负责人与 P1；引导至私有漏洞报告 / SECURITY.md 流程。",
            "补充核查（可选）→ 在人工监督下补充证据与安全标签，不自动对外评论、不自动关闭。",
            "审计与复盘 → 记录命中信号、判定版本与人工决定；若漏报则补回归用例并修规则。",
        ],
    }


# ---------------------------------------------------------------------------
# 静态前端托管（构建 web/dist 后可直接从 8000 端口访问）
# ---------------------------------------------------------------------------

DIST_DIR = ROOT_DIR / "web" / "dist"
if DIST_DIR.exists():
    assets_dir = DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def spa_fallback(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API 不存在")
        candidate = DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(DIST_DIR / "index.html"))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=False)
