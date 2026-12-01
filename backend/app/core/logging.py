"""Structured logging with correlation ID context and secret redaction."""

import contextvars
import json
import logging
import re
from datetime import datetime, timezone

correlation_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("correlation_id", default="-")

_SENSITIVE_PATTERN = re.compile(
    r"(password|secret|token|authorization|cookie|set-cookie|api_key)\s*[:=]\s*\S+",
    re.IGNORECASE,
)


def redact_sensitive(text: str) -> str:
    return _SENSITIVE_PATTERN.sub(lambda m: f"{m.group(1)}=[REDACTED]", text)


class StructuredJsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "level": record.levelname,
            "logger": record.name,
            "correlation_id": correlation_id_ctx.get("-"),
            "message": redact_sensitive(record.getMessage()),
        }
        if hasattr(record, "event"):
            payload["event"] = record.event
        if hasattr(record, "route"):
            payload["route"] = record.route
        if record.exc_info and record.levelno >= logging.ERROR:
            payload["exc_type"] = record.exc_info[0].__name__ if record.exc_info[0] else None
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    handler = logging.StreamHandler()
    handler.setFormatter(StructuredJsonFormatter())
    root_logger.handlers = [handler]


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
