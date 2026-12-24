import pytest

from worker.config import ConfigError, load_settings


def test_defaults() -> None:
    settings = load_settings({"REDIS_URL": "redis://localhost:6379", "WORKER_NAME": "w1"})
    assert settings.concurrency == 1
    assert settings.log_level == "INFO"
    assert settings.log_format == "json"
    assert settings.worker_name == "w1"


def test_parses_values() -> None:
    settings = load_settings(
        {
            "REDIS_URL": "rediss://cache:6380/1",
            "WORKER_CONCURRENCY": "4",
            "LOG_LEVEL": "debug",
            "LOG_FORMAT": "TEXT",
        }
    )
    assert settings.concurrency == 4
    assert settings.log_level == "DEBUG"
    assert settings.log_format == "text"
    assert settings.worker_name  # falls back to the host name


def test_reports_every_problem() -> None:
    with pytest.raises(ConfigError) as exc:
        load_settings({"WORKER_CONCURRENCY": "0", "LOG_LEVEL": "loud", "LOG_FORMAT": "xml"})
    message = str(exc.value)
    for name in ("REDIS_URL", "WORKER_CONCURRENCY", "LOG_LEVEL", "LOG_FORMAT"):
        assert name in message


def test_rejects_non_redis_url_without_echoing_it() -> None:
    with pytest.raises(ConfigError) as exc:
        load_settings({"REDIS_URL": "http://user:s3cr3t@host"})
    assert "s3cr3t" not in str(exc.value)
