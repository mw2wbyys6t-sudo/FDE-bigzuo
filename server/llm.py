# -*- coding: utf-8 -*-
"""远端大模型客户端（OpenAI-compatible Chat Completions）。

设计要点：
- 大模型调用只走远端 HTTP API，不在本地加载模型；
- 支持 DeepSeek / 通义 compatible-mode / 火山方舟 / OpenAI 等 OpenAI-compatible 网关；
- API Key 只放在 Authorization 头里，不写日志、不返回前端；
- 输出必须是 JSON，解析失败 / 超时 / 鉴权失败都抛出明确异常，由编排层降级人工。
"""

from __future__ import annotations

import json
import re
import time
from typing import Any

import httpx

from config import Settings


class LLMNotConfiguredError(RuntimeError):
    """未配置远端大模型（缺少 BASE_URL / API_KEY / MODEL）。"""


class LLMError(RuntimeError):
    """远端大模型调用失败或输出不符合契约。"""


class LLMClient:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def configured(self) -> bool:
        return self.settings.llm_configured

    def _chat_url(self) -> str:
        base = self.settings.llm_base_url.rstrip("/")
        if base.endswith("/chat/completions"):
            return base
        return f"{base}/chat/completions"

    def _ensure_configured(self) -> None:
        if self.settings.mode != "api":
            raise LLMNotConfiguredError("当前为 Mock 测试模式，未启用远端大模型调用。")
        if not self.configured:
            raise LLMNotConfiguredError(
                "未配置远端大模型 API：请在本地 .env 中设置 LLM_BASE_URL、LLM_API_KEY、LLM_MODEL（参考 .env.example）。"
                "系统不会在本地加载模型，也不会静默改用规则替身；离线测试请显式设置 ISSUEPILOT_MODE=mock。"
            )

    def chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        max_tokens: int | None = None,
        temperature: float | None = None,
    ) -> tuple[dict[str, Any], dict[str, Any]]:
        """调用远端 Chat Completions，返回 (解析后的 JSON, 元数据)。"""
        self._ensure_configured()

        url = self._chat_url()
        headers = {
            "Authorization": f"Bearer {self.settings.llm_api_key}",
            "Content-Type": "application/json",
        }
        payload: dict[str, Any] = {
            "model": self.settings.llm_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": self.settings.llm_temperature if temperature is None else temperature,
            "max_tokens": max_tokens or self.settings.llm_max_tokens,
            "stream": False,
            "response_format": {"type": "json_object"},
        }

        last_error: Exception | None = None
        json_mode = True
        for attempt in range(2):
            started = time.perf_counter()
            try:
                with httpx.Client(timeout=httpx.Timeout(self.settings.llm_timeout_seconds)) as client:
                    resp = client.post(url, headers=headers, json=payload)
            except httpx.TimeoutException as exc:
                last_error = LLMError("远端大模型请求超时，已按兜底处理。")
                if attempt == 0:
                    time.sleep(0.6)
                    continue
                raise last_error from exc
            except httpx.HTTPError as exc:
                last_error = LLMError("远端大模型网络请求失败，已按兜底处理。")
                if attempt == 0:
                    time.sleep(0.8)
                    continue
                raise last_error from exc

            latency_ms = round((time.perf_counter() - started) * 1000)

            if resp.status_code == 400 and json_mode and "response_format" in resp.text.lower():
                # 部分 OpenAI-compatible 网关不支持 response_format，去掉后再试一次
                json_mode = False
                payload.pop("response_format", None)
                continue
            if resp.status_code in (401, 403):
                raise LLMError("远端大模型鉴权失败，请检查 .env 中的 LLM_API_KEY 是否正确。")
            if resp.status_code == 404:
                raise LLMError("远端大模型端点不存在，请检查 .env 中的 LLM_BASE_URL 与 LLM_MODEL。")
            if resp.status_code == 429 or resp.status_code >= 500:
                last_error = LLMError(f"远端大模型暂不可用（HTTP {resp.status_code}），已按兜底处理。")
                if attempt == 0:
                    time.sleep(0.9)
                    continue
                raise last_error
            if resp.status_code >= 400:
                detail = resp.text[:200].replace("\n", " ")
                raise LLMError(f"远端大模型返回错误（HTTP {resp.status_code}）：{detail}")

            try:
                body = resp.json()
            except ValueError as exc:
                raise LLMError("远端大模型返回内容不是合法 JSON 响应。") from exc

            choices = body.get("choices") or []
            if not choices:
                raise LLMError("远端大模型响应缺少 choices。")
            message = choices[0].get("message") or {}
            content = message.get("content")
            if isinstance(content, list):
                # 某些网关把 content 返回为分段数组
                content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
            if not isinstance(content, str) or not content.strip():
                raise LLMError("远端大模型返回了空内容。")

            parsed = _extract_json(content)
            meta = {
                "provider": "openai-compatible",
                "model": body.get("model") or self.settings.llm_model,
                "latency_ms": latency_ms,
                "usage": body.get("usage") or {},
            }
            return parsed, meta

        raise last_error or LLMError("远端大模型调用失败。")


def _extract_json(content: str) -> dict[str, Any]:
    text = content.strip()
    # 去掉 markdown 代码围栏
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.S | re.I)
    if fence:
        text = fence.group(1).strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start < 0 or end <= start:
            raise LLMError("大模型输出不是合法 JSON，无法通过契约校验。")
        try:
            data = json.loads(text[start : end + 1])
        except json.JSONDecodeError as exc:
            raise LLMError("大模型输出不是合法 JSON，无法通过契约校验。") from exc
    if not isinstance(data, dict):
        raise LLMError("大模型输出必须是 JSON 对象，无法通过契约校验。")
    return data
