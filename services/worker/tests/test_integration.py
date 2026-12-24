"""End-to-end queue test against a real Redis.

Skipped unless INTEGRATION_TESTS=true. Uses REDIS_URL (default
redis://localhost:6379) and a separate, uniquely named queue so it never
touches real jobs.
"""

import asyncio
import os
import uuid
from datetime import UTC, datetime
from typing import Any

import pytest
from bullmq import Queue, Worker

from worker.config import load_settings
from worker.main import make_processor
from worker.queues import JOB_SYSTEM_PING

pytestmark = pytest.mark.skipif(
    os.environ.get("INTEGRATION_TESTS") != "true", reason="set INTEGRATION_TESTS=true"
)

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379")


async def test_ping_job_round_trip() -> None:
    queue_name = f"test-{uuid.uuid4().hex}"
    settings = load_settings({"REDIS_URL": REDIS_URL, "WORKER_NAME": "integration"})
    done: asyncio.Future[Any] = asyncio.get_running_loop().create_future()

    queue = Queue(queue_name, {"connection": REDIS_URL})
    worker = Worker(queue_name, make_processor(settings), {"connection": REDIS_URL})
    worker.on("completed", lambda job, result: done.done() or done.set_result(result))
    worker.on("failed", lambda job, err: done.done() or done.set_exception(RuntimeError(err)))
    try:
        await queue.add(JOB_SYSTEM_PING, {"requestedAt": datetime.now(tz=UTC).isoformat()})
        result = await asyncio.wait_for(done, timeout=15)
        assert result["pong"] is True
        assert result["worker"] == "integration"
    finally:
        await worker.close()
        await queue.obliterate({"force": True})
        await queue.close()
