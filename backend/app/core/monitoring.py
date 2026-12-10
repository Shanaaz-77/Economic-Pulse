"""Phase 8.7 Lightweight In-Memory API Performance & Error Telemetry Collector."""

from __future__ import annotations

from collections import deque
from datetime import datetime, timezone
import threading
from typing import Any, Deque, Dict


class ApiMetricsCollector:
    """Thread-safe bounded sliding metrics tracker for API latency and HTTP error rates."""

    def __init__(self, max_samples: int = 1000) -> None:
        self._lock = threading.Lock()
        self._latencies_ms: Deque[float] = deque(maxlen=max_samples)
        self._total_requests: int = 0
        self._error_4xx: int = 0
        self._error_5xx: int = 0
        self._started_at: str = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    def record(self, *, status_code: int, duration_ms: float) -> None:
        with self._lock:
            self._total_requests += 1
            self._latencies_ms.append(float(duration_ms))
            if 400 <= status_code < 500:
                self._error_4xx += 1
            elif status_code >= 500:
                self._error_5xx += 1

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            lats = sorted(self._latencies_ms)
            n = len(lats)
            p50 = round(lats[int(0.50 * (n - 1))], 2) if n else 0.0
            p95 = round(lats[int(0.95 * (n - 1))], 2) if n else 0.0
            avg = round(sum(lats) / n, 2) if n else 0.0
            return {
                "started_at": self._started_at,
                "total_requests": self._total_requests,
                "error_4xx_count": self._error_4xx,
                "error_5xx_count": self._error_5xx,
                "latency_avg_ms": avg,
                "latency_p50_ms": p50,
                "latency_p95_ms": p95,
                "sample_window_size": n,
            }


api_metrics = ApiMetricsCollector()
