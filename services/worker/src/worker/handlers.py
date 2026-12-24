"""Job handlers, looked up by job name.

Only the diagnostic `system.ping` job exists in this milestone. Video
processing handlers (FFmpeg, transcription, captions) arrive later.
"""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable, Mapping
from datetime import UTC, datetime
from typing import Any

from worker.queues import JOB_SYSTEM_PING

log = logging.getLogger(__name__)

JobResult = dict[str, Any]
Handler = Callable[[Mapping[str, Any], str], Awaitable[JobResult]]


class InvalidJobError(ValueError):
    """The job can never succeed (unknown name or bad payload): do not retry."""


def _parse_iso_datetime(value: object) -> datetime:
    if not isinstance(value, str):
        raise InvalidJobError("requestedAt must be an ISO-8601 string")
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise InvalidJobError("requestedAt must be an ISO-8601 string") from exc


async def handle_system_ping(data: Mapping[str, Any], worker_name: str) -> JobResult:
    allowed = {"requestedAt", "message"}
    unexpected = set(data) - allowed
    if unexpected:
        raise InvalidJobError(f"unexpected fields: {', '.join(sorted(unexpected))}")

    requested_at = _parse_iso_datetime(data.get("requestedAt"))
    message = data.get("message")
    if message is not None and (not isinstance(message, str) or len(message) > 200):
        raise InvalidJobError("message must be a string of at most 200 characters")

    return {
        "pong": True,
        "worker": worker_name,
        "requestedAt": requested_at.isoformat(),
        "processedAt": datetime.now(tz=UTC).isoformat(),
        "message": message,
    }


HANDLERS: dict[str, Handler] = {
    JOB_SYSTEM_PING: handle_system_ping,
}


async def dispatch(job_name: str, data: Any, worker_name: str) -> JobResult:
    handler = HANDLERS.get(job_name)
    if handler is None:
        raise InvalidJobError(f"no handler for job name {job_name!r}")
    if not isinstance(data, Mapping):
        raise InvalidJobError("job data must be an object")
    return await handler(data, worker_name)
