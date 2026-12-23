# -*- coding: utf-8 -*-
"""IssuePilot 配置加载。

- 真实运行默认走远端大模型 API（OpenAI-compatible），不在本地部署模型；
- 只有显式设置 ISSUEPILOT_MODE=mock 时才使用确定性 Mock（自动化测试 / 离线演示）；
- API Key 只从本地 .env 或进程环境读取，不写入代码、不入库、不返回前端。
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT_DIR / ".env"


def _load_dotenv(path: Path = ENV_FILE) -> None:
    """极简 .env 加载器：不覆盖已有环境变量；不打印任何值。"""
    if not path.is_file():
        return
    try:
        for raw in path.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip()
            if not key:
                continue
            if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                value = value[1:-1]
            if key not in os.environ:
                os.environ[key] = value
    except OSError:
        # 读取 .env 失败不阻塞服务；后续若缺少配置会由 LLMClient 给出明确提示
        pass


_load_dotenv()


@dataclass(frozen=True)
class Settings:
    mode: str
    llm_base_url: str
    llm_api_key: str
    llm_model: str
    llm_timeout_seconds: float
    llm_temperature: float
    llm_max_tokens: int

    @property
    def llm_configured(self) -> bool:
        return bool(self.llm_base_url and self.llm_api_key and self.llm_model)

    def public_dict(self) -> dict:
        """可安全返回给前端的模型配置摘要（不包含 Key / 完整 Base URL）。"""
        return {
            "mode": self.mode,
            "configured": self.llm_configured if self.mode == "api" else True,
            "model": self.llm_model if self.mode == "api" else "deterministic-mock",
            "base_url_configured": bool(self.llm_base_url),
            "api_key_configured": bool(self.llm_api_key),
        }


def _read_float(name: str, default: float, minimum: float, maximum: float) -> float:
    try:
        value = float(os.getenv(name, str(default)))
    except ValueError:
        return default
    return max(minimum, min(maximum, value))


def _read_int(name: str, default: int, minimum: int, maximum: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError:
        return default
    return max(minimum, min(maximum, value))


def get_settings() -> Settings:
    load_dotenv_again()
    raw_mode = (os.getenv("ISSUEPILOT_MODE") or "api").strip().lower()
    mode = raw_mode if raw_mode in ("api", "mock") else "api"
    return Settings(
        mode=mode,
        llm_base_url=(os.getenv("LLM_BASE_URL") or "").strip().rstrip("/"),
        llm_api_key=(os.getenv("LLM_API_KEY") or "").strip(),
        llm_model=(os.getenv("LLM_MODEL") or "").strip(),
        llm_timeout_seconds=_read_float("LLM_TIMEOUT_SECONDS", 60.0, 5.0, 300.0),
        llm_temperature=_read_float("LLM_TEMPERATURE", 0.1, 0.0, 1.0),
        llm_max_tokens=_read_int("LLM_MAX_TOKENS", 1600, 128, 8192),
    )


def load_dotenv_again() -> None:
    """在进程启动后新写入 .env 时，允许重新读取（不覆盖已有环境变量）。"""
    _load_dotenv()
