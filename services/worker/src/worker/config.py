"""Worker configuration, read from environment variables and validated at startup."""

from __future__ import annotations

import os
import socket
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlparse

LogFormat = Literal["json", "text"]
_LOG_LEVELS = ("CRITICAL", "ERROR", "WARNING", "INFO", "DEBUG")


class ConfigError(ValueError):
    """Raised when the environment is missing or has invalid settings."""


@dataclass(frozen=True)
class Settings:
    redis_url: str
    concurrency: int
    log_level: str
    log_format: LogFormat
    worker_name: str


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    """Builds Settings from the environment. Error messages never contain values."""
    source = os.environ if env is None else env
    problems: list[str] = []

    redis_url = source.get("REDIS_URL", "").strip()
    if not redis_url:
        problems.append("REDIS_URL: required")
    elif urlparse(redis_url).scheme not in ("redis", "rediss"):
        problems.append("REDIS_URL: must be a redis:// or rediss:// URL")

    concurrency = 1
    raw_concurrency = source.get("WORKER_CONCURRENCY", "1").strip()
    try:
        concurrency = int(raw_concurrency)
        if not 1 <= concurrency <= 16:
            raise ValueError
    except ValueError:
        problems.append("WORKER_CONCURRENCY: must be an integer from 1 to 16")

    log_level = source.get("LOG_LEVEL", "INFO").strip().upper()
    if log_level not in _LOG_LEVELS:
        problems.append(f"LOG_LEVEL: must be one of {', '.join(_LOG_LEVELS)}")

    log_format = source.get("LOG_FORMAT", "json").strip().lower()
    if log_format not in ("json", "text"):
        problems.append("LOG_FORMAT: must be json or text")

    worker_name = source.get("WORKER_NAME", "").strip() or socket.gethostname()

    if problems:
        raise ConfigError(
            "Invalid worker configuration:\n" + "\n".join(f"  - {p}" for p in problems)
        )

    return Settings(
        redis_url=redis_url,
        concurrency=concurrency,
        log_level=log_level,
        log_format="json" if log_format == "json" else "text",
        worker_name=worker_name,
    )
