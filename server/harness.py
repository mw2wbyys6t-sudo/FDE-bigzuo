# -*- coding: utf-8 -*-
"""IssuePilot Agent Harness（IAH v1）—— 所有智能体统一运行的 Harness 框架。

所有 Agent（主 Agent + 4 个子 Agent）都必须在 Harness 中运行，Harness 负责：
  1) 上下文构建与不可信输入隔离（Issue 文本仅作为数据）；
  2) 前置 Skill（只读、确定性：安全预检、表查找、模板/规则注入）；
  3) 远端模型调用（统一经 LLMClient 走 OpenAI-compatible API，不在本地加载模型）；
  4) 后置护栏（安全 OR 强制、标签白名单、承诺词/关闭拦截、治理动作裁决）；
  5) 契约校验（字段 / 类型 / 六项委托单）；
  6) 观测与审计元数据（模型、耗时、Skill 步骤、步骤预算）；
  7) 失败 / 超预算 → 升级人工（由 P1 编排层统一兜底）。
P1 编排调度器位于 Harness 外层，负责多 Agent 的路由、并行、超时与降级。
"""

from __future__ import annotations

import time
import uuid

from seed import LABELS, MODULES, OWNERS


HARNESS_INFO = {
    "name": "IssuePilot Agent Harness（IAH v1）",
    "description": "所有智能体统一运行在 Harness 中：上下文隔离 → 前置 Skill → 远端模型 → 后置护栏 → 契约校验 → 审计；P1 编排器在 Harness 外层负责路由与调度。",
    "loop": ["context_isolation", "pre_skill", "model_call", "post_guardrail", "contract_validation", "audit"],
    "maxSteps": 8,
    "modelLayer": "远端 OpenAI-compatible API（httpx）；不在本地运行模型；Mock 仅为显式测试替身",
    "skillsPolicy": "白名单：每个 Agent 只能调用声明过的确定性 Skill；全部只读，无 close / 自动写回能力",
    "failure": "超时 / 非 JSON / 契约不合法 / 护栏失败 → 统一 human_triage + 审计记录",
    "components": [
        {"name": "Context Manager", "desc": "构建任务上下文，Issue 文本按不可信数据隔离"},
        {"name": "Model Gateway", "desc": "统一远端 OpenAI-compatible 调用、超时、重试与 JSON 解析"},
        {"name": "Skill Registry", "desc": "注册 7 个确定性 Skill 与 Harness 内置只读 Skill，按 Agent 白名单授权"},
        {"name": "Loop Controller", "desc": "控制步骤预算、执行顺序与失败升级（当前为受控单轮 Harness）"},
        {"name": "Guardrails", "desc": "安全预检 OR、标签白名单、承诺词/关闭表述拦截、治理动作裁决"},
        {"name": "Contract Validator", "desc": "校验类型、必填字段、六项委托契约与 TriageResult 结构"},
        {"name": "State & Memory", "desc": "保存当前任务上下文与子 Agent 结果；原型内存实现，P2 完善 SQLite"},
        {"name": "Observability", "desc": "记录每一步 Skill、模型、耗时、token 与命中规则到 trace / audit"},
        {"name": "Human-in-the-loop", "desc": "类型不明/失败/契约不合法自动升级人工；写回必须人工确认"},
        {"name": "Evaluator", "desc": "32 条安全漏报回归、承诺词拦截测试与 5 项红线自检"},
    ],
    "skills": [
        {"name": "security_precheck", "owner": "P1", "desc": "确定性安全信号 + 提示注入预检（OR 护栏）"},
        {"name": "promise_guard", "owner": "P4", "desc": "回复草稿承诺词 / 关闭表述拦截"},
        {"name": "label_allowlist", "owner": "P4", "desc": "标签白名单过滤，丢弃表外标签"},
        {"name": "module_owner_lookup", "owner": "P4", "desc": "标签 / 模块 / 负责人表只读查询"},
        {"name": "delegation_validator", "owner": "P1", "desc": "六项委托契约校验"},
        {"name": "governance_validator", "owner": "P1", "desc": "auto_close=false、白名单写回、人工确认红线校验"},
        {"name": "audit_logger", "owner": "P1", "desc": "按 Agent 记录轨迹、模型与命中规则"},
    ],
}

