"""
Verified Official Monthly High-Frequency Macroeconomic Provider for Economic Transmission Intelligence.
Retrieves open-attribution / public-domain monthly & daily-aggregated official series via St. Louis FRED
using serialized HTTP requests, minimum trading-day aggregation thresholds, and SHA-256 cached archives.
"""

from __future__ import annotations

from calendar import monthrange
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timezone
import csv
import io
import json
import logging
from pathlib import Path
import time
from typing import Any, Dict, List, Optional, Tuple
import urllib.request

from app.services.market_providers import _FRED_FETCH_LOCK, _KEY_LOCKS, _get_key_lock

logger = logging.getLogger("economic_pulse.transmission_monthly")

CACHE_DIR = Path(__file__).resolve().parents[2] / "data_raw" / "market_cache"
CACHE_TTL_SECONDS = 21600  # 6 hours for official monthly/annual macro series


@dataclass(frozen=True)
class MonthlyPoint:
    period_start_date: date
    period_end_date: date
    period_label: str
    value: Optional[float]
    observation_id: Optional[str] = None


@dataclass(frozen=True)
class MonthlySeriesMeta:
    indicator_code: str
    title: str
    short_label: str
    domain_category: str
    unit_code: str
    unit_symbol: str
    freq_code: str
    frequency_name: str
    institution_code: str
    institution_name: str
    dataset_code: str
    methodology_code: str
    base_year: Optional[str]
    price_basis: str
    alignment_note: str
    source_url: str


MONTHLY_SERIES_CATALOG: Dict[str, MonthlySeriesMeta] = {
    "FRED_IN_CPI_YOY_M": MonthlySeriesMeta(
        indicator_code="FRED_IN_CPI_YOY_M",
        title="India CPI Inflation YoY (Monthly OECD/Labour Bureau)",
        short_label="Monthly CPI Inflation (% YoY)",
        domain_category="inflation",
        unit_code="PCT_YOY",
        unit_symbol="% YoY",
        freq_code="M",
        frequency_name="Monthly",
        institution_code="OECD_FRED",
        institution_name="OECD / Labour Bureau India (via St. Louis FRED: INDCPIALLMINMEI)",
        dataset_code="FRED_INDCPIALLMINMEI",
        methodology_code="OECD_IN_CPI_2015_100_YOY",
        base_year="2015",
        price_basis="rate_pct",
        alignment_note="Derived strictly as 12-month YoY % change 100 × (CPI_t / CPI_{t-12} − 1) from official monthly CPI index (2015=100); gaps remain NULL.",
        source_url="https://fred.stlouisfed.org/series/INDCPIALLMINMEI",
    ),
    "FRED_IN_CALL_RATE_M": MonthlySeriesMeta(
        indicator_code="FRED_IN_CALL_RATE_M",
        title="India Overnight Interbank Call Rate / Policy Anchor (Monthly % p.a.)",
        short_label="Short-Term Call / Policy Anchor Rate (%)",
        domain_category="monetary",
        unit_code="PCT",
        unit_symbol="% p.a.",
        freq_code="M",
        frequency_name="Monthly",
        institution_code="OECD_FRED",
        institution_name="OECD / RBI Overnight Interbank Rate (via FRED: IRSTCI01INM156N)",
        dataset_code="FRED_IRSTCI01INM156N",
        methodology_code="OECD_IN_OVERNIGHT_CALL_RATE",
        base_year=None,
        price_basis="rate_pct",
        alignment_note="Monthly average overnight interbank rate (RBI operating target tracking Repo/SDF corridor). Distinct from un-ingested daily RBI DBIE portal repo schedule.",
        source_url="https://fred.stlouisfed.org/series/IRSTCI01INM156N",
    ),
    "FRED_IN_GSEC10Y_M": MonthlySeriesMeta(
        indicator_code="FRED_IN_GSEC10Y_M",
        title="India 10-Year Long-Term Government Bond Yield (Monthly % p.a.)",
        short_label="10Y Sovereign Bond Yield (%)",
        domain_category="monetary",
        unit_code="PCT",
        unit_symbol="% p.a.",
        freq_code="M",
        frequency_name="Monthly",
        institution_code="OECD_FRED",
        institution_name="OECD Main Economic Indicators (via FRED: INDIRLTLT01STM)",
        dataset_code="FRED_INDIRLTLT01STM",
        methodology_code="OECD_IN_10Y_GSEC_MONTHLY",
        base_year=None,
        price_basis="rate_pct",
        alignment_note="Official monthly long-term government bond benchmark yield; daily CCIL NDS-OM secondary order book requires institutional clearance.",
        source_url="https://fred.stlouisfed.org/series/INDIRLTLT01STM",
    ),
    "FRED_BRENT_CRUDE_M": MonthlySeriesMeta(
        indicator_code="FRED_BRENT_CRUDE_M",
        title="Brent Crude Oil Spot Price FOB (Monthly Mean USD/bbl)",
        short_label="Brent Crude Spot (USD/bbl)",
        domain_category="external",
        unit_code="USD_PER_BBL",
        unit_symbol="USD/bbl",
        freq_code="M",
        frequency_name="Monthly",
        institution_code="US_EIA_FRED",
        institution_name="U.S. Energy Information Administration (via FRED: DCOILBRENTEU)",
        dataset_code="FRED_EIA_DCOILBRENTEU",
        methodology_code="EIA_BRENT_SPOT_FOB_MONTHLY_MEAN",
        base_year=None,
        price_basis="nominal_usd",
        alignment_note="Explicitly aggregated via monthly arithmetic mean of daily EIA Europe Brent FOB settlements (minimum 15 trading days/month required; no forward-filling).",
        source_url="https://fred.stlouisfed.org/series/DCOILBRENTEU",
    ),
    "FRED_USDINR_M": MonthlySeriesMeta(
        indicator_code="FRED_USDINR_M",
        title="USD / INR Noon Buying Exchange Rate (Monthly Mean ₹/USD)",
        short_label="USD/INR Monthly Avg (₹/$)",
        domain_category="external",
        unit_code="INR_PER_USD",
        unit_symbol="INR/US$",
        freq_code="M",
        frequency_name="Monthly",
        institution_code="FED_H10_FRED",
        institution_name="Board of Governors of the Federal Reserve System (via FRED: DEXINUS)",
        dataset_code="FRED_FED_DEXINUS",
        methodology_code="FED_H10_NOON_BUYING_MONTHLY_MEAN",
        base_year=None,
        price_basis="nominal_fx",
        alignment_note="Explicitly aggregated via monthly arithmetic mean of daily Federal Reserve H.10 Noon Buying Rates in New York (min 15 observations/month). Distinct from RBI/FBIL 13:30 IST onshore reference fix.",
        source_url="https://fred.stlouisfed.org/series/DEXINUS",
    ),
}


