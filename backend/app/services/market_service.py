"""
Financial Markets Service Layer.
Coordinates verifiable external data providers, centralized freshness classification,
honest license enforcement (NSE, BSE, MCX), real date-aligned history/comparisons,
and statistical correlation calculations (never synthetic curves).
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
import math
from typing import Any, Dict, List, Optional, Tuple
from fastapi import HTTPException

from app.schemas.markets import (
    CompareResponse,
    ComparisonSeries,
    DataStatus,
    DirectionEnum,
    EconomicTransmissionChannel,
    FreshnessStatus,
    GlobalBenchmark,
    HistoricalPoint,
    HistoryResponse,
    MarketFreshnessMetadata,
    MarketInstrument,
    MarketIntelligenceItem,
    MarketsOverviewResponse,
    ValuationMetrics,
)
from app.data.market_store import (
    MARKET_DISCLAIMER,
    MARKET_INSTRUMENTS_CATALOG,
    MARKET_INTELLIGENCE,
    TRANSMISSION_CHANNELS,
)
from app.services.market_providers import (
    MarketDataProvider,
    ProviderSeriesResult,
    classify_freshness,
)

ASSET_COLORS = {
    "nifty50": "#687747",
    "sensex": "#3E5C3B",
    "banknifty": "#8C6D23",
    "usdinr": "#3B6E8C",
    "gsec10y": "#8C4A2D",
    "gold": "#B67E26",
    "crude": "#5A6577",
}

ALLOWED_TIMEFRAMES = ["intraday", "1d", "1w", "1m", "3m", "6m", "1y", "5y"]

TIMEFRAME_DAYS = {
    "1w": 10,
    "1m": 32,
    "3m": 95,
    "6m": 185,
    "1y": 366,
    "5y": 365 * 5 + 10,
}


def _slice_points_for_timeframe(
    points: List[Tuple[str, float]],
    timeframe: str,
    frequency: str,
) -> Tuple[List[HistoricalPoint], Optional[str]]:
    if not points:
        return [], "No verified historical observations available from provider."

    tf = timeframe.lower().strip()
    is_monthly = "Monthly" in frequency

    if tf == "intraday":
        return [], (
            f"Intraday tick series unavailable: provider cadence is '{frequency}'. "
            "Economic Pulse never fabricates synthetic intraday curves."
        )

    if tf == "1d":
        if is_monthly:
            return [], (
                "1-Day breakdown is unavailable for a Monthly OECD benchmark series; "
                "select 3M, 6M, 1Y, or 5Y to inspect real verified monthly yields."
            )
        subset = points[-2:] if len(points) >= 2 else points[-1:]
        return [HistoricalPoint(period=d, value=v, date=d) for d, v in subset], None

    if tf == "1w" and is_monthly:
        return [], (
            "1-Week breakdown is unavailable for a Monthly OECD benchmark series; "
            "select 3M, 6M, 1Y, or 5Y to inspect real verified monthly yields."
        )

    days = TIMEFRAME_DAYS.get(tf, 32)
    latest_date = date.fromisoformat(points[-1][0][:10])
    cutoff_str = (latest_date - timedelta(days=days)).isoformat()
    filtered = [(d, v) for d, v in points if d >= cutoff_str]
    if not filtered:
        filtered = points[-12:]
    return [HistoricalPoint(period=d, value=v, date=d) for d, v in filtered], None


def _compute_52w_range(points: List[Tuple[str, float]]) -> Tuple[Optional[float], Optional[float]]:
    if not points:
        return None, None
    latest_d = date.fromisoformat(points[-1][0][:10])
    cutoff = (latest_d - timedelta(days=366)).isoformat()
    year_vals = [v for d, v in points if d >= cutoff]
    if not year_vals:
        year_vals = [v for _, v in points]
    return round(max(year_vals), 4), round(min(year_vals), 4)


def _fetch_provider_for_instrument(instrument_id: str) -> Optional[ProviderSeriesResult]:
    if instrument_id == "usdinr":
        return MarketDataProvider.fetch_usdinr()
    if instrument_id == "crude":
        return MarketDataProvider.fetch_brent_crude()
    if instrument_id == "gsec10y":
        return MarketDataProvider.fetch_india_gsec_10y()
    return None


def _build_instrument_from_catalog(
    instrument_id: str,
    timeframe: str = "1m",
) -> Tuple[MarketInstrument, Optional[str]]:
    meta = MARKET_INSTRUMENTS_CATALOG[instrument_id]
    provider_res = _fetch_provider_for_instrument(instrument_id)

    if provider_res is None:
        # Unlicensed exchange benchmark -> SOURCE UNAVAILABLE, zero synthetic numbers
        freshness = MarketFreshnessMetadata(
            source_id=meta["source_id"],
            provider_name=meta["data_source"],
            rate_type=meta["rate_type"],
            observation_timestamp=None,
            previous_observation_date=None,
            retrieved_at=None,
            frequency=meta["frequency"],
            unit=meta["unit"],
            refresh_interval_seconds=0,
            license_status=meta["license_status"],
            access_requirement=meta["access_requirement"],
            freshness_status=FreshnessStatus.UNAVAILABLE,
            freshness_note=meta["access_requirement"] or "Authorized source credentials required.",
        )
        inst = MarketInstrument(
            id=meta["id"],
            name=meta["name"],
            ticker=meta["ticker"],
            category=meta["category"],
            current_price=None,
            previous_close=None,
            unit=meta["unit"],
            change_points=None,
            change_percent=None,
            direction=DirectionEnum.FLAT,
            last_updated=None,
            data_source=meta["data_source"],
            data_status=DataStatus.UNAVAILABLE,
            data_status_label=f"SOURCE UNAVAILABLE — {meta['access_requirement']}",
            freshness=freshness,
            secondary_reference=None,
            macro_link=meta["macro_link"],
            valuation=ValuationMetrics(**meta.get("valuation", {})),
            layer2=meta["layer2"],
            layer3=meta["layer3"],
            historical=[],
        )
        return inst, meta["access_requirement"]

    pts = provider_res.points
    latest_date_str = pts[-1][0] if pts else None
    prev_date_str = pts[-2][0] if len(pts) >= 2 else None
    curr_val = round(pts[-1][1], 2) if pts else None
    prev_val = round(pts[-2][1], 2) if len(pts) >= 2 else None

    chg_pts: Optional[float] = None
    chg_pct: Optional[float] = None
    direction = DirectionEnum.FLAT
    if curr_val is not None and prev_val is not None:
        chg_pts = round(pts[-1][1] - pts[-2][1], 4)
        chg_pct = round(((pts[-1][1] - pts[-2][1]) / pts[-2][1]) * 100.0, 2) if pts[-2][1] != 0 else 0.0
        direction = (
            DirectionEnum.UP if chg_pts > 0 else (DirectionEnum.DOWN if chg_pts < 0 else DirectionEnum.FLAT)
        )

    fresh_enum_str, data_status_str, fresh_note = classify_freshness(
        latest_date_str, provider_res.frequency, provider_res.license_status
    )
    high_52, low_52 = _compute_52w_range(pts)
    val_dict = dict(meta.get("valuation", {}))
    if high_52 is not None:
        val_dict["high_52w"] = round(high_52, 2)
    if low_52 is not None:
        val_dict["low_52w"] = round(low_52, 2)
    if instrument_id == "gsec10y" and curr_val is not None:
        val_dict["yield_to_maturity"] = curr_val

    hist_pts, unavail_reason = _slice_points_for_timeframe(pts, timeframe, provider_res.frequency)

    freshness = MarketFreshnessMetadata(
        source_id=provider_res.source_id,
        provider_name=provider_res.provider_name,
        rate_type=provider_res.rate_type,
        observation_timestamp=latest_date_str,
        previous_observation_date=prev_date_str,
        retrieved_at=provider_res.retrieved_at,
        frequency=provider_res.frequency,
        unit=provider_res.unit,
        refresh_interval_seconds=provider_res.refresh_interval_seconds,
        license_status=provider_res.license_status,
        access_requirement=provider_res.access_requirement,
        freshness_status=FreshnessStatus(fresh_enum_str),
        freshness_note=fresh_note,
    )

    inst = MarketInstrument(
        id=meta["id"],
        name=meta["name"],
        ticker=meta["ticker"],
        category=meta["category"],
        current_price=curr_val,
        previous_close=prev_val,
        unit=meta["unit"],
        change_points=round(chg_pts, 2) if chg_pts is not None else None,
        change_percent=chg_pct,
        direction=direction,
        last_updated=latest_date_str,
        data_source=provider_res.provider_name,
        data_status=DataStatus(data_status_str),
        data_status_label=f"{data_status_str} — {fresh_note}",
        freshness=freshness,
        secondary_reference=provider_res.secondary_reference,
        macro_link=meta["macro_link"],
        valuation=ValuationMetrics(**val_dict),
        layer2=meta["layer2"],
        layer3=meta["layer3"],
        historical=hist_pts,
    )
    return inst, unavail_reason


class MarketService:
    @staticmethod
    def get_overview() -> MarketsOverviewResponse:
        inst_ids = list(MARKET_INSTRUMENTS_CATALOG.keys())
        with ThreadPoolExecutor(max_workers=6) as pool:
            inst_futures = {iid: pool.submit(_build_instrument_from_catalog, iid, "1m") for iid in inst_ids}
            gb_future = pool.submit(MarketDataProvider.fetch_global_benchmarks)
            instruments = [inst_futures[iid].result()[0] for iid in inst_ids]
            global_benchmarks = [GlobalBenchmark(**gb) for gb in gb_future.result()]

        freshness_summary: Dict[str, int] = {
            "LIVE": 0,
            "DELAYED": 0,
            "HISTORICAL": 0,
            "STALE": 0,
            "UNAVAILABLE": 0,
        }
        for inst in instruments:
            key = inst.freshness.freshness_status.value
            freshness_summary[key] = freshness_summary.get(key, 0) + 1

        return MarketsOverviewResponse(
            timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            status="success",
            data_disclaimer=MARKET_DISCLAIMER,
            freshness_summary=freshness_summary,
            instruments=instruments,
            global_benchmarks=global_benchmarks,
        )

    @staticmethod
    def get_by_category(category: str) -> List[MarketInstrument]:
        results: List[MarketInstrument] = []
        for inst_id, meta in MARKET_INSTRUMENTS_CATALOG.items():
            if meta["category"].lower() == category.lower():
                inst, _ = _build_instrument_from_catalog(inst_id, "1m")
                results.append(inst)
        return results

    @staticmethod
    def get_instrument(instrument_id: str) -> MarketInstrument:
        clean_id = instrument_id.lower().strip()
        if clean_id not in MARKET_INSTRUMENTS_CATALOG:
            raise HTTPException(
                status_code=404,
                detail=f"Financial instrument '{instrument_id}' not found. Available instruments: {list(MARKET_INSTRUMENTS_CATALOG.keys())}",
            )
        inst, _ = _build_instrument_from_catalog(clean_id, "1m")
        return inst

    @staticmethod
    def get_history(instrument_id: str, timeframe: str = "1m") -> HistoryResponse:
        clean_id = instrument_id.lower().strip()
        if clean_id not in MARKET_INSTRUMENTS_CATALOG:
            raise HTTPException(
                status_code=404,
                detail=f"Financial instrument '{instrument_id}' not found. Available instruments: {list(MARKET_INSTRUMENTS_CATALOG.keys())}",
            )

        clean_tf = timeframe.lower().strip()
        if clean_tf not in ALLOWED_TIMEFRAMES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid timeframe '{timeframe}'. Allowed: {ALLOWED_TIMEFRAMES}",
            )

        inst, unavail_reason = _build_instrument_from_catalog(clean_id, clean_tf)
        hist = inst.historical or []
        return HistoryResponse(
            instrument_id=inst.id,
            instrument_name=inst.name,
            ticker=inst.ticker,
            timeframe=clean_tf,
            unit=inst.unit or "",
            data_status=inst.data_status,
            data_status_label=inst.data_status_label,
            data_source=inst.data_source,
            last_updated=inst.last_updated,
            freshness=inst.freshness,
            unavailable_reason=unavail_reason if not hist else None,
            points_count=len(hist),
            history=hist,
        )

    @staticmethod
    def compare_instruments(instrument_ids: List[str], timeframe: str = "3m") -> CompareResponse:
        if len(instrument_ids) < 2:
            raise HTTPException(
                status_code=400,
                detail="At least 2 instruments are required for comparison.",
            )

        clean_tf = timeframe.lower().strip()
        if clean_tf not in ALLOWED_TIMEFRAMES:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid timeframe '{timeframe}'. Allowed: {ALLOWED_TIMEFRAMES}",
            )

        clean_ids = [i.lower().strip() for i in instrument_ids]
        histories: Dict[str, HistoryResponse] = {}
        unavailable: List[Dict[str, str]] = []

        for cid in clean_ids:
            if cid not in MARKET_INSTRUMENTS_CATALOG:
                raise HTTPException(
                    status_code=404,
                    detail=f"Instrument '{cid}' not found in benchmark universe.",
                )
            h_resp = MarketService.get_history(cid, clean_tf)
            if not h_resp.history:
                unavailable.append(
                    {
                        "instrument_id": cid,
                        "name": h_resp.instrument_name,
                        "reason": h_resp.unavailable_reason or h_resp.data_status_label,
                    }
                )
            else:
                histories[cid] = h_resp

        if len(histories) < 2:
            return CompareResponse(
                timeframe=clean_tf,
                compatible=False,
                instruments=clean_ids,
                series=[],
                combined_timeline=[],
                correlation=None,
                unavailable_instruments=unavailable,
                methodology_note=(
                    "At least 2 verified instruments with overlapping real observations are required for comparison; "
                    "unlicensed or mismatched-frequency series are excluded rather than fabricated."
                ),
            )

        # Align strictly on exact matching ISO dates (or YYYY-MM prefix if comparing Monthly vs Daily)
        freq_set = {histories[cid].freshness.frequency for cid in histories}
        use_monthly_key = any("Monthly" in f for f in freq_set)

        def _date_key(d_str: str) -> str:
            return d_str[:7] if use_monthly_key else d_str[:10]

        date_maps: Dict[str, Dict[str, float]] = {}
        for cid, h_resp in histories.items():
            dmap: Dict[str, float] = {}
            for pt in h_resp.history:
                k = _date_key(pt.date or pt.period)
                dmap[k] = pt.value  # latest within month if monthly alignment required
            date_maps[cid] = dmap

        common_keys = sorted(set.intersection(*(set(dm.keys()) for dm in date_maps.values())))
        if len(common_keys) < 2:
            return CompareResponse(
                timeframe=clean_tf,
                compatible=False,
                instruments=clean_ids,
                series=[],
                combined_timeline=[],
                correlation=None,
                unavailable_instruments=unavailable,
                methodology_note="Selected instruments share fewer than 2 overlapping verified dates in this timeframe.",
            )

        series_list: List[ComparisonSeries] = []
        for cid, h_resp in histories.items():
            base_v = date_maps[cid][common_keys[0]]
            latest_v = date_maps[cid][common_keys[-1]]
            pct_chg = round(((latest_v - base_v) / base_v) * 100.0, 2) if base_v != 0 else 0.0
            series_list.append(
                ComparisonSeries(
                    instrument_id=cid,
                    name=h_resp.instrument_name,
                    ticker=h_resp.ticker,
                    unit=h_resp.unit,
                    color=ASSET_COLORS.get(cid, "#687747"),
                    base_value=round(base_v, 4),
                    latest_value=round(latest_v, 4),
                    percent_change_over_period=pct_chg,
                    observation_start=common_keys[0],
                    observation_end=common_keys[-1],
                )
            )

        combined_timeline: List[Dict[str, Any]] = []
        for k in common_keys:
            row: Dict[str, Any] = {"period": k}
            for cid in histories.keys():
                v = date_maps[cid][k]
                b = date_maps[cid][common_keys[0]]
                row[f"{cid}_normalized"] = round((v / b) * 100.0, 2) if b != 0 else 100.0
                row[f"{cid}_pct_change"] = round(((v - b) / b) * 100.0, 2) if b != 0 else 0.0
                row[f"{cid}_raw"] = round(v, 4)
            combined_timeline.append(row)

        correlation_info: Optional[Dict[str, Any]] = None
        valid_ids = list(histories.keys())
        if len(valid_ids) == 2 and len(common_keys) >= 5:
            id1, id2 = valid_ids[0], valid_ids[1]
            vals1 = [date_maps[id1][k] for k in common_keys]
            vals2 = [date_maps[id2][k] for k in common_keys]
            n = len(vals1)
            mean1 = sum(vals1) / n
            mean2 = sum(vals2) / n
            num = sum((vals1[i] - mean1) * (vals2[i] - mean2) for i in range(n))
            den1 = math.sqrt(sum((vals1[i] - mean1) ** 2 for i in range(n)))
            den2 = math.sqrt(sum((vals2[i] - mean2) ** 2 for i in range(n)))
            r = round(num / (den1 * den2), 3) if den1 * den2 > 0 else 0.0
            direction = "positive" if r > 0.1 else ("negative" if r < -0.1 else "neutral")
            abs_r = abs(r)
            strength = "strong" if abs_r >= 0.7 else ("moderate" if abs_r >= 0.4 else "weak")
            correlation_info = {
                "pair": f"{histories[id1].instrument_name} vs {histories[id2].instrument_name}",
                "instrument_a": id1,
                "instrument_b": id2,
                "correlation_coefficient": r,
                "direction": direction,
                "strength": strength,
                "sample_periods": n,
                "timeframe": clean_tf,
                "macro_note": f"Real aligned Pearson r = {r} ({strength} {direction}) across {n} overlapping observations ({common_keys[0]} to {common_keys[-1]}).",
                "causation_warning": "Correlation describes statistical association, not causation. Shared exogenous macro drivers frequently move both assets concurrently.",
            }

        return CompareResponse(
            timeframe=clean_tf,
            compatible=True,
            instruments=clean_ids,
            series=series_list,
            combined_timeline=combined_timeline,
            correlation=correlation_info,
            unavailable_instruments=unavailable,
            methodology_note=(
                "Aligned strictly on overlapping verified observation dates and indexed to 100.0 at first common period."
                + (" (Aligned by YYYY-MM month because a monthly benchmark is included.)" if use_monthly_key else "")
            ),
        )

    @staticmethod
    def get_transmission_channels() -> List[EconomicTransmissionChannel]:
        return [EconomicTransmissionChannel(**ch) for ch in TRANSMISSION_CHANNELS]

    @staticmethod
    def get_market_intelligence() -> List[MarketIntelligenceItem]:
        return [MarketIntelligenceItem(**item) for item in MARKET_INTELLIGENCE]