PRE_SKILLS = {
    "main_plan": ("delegation_validator", "注入路由表与治理红线；校验六项委托契约要求"),
    "type_triage": ("security_precheck", "注入安全预检信号（确定性 OR 护栏）与不可信输入隔离标记"),
    "evidence_check": ("evidence_fields", "注入按类型裁剪的证据字段清单（只读 Issue 内容）"),
    "label_owner": ("module_owner_lookup", "注入标签白名单、模块表与负责人映射（只读）"),
    "reply_draft": ("promise_guard", "注入回复/追问模板与承诺词 / 关闭表述禁用规则"),
    "main_aggregate": ("governance_validator", "注入 4 路结果、冲突裁决规则与治理红线"),
}

POST_SKILLS = {
    "main_plan": "delegation_contract_check",
    "type_triage": "security_or_guardrail",
    "evidence_check": "evidence_consistency_check",
    "label_owner": "label_allowlist_filter",
    "reply_draft": "promise_and_close_guard",
    "main_aggregate": "governance_action_check",
}


class HarnessError(RuntimeError):
    """Harness 护栏 / 契约校验失败。"""


def harness_info() -> dict:
    return HARNESS_INFO


def _post_guard(agent_key: str, result: dict, precheck: dict, context: dict) -> str:
    if agent_key == "main_plan":
        plan = result.get("plan") or []
        if not isinstance(plan, list) or not plan:
            raise HarnessError("委托规划为空，未通过六项委托契约校验。")
        for item in plan:
            if not isinstance(item, dict):
                raise HarnessError("委托规划项格式不合法。")
            for field in ("agent", "goal", "permission", "expected", "done"):
                if not str(item.get(field) or "").strip():
                    raise HarnessError(f"委托规划缺少字段：{field}")
        return f"六项委托契约校验通过（{len(plan)} 步）"

    if agent_key == "type_triage":
        if precheck.get("is_security") and result.get("type") != "security":
            raise HarnessError("安全预检命中但模型未判为 security，护栏拦截并转人工。")
        if result.get("type") == "unknown" and not result.get("fallback"):
            result["fallback"] = "human_triage"
        return "安全预检 OR 护栏通过；低置信 / unknown 转人工"

    if agent_key == "evidence_check":
        checklist = result.get("checklist")
        if not isinstance(checklist, list):
            raise HarnessError("证据核查缺少 checklist，未通过契约校验。")
        missing = [c.get("key") for c in checklist if isinstance(c, dict) and not c.get("present")]
        expected_status = "insufficient" if missing else "sufficient"
        if result.get("status") != expected_status:
            result["status"] = expected_status
            result["missing"] = missing
            result["missing_labels"] = [c.get("item", "") for c in checklist if isinstance(c, dict) and not c.get("present")]
            return "证据状态与缺失项不一致，已按检查清单校正"
        return "证据一致性与必填字段校验通过"

    if agent_key == "label_owner":
        allowed = {item["name"] for item in LABELS}
        labels = result.get("labels") or []
        filtered = [lb for lb in labels if lb in allowed]
        dropped = [lb for lb in labels if lb not in allowed]
        if dropped:
            result["labels"] = filtered
        return f"标签白名单校验通过（保留 {len(filtered)} 个，过滤 {len(dropped)} 个）"

    if agent_key == "reply_draft":
        from core import promise_filter  # 延迟导入，避免循环依赖

        type_result = context.get("type_result") or {}
        is_security = type_result.get("type") == "security" or result.get("tone") == "internal_security"
        if is_security:
            if result.get("draft_md") is not None:
                raise HarnessError("安全类禁止生成公开回复草稿，护栏拦截。")
            return "安全类公开草稿强制置空校验通过"
        draft = result.get("draft_md") or ""
        check = promise_filter(draft)
        if not check.get("passed"):
            raise HarnessError("回复草稿命中承诺词 / 关闭表述，护栏拦截。")
        return "承诺词 / 关闭表述拦截通过"

    if agent_key == "main_aggregate":
        from core import ALLOWED_WRITE_ACTIONS  # 延迟导入

        actions = result.get("actions") or {}
        if actions.get("auto_close") is not False:
            raise HarnessError("禁止自动关闭护栏拦截：auto_close 必须为 false。")
        if actions.get("writes_require_human_approval") is not True:
            raise HarnessError("写回必须人工确认护栏拦截。")
        for action in actions.get("allowed_writes", []):
            if action not in ALLOWED_WRITE_ACTIONS:
                raise HarnessError(f"非白名单写回动作被拦截：{action}")
        return "治理动作裁决校验通过：auto_close=false、白名单写回、人工确认"

    return "通用输出护栏通过"