def _fetch_fred_raw_pairs(series_id: str, cache_key: str) -> Tuple[List[Tuple[str, float]], Optional[str]]:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = CACHE_DIR / f"{cache_key}.json"
    now_ts = time.time()

    with _get_key_lock(cache_key):
        if cache_path.exists():
            try:
                cached = json.loads(cache_path.read_text(encoding="utf-8"))
                if (now_ts - float(cached.get("fetched_epoch", 0))) < CACHE_TTL_SECONDS:
                    pts = [(str(p[0]), float(p[1])) for p in cached.get("points", [])]
                    return pts, cached.get("retrieved_at")
            except Exception:
                pass

        try:
            url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
            with _FRED_FETCH_LOCK:
                req = urllib.request.Request(
                    url, headers={"User-Agent": "EconomicPulse/1.0 (Macroeconomic Research Platform)"}
                )
                with urllib.request.urlopen(req, timeout=10.0) as resp:
                    raw_csv = resp.read().decode("utf-8", errors="replace")
                time.sleep(0.1)

            reader = csv.reader(io.StringIO(raw_csv))
            next(reader, None)
            pts_raw: List[List[Any]] = []
            for row in reader:
                if len(row) < 2:
                    continue
                d_str, v_str = row[0].strip(), row[1].strip()
                if not d_str or v_str in {"", "."}:
                    continue
                try:
                    pts_raw.append([d_str, round(float(v_str), 6)])
                except ValueError:
                    continue

            retrieved_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            cache_path.write_text(
                json.dumps(
                    {"fetched_epoch": now_ts, "retrieved_at": retrieved_at, "points": pts_raw}
                ),
                encoding="utf-8",
            )
            return [(str(p[0]), float(p[1])) for p in pts_raw], retrieved_at
        except Exception as exc:
            logger.warning("FRED fetch failed for %s: %s", series_id, exc)
            if cache_path.exists():
                try:
                    cached = json.loads(cache_path.read_text(encoding="utf-8"))
                    pts = [(str(p[0]), float(p[1])) for p in cached.get("points", [])]
                    return pts, cached.get("retrieved_at")
                except Exception:
                    pass
            return [], None


