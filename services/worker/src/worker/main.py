"""Worker entry point: consume the video-processing queue until stopped."""

from __future__ import annotations

import asyncio
import contextlib
import logging
import signal
import sys
from typing import Any

from bullmq import UnrecoverableError, Worker
from dotenv import load_dotenv

from worker.config import ConfigError, Settings, load_settings
from worker.handlers import InvalidJobError, JobResult, dispatch
from worker.logging_setup import configure_logging
from worker.queues import VIDEO_PROCESSING_QUEUE

log = logging.getLogger("worker")


def make_processor(settings: Settings) -> Any:
    async def process(job: Any, _token: str) -> JobResult:
        log.info("job started", extra={"job_id": job.id, "job_name": job.name})
        try:
            result = await dispatch(job.name, job.data, settings.worker_name)
        except InvalidJobError as exc:
            log.warning(
                "job rejected", extra={"job_id": job.id, "job_name": job.name, "reason": str(exc)}
            )
            # UnrecoverableError tells BullMQ not to retry.
            raise UnrecoverableError(str(exc)) from exc
        log.info("job completed", extra={"job_id": job.id, "job_name": job.name})
        return result

    return process


async def serve(settings: Settings, stop: asyncio.Event) -> None:
    worker = Worker(
        VIDEO_PROCESSING_QUEUE,
        make_processor(settings),
        {
            "connection": settings.redis_url,
            "concurrency": settings.concurrency,
            "name": settings.worker_name,
        },
    )
    worker.on(
        "failed",
        lambda job, err: log.error(
            "job failed", extra={"job_id": getattr(job, "id", None), "error": str(err)}
        ),
    )
    worker.on("error", lambda err, *_: log.error("worker error", extra={"error": str(err)}))
    log.info(
        "worker started",
        extra={"queue": VIDEO_PROCESSING_QUEUE, "concurrency": settings.concurrency},
    )
    try:
        await stop.wait()
    finally:
        log.info("worker stopping")
        await worker.close()
        log.info("worker stopped")


async def _main() -> None:
    load_dotenv()
    try:
        settings = load_settings()
    except ConfigError as exc:
        configure_logging("INFO", "text")
        log.critical(str(exc))
        sys.exit(1)

    configure_logging(settings.log_level, settings.log_format)

    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        # Not supported on Windows; Ctrl+C raises KeyboardInterrupt there instead.
        with contextlib.suppress(NotImplementedError):
            loop.add_signal_handler(sig, stop.set)

    await serve(settings, stop)


def run() -> None:
    with contextlib.suppress(KeyboardInterrupt):
        asyncio.run(_main())


if __name__ == "__main__":
    run()
