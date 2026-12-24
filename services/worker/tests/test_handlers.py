import pytest

from worker.handlers import InvalidJobError, dispatch
from worker.queues import JOB_SYSTEM_PING


async def test_system_ping_returns_pong() -> None:
    result = await dispatch(
        JOB_SYSTEM_PING, {"requestedAt": "2026-01-01T00:00:00.000Z", "message": "hi"}, "w1"
    )
    assert result["pong"] is True
    assert result["worker"] == "w1"
    assert result["message"] == "hi"
    assert result["requestedAt"].startswith("2026-01-01T00:00:00")


@pytest.mark.parametrize(
    "data",
    [
        {},
        {"requestedAt": "yesterday"},
        {"requestedAt": 123},
        {"requestedAt": "2026-01-01T00:00:00Z", "message": "x" * 201},
        {"requestedAt": "2026-01-01T00:00:00Z", "extra": True},
    ],
)
async def test_system_ping_rejects_bad_payloads(data: dict[str, object]) -> None:
    with pytest.raises(InvalidJobError):
        await dispatch(JOB_SYSTEM_PING, data, "w1")


async def test_unknown_job_names_are_rejected() -> None:
    with pytest.raises(InvalidJobError, match="no handler"):
        await dispatch("video.render", {}, "w1")


async def test_non_object_payloads_are_rejected() -> None:
    with pytest.raises(InvalidJobError, match="object"):
        await dispatch(JOB_SYSTEM_PING, ["not", "a", "dict"], "w1")
