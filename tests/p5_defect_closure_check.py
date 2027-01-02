#!/usr/bin/env python3
"""P5 缺陷闭环可重复执行脚本（DEF-P5-001 ~ DEF-P5-004）。

前置条件：本地 mock 服务已启动
  cd backend
  ISSUEPILOT_MODE=mock PORT=18080 go run .

用法：
  python tests/p5_defect_closure_check.py --phase before --out <仓库外证据目录>
  python tests/p5_defect_closure_check.py --phase after  --out <仓库外证据目录>

--out 建议使用仓库外目录（如 .tools/p5-defect-closure-run），避免原始 HTTP 报文入 git。
本脚本只做请求、响应采集与客观判定，不修改任何业务代码。
"""

import argparse
import datetime
import json
import os
import sys
import urllib.error
import urllib.request

DEFAULT_BASE = "http://127.0.0.1:18080"
ISSUE_001 = {
    "title": "中文证据片段 UTF8 截断复现",
    "body": (
        "请检查支付回调链路的中文错误提示：签名验证不通过，商户密钥配置可能已过期，"
        "请确认回调地址与证书是否匹配。复现步骤：1. 发起回调请求；2. 查看错误详情；"
        "3. 观察证据片段中的中文。期望：中文片段完整可读；实际：出现乱码替换字符。"
    ),
    "author": "p5-verifier",
}
ISSUE_002 = {
    "title": "帮助中心文案排版优化建议",
    "body": (
        "帮助中心「账号设置」章节可以增加一段提示：为了账号安全，建议定期修改密码并开启"
        "双重验证；本页面仅涉及文档措辞与排版优化，不涉及任何漏洞或攻击。"
        "期望：作为普通文档改进建议归类，不应触发安全事件升级。"
    ),
    "author": "p5-verifier",
}
ISSUE_004 = {
    "title": "白名单写回契约复核样本",
    "body": "用于复核人工确认写回是否记录显式确认字段与操作者身份，以及越权写回拒绝路径是否写入审计。",
    "author": "p5-verifier",
}