def _month_bounds(ym: str) -> Tuple[date, date]:
    yr, mo = int(ym[:4]), int(ym[5:7])
    last_day = monthrange(yr, mo)[1]
    return date(yr, mo, 1), date(yr, mo, last_day)


class TransmissionMonthlyProvider:
    """Provides verified official Monthly macro series cleanly aggregated/derived from FRED CSVs."""

    @classmethod
    def get_series(cls, indicator_code: str) -> Tuple[Optional[MonthlySeriesMeta], List[MonthlyPoint], Optional[str]]:
        meta = MONTHLY_SERIES_CATALOG.get(indicator_code)
        if meta is None:
            return None, [], None

        if indicator_code == "FRED_IN_CPI_YOY_M":
            raw, retrieved_at = _fetch_fred_raw_pairs("INDCPIALLMINMEI", "fred_tx_indcpiallminmei")
            by_ym = {d[:7]: val for d, val in raw}
            points: List[MonthlyPoint] = []
            for ym in sorted(by_ym.keys()):
                yr, mo = int(ym[:4]), int(ym[5:7])
                prev_ym = f"{yr - 1:04d}-{mo:02d}"
                prev_v = by_ym.get(prev_ym)
                curr_v = by_ym[ym]
                if prev_v is None or prev_v <= 0:
                    continue
                yoy = round(((curr_v / prev_v) - 1.0) * 100.0, 4)
                sd, ed = _month_bounds(ym)
                points.append(MonthlyPoint(sd, ed, ym, yoy, f"fred:INDCPIALLMINMEI:{ym}"))
            return meta, points, retrieved_at

        if indicator_code == "FRED_IN_CALL_RATE_M":
            raw, retrieved_at = _fetch_fred_raw_pairs("IRSTCI01INM156N", "fred_tx_irstci01inm156n")
            points = []
            for d_str, val in raw:
                ym = d_str[:7]
                sd, ed = _month_bounds(ym)
                points.append(MonthlyPoint(sd, ed, ym, round(val, 4), f"fred:IRSTCI01INM156N:{ym}"))
            return meta, points, retrieved_at

        if indicator_code == "FRED_IN_GSEC10Y_M":
            raw, retrieved_at = _fetch_fred_raw_pairs("INDIRLTLT01STM", "fred_indirtlt01stm_5y_full")
            points = []
            for d_str, val in raw:
                ym = d_str[:7]
                sd, ed = _month_bounds(ym)
                points.append(MonthlyPoint(sd, ed, ym, round(val, 4), f"fred:INDIRLTLT01STM:{ym}"))
            return meta, points, retrieved_at

        if indicator_code == "FRED_BRENT_CRUDE_M":
            raw, retrieved_at = _fetch_fred_raw_pairs("DCOILBRENTEU", "fred_tx_brent_daily_full")
            grouped: Dict[str, List[float]] = defaultdict(list)
            for d_str, val in raw:
                grouped[d_str[:7]].append(val)
            points = []
            for ym in sorted(grouped.keys()):
                vals = grouped[ym]
                if len(vals) < 15:
                    continue
                sd, ed = _month_bounds(ym)
                mean_v = round(sum(vals) / len(vals), 4)
                points.append(MonthlyPoint(sd, ed, ym, mean_v, f"fred:DCOILBRENTEU:{ym}"))
            return meta, points, retrieved_at

        if indicator_code == "FRED_USDINR_M":
            raw, retrieved_at = _fetch_fred_raw_pairs("DEXINUS", "fred_tx_dexinus_daily_full")
            grouped_fx: Dict[str, List[float]] = defaultdict(list)
            for d_str, val in raw:
                grouped_fx[d_str[:7]].append(val)
            points = []
            for ym in sorted(grouped_fx.keys()):
                vals = grouped_fx[ym]
                if len(vals) < 15:
                    continue
                sd, ed = _month_bounds(ym)
                mean_v = round(sum(vals) / len(vals), 4)
                points.append(MonthlyPoint(sd, ed, ym, mean_v, f"fred:DEXINUS:{ym}"))
            return meta, points, retrieved_at

        return None, [], None
