import json
import logging

from worker.logging_setup import JsonFormatter


def test_json_formatter_includes_extras() -> None:
    record = logging.makeLogRecord(
        {"name": "worker", "levelname": "INFO", "msg": "job %s", "args": ("done",), "job_id": "7"}
    )
    line = json.loads(JsonFormatter().format(record))
    assert line["msg"] == "job done"
    assert line["level"] == "info"
    assert line["logger"] == "worker"
    assert line["job_id"] == "7"
    assert "time" in line