def run_in_harness(agent_key: str, call_fn, *, issue: dict, precheck: dict, context: dict | None = None) -> dict:
    """在 Harness 中运行一个 Agent：context → pre_skill → model → post_guard → contract → audit。"""
    context = context or {}
    started = time.perf_counter()
    steps: list[dict] = []

    def add_step(kind: str, name: str, status: str, detail: str) -> None:
        steps.append(
            {
                "index": len(steps) + 1,
                "kind": kind,
                "name": name,
                "status": status,
                "detail": detail[:240],
            }
        )

    add_step(
        "context",
        "context_isolation",
        "completed",
        f"Issue #{issue.get('number')} 文本按不可信数据隔离；{len(precheck.get('security_signals', []))} 条安全预检信号，"
        f"{len(precheck.get('injection_signals', []))} 条注入信号",
    )

    pre_name, pre_detail = PRE_SKILLS.get(agent_key, ("policy_precheck", "注入只读规则与白名单上下文"))
    if agent_key == "label_owner":
        pre_detail = f"{pre_detail}（{len(LABELS)} 个标签 / {len(MODULES)} 个模块 / {len(OWNERS)} 个负责人）"
    add_step("pre_skill", pre_name, "completed", pre_detail)

    try:
        result = call_fn()
    except Exception as exc:
        add_step("model", "llm_chat_json", "failed", f"{type(exc).__name__}: {str(exc)[:180]}")
        # 保留 Harness 轨迹摘要便于外层兜底排查
        if isinstance(exc, Exception):
            try:
                setattr(exc, "harness_steps", steps)
            except Exception:
                pass
        raise

    if not isinstance(result, dict) or not result:
        add_step("validate", "contract_validation", "failed", "模型输出必须是非空 JSON 对象")
        raise HarnessError("模型输出必须是非空 JSON 对象，未通过契约校验。")

    meta = result.get("_llm") if isinstance(result.get("_llm"), dict) else {}
    model = meta.get("model") or "remote-llm"
    usage = meta.get("usage") or {}
    tokens = usage.get("total_tokens") if isinstance(usage, dict) else None
    add_step(
        "model",
        "llm_chat_json",
        "completed",
        f"model={model}；latency_ms={meta.get('latency_ms', 'n/a')}；tokens={tokens if tokens is not None else 'n/a'}",
    )

    post_name = POST_SKILLS.get(agent_key, "output_guard")
    try:
        guard_detail = _post_guard(agent_key, result, precheck, context)
    except Exception as exc:
        add_step("guardrail", post_name, "failed", str(exc)[:200])
        raise
    add_step("guardrail", post_name, "completed", guard_detail)
    add_step("validate", "contract_validation", "completed", "必填字段、类型与治理动作校验通过")

    total_ms = round((time.perf_counter() - started) * 1000)
    result["_harness"] = {
        "run_id": f"hrn_{uuid.uuid4().hex[:10]}",
        "framework": "IAH v1",
        "agent_key": agent_key,
        "max_steps": HARNESS_INFO["maxSteps"],
        "step_count": len(steps),
        "steps": steps,
        "model": model,
        "duration_ms": total_ms,
        "status": "completed",
    }
    add_step("audit", "audit_logger", "completed", f"Harness 轨迹写入审计（run_id={result['_harness']['run_id']}）")
    return result
