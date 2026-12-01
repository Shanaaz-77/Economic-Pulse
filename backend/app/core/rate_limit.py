"""Sliding-window rate limiter for authentication and sensitive endpoints."""

from collections import deque
import threading
import time
from typing import Deque, Dict

from fastapi import status

from app.core.config import get_settings
from app.core.errors import AppError


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: Dict[str, Deque[float]] = {}

    def check(self, key: str, max_requests: int | None = None, window_seconds: int | None = None) -> None:
        settings = get_settings()
        limit = max_requests if max_requests is not None else settings.RATE_LIMIT_AUTH_MAX_REQUESTS
        window = window_seconds if window_seconds is not None else settings.RATE_LIMIT_WINDOW_SECONDS
        now = time.monotonic()
        cutoff = now - window

        with self._lock:
            dq = self._buckets.get(key)
            if dq is None:
                dq = deque()
                self._buckets[key] = dq

            while dq and dq[0] <= cutoff:
                dq.popleft()

            if len(dq) >= limit:
                retry_after = max(1, int(window - (now - dq[0])) + 1)
                raise AppError(
                    code="RATE_LIMITED",
                    message="Too many requests. Please wait before trying again.",
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={"Retry-After": str(retry_after)},
                )

            dq.append(now)

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


auth_rate_limiter = SlidingWindowRateLimiter()