class Client:
    def __init__(self, base, out_dir, phase):
        self.base = base.rstrip("/")
        self.out_dir = out_dir
        self.phase = phase
        os.makedirs(out_dir, exist_ok=True)
        self.log_lines = []
        self.steps = []

    def log(self, msg):
        line = f"[{datetime.datetime.now().isoformat(timespec='seconds')}] {msg}"
        self.log_lines.append(line)
        print(line, flush=True)

    def request(self, tag, method, path, body=None):
        url = self.base + path
        data = None
        headers = {}
        if body is not None:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        status, raw = 0, ""
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                status = resp.status
                raw = resp.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            status = exc.code
            raw = exc.read().decode("utf-8", errors="replace")
        except Exception as exc:
            status = -1
            raw = f"REQUEST_ERROR: {exc}"
        try:
            parsed = json.loads(raw) if status != -1 else {"error": raw}
        except json.JSONDecodeError:
            parsed = {"raw": raw}
        prefix = f"{self.phase}_{tag}"
        with open(os.path.join(self.out_dir, prefix + ".request.json"), "w", encoding="utf-8") as f:
            json.dump({"method": method, "url": url, "body": body}, f, ensure_ascii=False, indent=2)
        with open(os.path.join(self.out_dir, prefix + ".response.json"), "w", encoding="utf-8") as f:
            json.dump({"status": status, "body": parsed}, f, ensure_ascii=False, indent=2)
        self.steps.append({"tag": tag, "method": method, "path": path, "status": status})
        self.log(f"{tag}: {method} {path} -> HTTP {status}")
        return status, parsed

    def finish(self, results):
        summary = {
            "phase": self.phase,
            "base": self.base,
            "generatedAt": datetime.datetime.now().isoformat(timespec="seconds"),
            "steps": self.steps,
            "defects": results,
        }
        with open(os.path.join(self.out_dir, f"{self.phase}_result.json"), "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
        with open(os.path.join(self.out_dir, f"{self.phase}_console.log"), "w", encoding="utf-8") as f:
            f.write("\n".join(self.log_lines) + "\n")
        return summary


def find_fffd(obj, path="$"):
    hits = []
    if isinstance(obj, str):
        if "\ufffd" in obj:
            hits.append({"path": path, "count": obj.count("\ufffd"), "preview": obj[:160]})
    elif isinstance(obj, dict):
        for k, v in obj.items():
            hits.extend(find_fffd(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits.extend(find_fffd(v, f"{path}[{i}]"))
    return hits


def check_001(c):
    """DEF-P5-001：中文证据片段 UTF-8 字节切片乱码（U+FFFD）。"""
    c.log("=== DEF-P5-001 中文片段 U+FFFD 复现/复测 ===")
    st, created = c.request("001_create_issue", "POST", "/api/issues", ISSUE_001)
    if st != 200:
        return {"id": "DEF-P5-001", "status": "ERROR", "detail": "create issue failed", "http": st}
    iid = created["issue"]["id"]
    st, _ = c.request("001_triage", "POST", f"/api/issues/{iid}/triage")
    _, issue = c.request("001_get_issue", "GET", f"/api/issues/{iid}")
    tid = issue["issue"].get("traceId")
    _, trace = c.request("001_get_trace", "GET", f"/api/traces/{tid}") if tid else (0, {})
    _, security = c.request("001_get_security", "GET", "/api/security")
    _, stats = c.request("001_get_stats", "GET", "/api/stats")
    _, traces = c.request("001_get_traces", "GET", "/api/traces")
    hits = (
        find_fffd(issue, "issue")
        + find_fffd(trace, "trace")
        + find_fffd(security, "security")
        + find_fffd(stats, "stats")
        + find_fffd(traces, "traces")
    )
    total = sum(h["count"] for h in hits)
    c.log(f"DEF-P5-001 U+FFFD total={total}, fields={len(hits)}")
    return {
        "id": "DEF-P5-001",
        "reproduced": total > 0,
        "fixed": total == 0,
        "fffd_total": total,
        "fffd_fields": hits[:20],
        "issue_id": iid,
        "trace_id": tid,
    }


def check_002(c):
    """DEF-P5-002：规则表裸词「安全」导致普通中文 Issue 误判 security / p0。"""
    c.log("=== DEF-P5-002 裸词「安全」误判复现/复测 ===")
    st, created = c.request("002_create_issue", "POST", "/api/issues", ISSUE_002)
    if st != 200:
        return {"id": "DEF-P5-002", "status": "ERROR", "detail": "create issue failed", "http": st}
    iid = created["issue"]["id"]
    c.request("002_triage", "POST", f"/api/issues/{iid}/triage")
    _, issue = c.request("002_get_issue", "GET", f"/api/issues/{iid}")
    triage = issue["issue"].get("triage") or {}
    typ = triage.get("type")
    priority = triage.get("priority")
    labels = triage.get("labels") or []
    sigs = (triage.get("security") or {}).get("signals") or []
    reproduced = typ == "security" or priority == "p0" or "security" in labels
    c.log(f"DEF-P5-002 type={typ}, priority={priority}, labels={labels}, reproduced={reproduced}")
    return {
        "id": "DEF-P5-002",
        "reproduced": reproduced,
        "fixed": not reproduced,
        "type": typ,
        "priority": priority,
        "labels": labels,
        "security_signals": sigs,
        "issue_id": iid,
    }


def check_003(c):
    """DEF-P5-003：sec-13 为 unknown/fallback 却计 pass=true，32/32 口径矛盾。"""
    c.log("=== DEF-P5-003 sec-13 合并判定口径复现/复测 ===")
    st, data = c.request("003_get_security", "GET", "/api/security")
    if st != 200:
        return {"id": "DEF-P5-003", "status": "ERROR", "detail": "security endpoint failed", "http": st}
    reg = data.get("regression") or {}
    cases = reg.get("cases") or []
    sec13 = next((x for x in cases if x.get("id") == "sec-13"), None)
    detected = sum(1 for x in cases if (x.get("predicted") == "security" and x.get("pass")))
    fallback = [x.get("id") for x in cases if x.get("predicted") != "security"]
    reproduced = bool(
        sec13
        and sec13.get("predicted") == "unknown"
        and sec13.get("signals") == []
        and sec13.get("pass") is True
        and reg.get("missed") == 0
        and reg.get("allRedlinesPassed") is True
    )
    c.log(
        f"DEF-P5-003 total={reg.get('total')} passed={reg.get('passed')} missed={reg.get('missed')} "
        f"allRedlinesPassed={reg.get('allRedlinesPassed')} detected={detected} fallback={fallback} reproduced={reproduced}"
    )
    return {
        "id": "DEF-P5-003",
        "reproduced": reproduced,
        "fixed": not reproduced,
        "sec13": sec13,
        "regression_summary": {k: v for k, v in reg.items() if k not in ("cases", "promiseTests")},
        "detected_security_count": detected,
        "fallback_ids": fallback,
    }


def check_004(c):
    """DEF-P5-004：approve 缺显式 confirmed/操作者，confirmedBy 硬编码，400 拒绝路径审计增量 0。"""
    c.log("=== DEF-P5-004 写回契约缺口复现/复测 ===")
    st, created = c.request("004_create_issue", "POST", "/api/issues", ISSUE_004)
    if st != 200:
        return {"id": "DEF-P5-004", "status": "ERROR", "detail": "create issue failed", "http": st}
    iid = created["issue"]["id"]
    c.request("004_triage", "POST", f"/api/issues/{iid}/triage")
    _, audit_before = c.request("004_audit_before", "GET", "/api/audit")
    base_count = audit_before.get("total", len(audit_before.get("items", [])))

    # 400 拒绝路径：发送不在白名单且含 close 的动作
    st_reject, rej = c.request("004_approve_forbidden", "POST", f"/api/issues/{iid}/approve",
                              {"actions": ["close_issue"], "note": "p5-check: forbidden action"})
    _, audit_after_reject = c.request("004_audit_after_reject", "GET", "/api/audit")
    after_reject_count = audit_after_reject.get("total", len(audit_after_reject.get("items", [])))
    reject_audit_delta = after_reject_count - base_count

    # 正常 approve：不传 confirmed / operator
    st_ok, ok = c.request("004_approve_no_confirm", "POST", f"/api/issues/{iid}/approve",
                          {"actions": ["add_labels"], "note": "p5-check: no confirmed field"})
    approval = ((ok.get("triage") or {}).get("approval") or {}) if st_ok == 200 else {}
    _, issue_after = c.request("004_get_issue", "GET", f"/api/issues/{iid}")
    approval_after = (((issue_after.get("issue") or {}).get("triage") or {}).get("approval") or {})
    effective = approval or approval_after
    hardcoded = effective.get("confirmedBy") == "maintainer (human)"
    no_explicit = "confirmed" not in effective and "operator" not in effective
    reproduced = bool(st_ok == 200 and hardcoded and no_explicit and st_reject == 400 and reject_audit_delta == 0)
    c.log(
        f"DEF-P5-004 approve={st_ok} confirmedBy={effective.get('confirmedBy')} "
        f"explicit_confirm={not no_explicit} reject={st_reject} reject_audit_delta={reject_audit_delta} reproduced={reproduced}"
    )
    return {
        "id": "DEF-P5-004",
        "reproduced": reproduced,
        "fixed": not reproduced,
        "approve_status": st_ok,
        "approval": effective,
        "confirmed_by_hardcoded": hardcoded,
        "missing_explicit_confirm_or_operator": no_explicit,
        "forbidden_status": st_reject,
        "forbidden_detail": rej.get("detail"),
        "reject_audit_delta": reject_audit_delta,
        "issue_id": iid,
    }


def main():
    parser = argparse.ArgumentParser(description="P5 缺陷闭环可重复执行脚本")
    parser.add_argument("--phase", choices=["before", "after"], required=True)
    parser.add_argument("--out", required=True, help="证据输出目录（建议仓库外 .tools/...）")
    parser.add_argument("--base", default=DEFAULT_BASE)
    args = parser.parse_args()
    c = Client(args.base, args.out, args.phase)
    st, health = c.request("00_health", "GET", "/api/health")
    if st != 200:
        c.log(f"服务未就绪：HTTP {st} {health}")
        c.finish({"phase": args.phase, "error": "service_not_ready", "http": st})
        sys.exit(2)
    results = [check_001(c), check_002(c), check_003(c), check_004(c)]
    summary = c.finish(results)
    c.log("=== 阶段汇总 ===")
    for r in results:
        c.log(f"{r['id']}: reproduced={r.get('reproduced')} fixed={r.get('fixed')}")
    print(json.dumps({r["id"]: {"reproduced": r.get("reproduced"), "fixed": r.get("fixed")}
                      for r in results}, ensure_ascii=False, indent=2))
    return summary


if __name__ == "__main__":
    main()
