"""
Provider-Based Financial Market Data & Centralized Freshness Architecture.
Retrieves verifiable public/open-attribution data (ECB Frankfurter, U.S. EIA / OECD via FRED,
ExchangeRate-API open feed) with persistent disk caching, strict provider refresh intervals,
and non-negotiable licensing enforcement for NSE, BSE, MCX, and FTSE benchmarks.
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
import csv
import io
import json
import logging
from pathlib import Path
import threading
import time
from typing import Any, Dict, List, Optional, Tuple
import urllib.request

logger = logging.getLogger("economic_pulse.market_providers")

CACHE_DIR = Path(__file__).resolve().parents[2] / "data_raw" / "market_cache"

_CACHE_LOCK = threading.Lock()
_FRED_FETCH_LOCK = threading.Lock()
_KEY_LOCKS: Dict[str, threading.Lock] = {}
_MEMORY_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_FAILURE_CACHE: Dict[str, Tuple[float, str]] = {}
_HOST_FAILURE_CACHE: Dict[str, Tuple[float, str]] = {}
_BACKGROUND_REFRESHES: set[str] = set()
_FAILURE_COOLDOWN_SECONDS = 300.0
_HOST_FAILURE_COOLDOWN_SECONDS = 300.0


def _get_key_lock(cache_key: str) -> threading.Lock:
    with _CACHE_LOCK:
        lk = _KEY_LOCKS.get(cache_key)
        if lk is None:
            lk = threading.Lock()
            _KEY_LOCKS[cache_key] = lk
        return lk


@dataclass(frozen=True)
class ProviderSeriesResult:
    source_id: str
    provider_name: str
    rate_type: str
    frequency: str
    unit: str
    refresh_interval_seconds: int
    license_status: str
    access_requirement: Optional[str]
    points: List[Tuple[str, float]]  # Sorted ascending (YYYY-MM-DD, float)
    retrieved_at: Optional[str]
    secondary_reference: Optional[Dict[str, Any]] = None
    fetch_error: Optional[str] = None


def _ensure_cache_dir() -> None:
    try:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        logger.warning("Unable to create market cache dir %s: %s", CACHE_DIR, exc)


def _read_disk_cache(cache_key: str) -> Optional[Dict[str, Any]]:
    path = CACHE_DIR / f"{cache_key}.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        logger.warning("Corrupt market cache %s: %s", path, exc)
        return None


def _write_disk_cache(cache_key: str, payload: Dict[str, Any]) -> None:
    _ensure_cache_dir()
    path = CACHE_DIR / f"{cache_key}.json"
    try:
        path.write_text(json.dumps(payload), encoding="utf-8")
    except OSError as exc:
        logger.warning("Unable to persist market cache %s: %s", path, exc)


def _http_get_text(url: str, timeout: float = 8.0) -> str:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "EconomicPulse/1.0 (Macroeconomic Research Platform)"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def _is_host_in_cooldown(host: Optional[str]) -> Optional[str]:
    if not host:
        return None
    now_ts = time.time()
    with _CACHE_LOCK:
        entry = _HOST_FAILURE_CACHE.get(host)
        if entry is not None and (now_ts - entry[0]) < _HOST_FAILURE_COOLDOWN_SECONDS:
            return entry[1]
    return None


def _record_host_failure(host: Optional[str], err_msg: str) -> None:
    if not host:
        return
    with _CACHE_LOCK:
        _HOST_FAILURE_CACHE[host] = (time.time(), err_msg)


def _clear_host_failure(host: Optional[str]) -> None:
    if not host:
        return
    with _CACHE_LOCK:
        _HOST_FAILURE_CACHE.pop(host, None)


def _schedule_background_refresh(
    cache_key: str,
    refresh_interval_seconds: int,
    fetcher: Any,
    upstream_host: Optional[str] = None,
) -> None:
    with _CACHE_LOCK:
        if cache_key in _BACKGROUND_REFRESHES:
            return
        _BACKGROUND_REFRESHES.add(cache_key)

    def _run() -> None:
        try:
            if _is_host_in_cooldown(upstream_host):
                return
            key_lock = _get_key_lock(cache_key)
            if not key_lock.acquire(blocking=False):
                return
            try:
                now_ts = time.time()
                fresh = fetcher()
                fresh["fetched_epoch"] = now_ts
                fresh["retrieved_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
                _write_disk_cache(cache_key, fresh)
                with _CACHE_LOCK:
                    _MEMORY_CACHE[cache_key] = (now_ts, fresh)
                    _FAILURE_CACHE.pop(cache_key, None)
                _clear_host_failure(upstream_host)
            except Exception as exc:
                err_msg = f"{type(exc).__name__}: {exc}"
                logger.warning("Background market refresh failed for %s (%s)", cache_key, err_msg)
                with _CACHE_LOCK:
                    _FAILURE_CACHE[cache_key] = (time.time(), err_msg)
                _record_host_failure(upstream_host, err_msg)
            finally:
                key_lock.release()
        finally:
            with _CACHE_LOCK:
                _BACKGROUND_REFRESHES.discard(cache_key)

    threading.Thread(target=_run, daemon=True, name=f"mkt-refresh-{cache_key}").start()


def _get_cached_or_fetch(
    cache_key: str,
    refresh_interval_seconds: int,
    fetcher: Any,
    upstream_host: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    now_ts = time.time()
    with _CACHE_LOCK:
        mem_entry = _MEMORY_CACHE.get(cache_key)
        if mem_entry is not None and (now_ts - mem_entry[0]) < refresh_interval_seconds:
            return mem_entry[1], None

    key_lock = _get_key_lock(cache_key)
    with key_lock:
        now_ts = time.time()
        with _CACHE_LOCK:
            mem_entry = _MEMORY_CACHE.get(cache_key)
            if mem_entry is not None and (now_ts - mem_entry[0]) < refresh_interval_seconds:
                return mem_entry[1], None

        disk_payload = _read_disk_cache(cache_key)
        if disk_payload and "fetched_epoch" in disk_payload:
            if (now_ts - float(disk_payload["fetched_epoch"])) < refresh_interval_seconds:
                with _CACHE_LOCK:
                    _MEMORY_CACHE[cache_key] = (float(disk_payload["fetched_epoch"]), disk_payload)
                return disk_payload, None

        # Stale-while-revalidate: if cached data already exists on disk, return it immediately
        # and refresh asynchronously in the background so slow/unreachable upstreams never block requests.
        if disk_payload is not None:
            with _CACHE_LOCK:
                _MEMORY_CACHE[cache_key] = (now_ts - refresh_interval_seconds + 120, disk_payload)
                fail_entry = _FAILURE_CACHE.get(cache_key)
                in_key_cooldown = fail_entry is not None and (now_ts - fail_entry[0]) < _FAILURE_COOLDOWN_SECONDS
            if not in_key_cooldown and not _is_host_in_cooldown(upstream_host):
                _schedule_background_refresh(cache_key, refresh_interval_seconds, fetcher, upstream_host)
            return disk_payload, None

        with _CACHE_LOCK:
            fail_entry = _FAILURE_CACHE.get(cache_key)
            if fail_entry is not None and (now_ts - fail_entry[0]) < _FAILURE_COOLDOWN_SECONDS:
                return None, fail_entry[1]

        host_err = _is_host_in_cooldown(upstream_host)
        if host_err is not None:
            return None, host_err

        try:
            fresh = fetcher()
            fresh["fetched_epoch"] = now_ts
            fresh["retrieved_at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            _write_disk_cache(cache_key, fresh)
            with _CACHE_LOCK:
                _MEMORY_CACHE[cache_key] = (now_ts, fresh)
                _FAILURE_CACHE.pop(cache_key, None)
            _clear_host_failure(upstream_host)
            return fresh, None
        except Exception as exc:
            err_msg = f"{type(exc).__name__}: {exc}"
            logger.warning("Market provider fetch failed for %s (%s)", cache_key, err_msg)
            with _CACHE_LOCK:
                _FAILURE_CACHE[cache_key] = (now_ts, err_msg)
            _record_host_failure(upstream_host, err_msg)
            return None, err_msg


def classify_freshness(
    observation_date_str: Optional[str],
    frequency: str,
    license_status: str,
) -> Tuple[str, str, str]:
    """
    Centralized deterministic freshness classifier.
    Returns (freshness_status, data_status_enum_val, human_note).
    """
    if license_status in {"COMMERCIAL_LICENSE_REQUIRED", "API_KEY_REQUIRED"}:
        return (
            "UNAVAILABLE",
            "SOURCE UNAVAILABLE",
            "Verified exchange/provider license or API credentials required.",
        )

    if not observation_date_str:
        return (
            "UNAVAILABLE",
            "SOURCE UNAVAILABLE",
            "No verified observation currently retrievable from upstream provider.",
        )

    try:
        obs_date = date.fromisoformat(observation_date_str[:10])
    except ValueError:
        return ("STALE", "STALE DATA", f"Unparseable observation timestamp '{observation_date_str}'.")

    today_utc = datetime.now(timezone.utc).date()
    age_days = (today_utc - obs_date).days

    if "Monthly" in frequency:
        if age_days <= 45:
            return (
                "HISTORICAL",
                "HISTORICAL DATA",
                f"Official monthly benchmark observed {obs_date.isoformat()} (daily live yield requires institutional CCIL / RBI access).",
            )
        return (
            "HISTORICAL",
            "HISTORICAL DATA",
            f"Latest official monthly release: {obs_date.isoformat()} (lag reflects official publication cadence).",
        )

    # Daily official fixes & EIA daily spot (published with settlement/weekly lag)
    if age_days <= 4:
        return (
            "DELAYED",
            "DELAYED DATA",
            f"Latest verified daily settlement ({obs_date.isoformat()}); published once per trading/business day (not streaming intraday tick).",
        )
    if age_days <= 14:
        return (
            "DELAYED",
            "HISTORICAL DATA",
            f"Latest verified settlement: {obs_date.isoformat()} ({age_days}d release lag from upstream official agency).",
        )
    return (
        "STALE",
        "STALE DATA",
        f"Cached observation dated {obs_date.isoformat()} is {age_days} days old; upstream feed refresh delayed.",
    )


class MarketDataProvider:
    """Fetches and caches verifiable market feeds across FX, EIA Crude, OECD Bond Yield, and FRED Globals."""

    @classmethod
    def fetch_usdinr(cls) -> ProviderSeriesResult:
        def _fetch_frankfurter() -> Dict[str, Any]:
            five_y_ago = (datetime.now(timezone.utc).date() - timedelta(days=365 * 5)).isoformat()
            raw_text = _http_get_text(
                f"https://api.frankfurter.dev/v1/{five_y_ago}..?base=USD&symbols=INR",
                timeout=12.0,
            )
            parsed = json.loads(raw_text)
            rates = parsed.get("rates") or {}
            pts: List[List[Any]] = []
            for d_str in sorted(rates.keys()):
                val = rates[d_str].get("INR")
                if val is not None:
                    pts.append([d_str, round(float(val), 4)])
            if not pts:
                raise ValueError("Frankfurter response contained zero USD/INR observations.")
            return {"points": pts}

        def _fetch_midmarket() -> Dict[str, Any]:
            raw_text = _http_get_text("https://open.er-api.com/v6/latest/USD", timeout=10.0)
            parsed = json.loads(raw_text)
            if parsed.get("result") != "success":
                raise ValueError("ExchangeRate-API did not return success.")
            inr_rate = (parsed.get("rates") or {}).get("INR")
            if inr_rate is None:
                raise ValueError("INR missing from ExchangeRate-API response.")
            return {
                "rate": round(float(inr_rate), 4),
                "observation_utc": parsed.get("time_last_update_utc"),
                "provider": "ExchangeRate-API (Open Commercial Mid-Market Indicative Feed)",
                "rate_type": "Indicative Mid-Market Snapshot (distinct from Official ECB & RBI/FBIL Reference Fixes)",
            }

        fx_payload, err = _get_cached_or_fetch("frankfurter_usdinr_5y", 1800, _fetch_frankfurter)
        mid_payload, _ = _get_cached_or_fetch("open_er_api_usdinr", 3600, _fetch_midmarket)

        pts = [(str(p[0]), float(p[1])) for p in (fx_payload or {}).get("points", [])]
        secondary = None
        if mid_payload and "rate" in mid_payload:
            secondary = {
                "provider": mid_payload.get("provider"),
                "rate": mid_payload.get("rate"),
                "rate_type": mid_payload.get("rate_type"),
                "observation_timestamp": mid_payload.get("observation_utc"),
                "retrieved_at": mid_payload.get("retrieved_at"),
            }

        return ProviderSeriesResult(
            source_id="ECB_FRANKFURTER",
            provider_name="European Central Bank (ECB Daily Reference Cross-Rate via Frankfurter)",
            rate_type="Official Daily Reference Cross-Rate (ECB EUR-base USD/INR Fix; distinct from RBI/FBIL Onshore Fix & Interbank Spot)",
            frequency="Daily (ECB Business Days ~16:00 CET)",
            unit="₹ per USD",
            refresh_interval_seconds=1800,
            license_status="OPEN_ATTRIBUTION (ECB Public Reference Data)",
            access_requirement="RBI/FBIL onshore 13:30 IST fix requires RBI DBIE / FBIL access (NON_COMMERCIAL_ONLY).",
            points=pts,
            retrieved_at=(fx_payload or {}).get("retrieved_at"),
            secondary_reference=secondary,
            fetch_error=err,
        )

    @classmethod
    def _fetch_fred_series(
        cls,
        *,
        series_id: str,
        cache_key: str,
        refresh_seconds: int,
        lookback_days: int = 365 * 5,
    ) -> Tuple[List[Tuple[str, float]], Optional[str], Optional[str]]:
        def _download() -> Dict[str, Any]:
            with _FRED_FETCH_LOCK:
                raw_csv = _http_get_text(
                    f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}",
                    timeout=5.0,
                )
                time.sleep(0.05)
            cutoff = (datetime.now(timezone.utc).date() - timedelta(days=lookback_days + 30)).isoformat()
            reader = csv.reader(io.StringIO(raw_csv))
            header = next(reader, None)
            if not header or len(header) < 2:
                raise ValueError(f"Malformed FRED CSV header for {series_id}.")
            pts: List[List[Any]] = []
            for row in reader:
                if len(row) < 2:
                    continue
                d_str, val_str = row[0].strip(), row[1].strip()
                if not d_str or val_str in {"", "."}:
                    continue
                if d_str < cutoff:
                    continue
                try:
                    pts.append([d_str, round(float(val_str), 4)])
                except ValueError:
                    continue
            if not pts:
                raise ValueError(f"No valid numeric rows returned by FRED for {series_id}.")
            return {"points": pts}

        payload, err = _get_cached_or_fetch(
            cache_key, refresh_seconds, _download, upstream_host="fred.stlouisfed.org"
        )
        pts = [(str(p[0]), float(p[1])) for p in (payload or {}).get("points", [])]
        return pts, (payload or {}).get("retrieved_at"), err

    @classmethod
    def fetch_brent_crude(cls) -> ProviderSeriesResult:
        pts, retrieved_at, err = cls._fetch_fred_series(
            series_id="DCOILBRENTEU",
            cache_key="fred_dcoilbrenteu_5y",
            refresh_seconds=3600,
        )
        return ProviderSeriesResult(
            source_id="FRED_EIA_DCOILBRENTEU",
            provider_name="U.S. Energy Information Administration (EIA) via St. Louis FRED",
            rate_type="Official Europe Brent Spot Price FOB (USD per Barrel)",
            frequency="Daily Settlement (Weekly EIA Release Schedule)",
            unit="USD per barrel",
            refresh_interval_seconds=3600,
            license_status="PUBLIC_DOMAIN (U.S. EIA via FRED Open Data)",
            access_requirement=None,
            points=pts,
            retrieved_at=retrieved_at,
            fetch_error=err,
        )

    @classmethod
    def fetch_india_gsec_10y(cls) -> ProviderSeriesResult:
        pts, retrieved_at, err = cls._fetch_fred_series(
            series_id="INDIRLTLT01STM",
            cache_key="fred_indirtlt01stm_5y",
            refresh_seconds=21600,
        )
        return ProviderSeriesResult(
            source_id="FRED_OECD_INDIRLTLT01STM",
            provider_name="OECD Main Economic Indicators (via St. Louis FRED)",
            rate_type="Monthly Benchmark 10-Year Indian Government Bond Yield (% p.a.)",
            frequency="Monthly (Average/Benchmark Yield)",
            unit="% p.a.",
            refresh_interval_seconds=21600,
            license_status="OPEN_ATTRIBUTION (OECD MEI via FRED)",
            access_requirement="Live daily secondary-market yields require CCIL / RBI NDS-OM institutional feed clearance.",
            points=pts,
            retrieved_at=retrieved_at,
            fetch_error=err,
        )

    @classmethod
    def fetch_global_benchmarks(cls) -> List[Dict[str, Any]]:
        specs = [
            {
                "name": "S&P 500 (US)",
                "series_id": "SP500",
                "cache_key": "fred_sp500",
                "region": "United States",
                "source": "S&P Dow Jones via FRED (SP500)",
            },
            {
                "name": "NASDAQ Composite (US)",
                "series_id": "NASDAQCOM",
                "cache_key": "fred_nasdaqcom",
                "region": "United States",
                "source": "Nasdaq via FRED (NASDAQCOM)",
            },
            {
                "name": "Nikkei 225 (Japan)",
                "series_id": "NIKKEI225",
                "cache_key": "fred_nikkei225",
                "region": "Japan / Asia-Pacific",
                "source": "Nikkei Inc. via FRED (NIKKEI225)",
            },
        ]
        def _build_one(s: Dict[str, str]) -> Dict[str, Any]:
            pts, ret_at, _ = cls._fetch_fred_series(
                series_id=s["series_id"],
                cache_key=s["cache_key"],
                refresh_seconds=3600,
                lookback_days=60,
            )
            if len(pts) >= 1:
                obs_date, val = pts[-1]
                chg_str = None
                if len(pts) >= 2 and pts[-2][1] != 0:
                    pct = ((val - pts[-2][1]) / pts[-2][1]) * 100.0
                    chg_str = f"{pct:+.2f}%"
                fresh_st, _, _ = classify_freshness(obs_date, "Daily", "OPEN_ATTRIBUTION")
                return {
                    "name": s["name"],
                    "value": f"{val:,.2f}",
                    "change": chg_str,
                    "region": s["region"],
                    "source": s["source"],
                    "observation_date": obs_date,
                    "retrieved_at": ret_at,
                    "freshness_status": fresh_st,
                    "license_note": None,
                    "pe": None,
                }
            return {
                "name": s["name"],
                "value": None,
                "change": None,
                "region": s["region"],
                "source": s["source"],
                "observation_date": None,
                "retrieved_at": ret_at,
                "freshness_status": "UNAVAILABLE",
                "license_note": "Upstream FRED benchmark temporarily unreachable.",
                "pe": None,
            }

        with ThreadPoolExecutor(max_workers=3) as pool:
            results = list(pool.map(_build_one, specs))

        # FTSE 100 has no unlicensed public daily feed on FRED/Frankfurter
        results.append(
            {
                "name": "FTSE 100 (UK)",
                "value": None,
                "change": None,
                "region": "Europe / UK",
                "source": "FTSE Russell",
                "observation_date": None,
                "retrieved_at": None,
                "freshness_status": "UNAVAILABLE",
                "license_note": "FTSE Russell commercial index license required.",
                "pe": None,
            }
        )
        return results
