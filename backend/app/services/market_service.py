"""
Financial Markets Service Layer.
Encapsulates business logic for market data aggregation, historical time-series generation,
normalized multi-asset comparison, and statistical correlation calculation.
"""

from typing import List, Dict, Any, Optional
import math
from datetime import datetime, timezone
from fastapi import HTTPException

from app.schemas.markets import (
    DataStatus,
    TimeFrame,
    HistoricalPoint,
    MarketInstrument,
    MarketsOverviewResponse,
    HistoryResponse,
    CompareResponse,
    ComparisonSeries,
    EconomicTransmissionChannel,
    MarketIntelligenceItem
)
from app.data.market_store import (
    MARKET_INSTRUMENTS_DATA,
    GLOBAL_BENCHMARKS,
    TRANSMISSION_CHANNELS,
    MARKET_INTELLIGENCE,
    DEMO_DISCLAIMER
)

# Reference historical multipliers per instrument and timeframe (relative to current price = 1.00)
# Designed around macroeconomic reality (e.g. NIFTY grew from ~14,000 in 2021 to ~24,850 in 2026)
TIMEFRAME_PROFILE = {
    "nifty50": {
        "intraday": [
            ("09:15", 0.994), ("09:45", 0.996), ("10:15", 0.998), ("10:45", 0.995),
            ("11:15", 0.997), ("11:45", 0.999), ("12:15", 0.998), ("12:45", 1.001),
            ("13:15", 1.003), ("13:45", 1.002), ("14:15", 1.004), ("14:45", 1.002),
            ("15:15", 0.999), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 0.994), ("10:00", 0.996), ("11:00", 0.998), ("12:00", 0.997),
            ("13:00", 1.002), ("14:00", 1.004), ("15:00", 1.001), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 0.992), ("5D ago", 0.995), ("4D ago", 0.991),
            ("3D ago", 0.996), ("2D ago", 0.998), ("Yesterday", 0.994), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 0.975), ("Day 5", 0.978), ("Day 9", 0.982), ("Day 13", 0.979),
            ("Day 17", 0.988), ("Day 21", 0.992), ("Day 25", 0.995), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 0.952), ("10W ago", 0.958), ("8W ago", 0.965), ("6W ago", 0.972),
            ("4W ago", 0.983), ("2W ago", 0.991), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 0.910), ("20W ago", 0.925), ("16W ago", 0.940), ("12W ago", 0.955),
            ("8W ago", 0.970), ("4W ago", 0.988), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 0.810), ("10M ago", 0.840), ("8M ago", 0.875), ("6M ago", 0.915),
            ("4M ago", 0.945), ("2M ago", 0.980), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.585), ("2022", 0.710), ("2023", 0.785),
            ("2024", 0.880), ("2025", 0.950), ("Current", 1.000)
        ]
    },
    "sensex": {
        "intraday": [
            ("09:15", 0.995), ("09:45", 0.996), ("10:15", 0.997), ("10:45", 0.995),
            ("11:15", 0.998), ("11:45", 0.999), ("12:15", 0.997), ("12:45", 1.001),
            ("13:15", 1.002), ("13:45", 1.001), ("14:15", 1.003), ("14:45", 1.001),
            ("15:15", 0.999), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 0.995), ("10:00", 0.997), ("11:00", 0.998), ("12:00", 0.997),
            ("13:00", 1.001), ("14:00", 1.003), ("15:00", 1.001), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 0.993), ("5D ago", 0.994), ("4D ago", 0.990),
            ("3D ago", 0.995), ("2D ago", 0.997), ("Yesterday", 0.995), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 0.978), ("Day 5", 0.980), ("Day 9", 0.984), ("Day 13", 0.981),
            ("Day 17", 0.989), ("Day 21", 0.993), ("Day 25", 0.996), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 0.955), ("10W ago", 0.960), ("8W ago", 0.967), ("6W ago", 0.974),
            ("4W ago", 0.985), ("2W ago", 0.992), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 0.915), ("20W ago", 0.928), ("16W ago", 0.942), ("12W ago", 0.958),
            ("8W ago", 0.972), ("4W ago", 0.989), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 0.815), ("10M ago", 0.845), ("8M ago", 0.878), ("6M ago", 0.918),
            ("4M ago", 0.948), ("2M ago", 0.982), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.590), ("2022", 0.715), ("2023", 0.790),
            ("2024", 0.885), ("2025", 0.955), ("Current", 1.000)
        ]
    },
    "banknifty": {
        "intraday": [
            ("09:15", 0.993), ("09:45", 0.995), ("10:15", 0.997), ("10:45", 0.994),
            ("11:15", 0.996), ("11:45", 0.998), ("12:15", 0.997), ("12:45", 1.002),
            ("13:15", 1.004), ("13:45", 1.003), ("14:15", 1.005), ("14:45", 1.002),
            ("15:15", 0.999), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 0.993), ("10:00", 0.996), ("11:00", 0.998), ("12:00", 0.996),
            ("13:00", 1.002), ("14:00", 1.005), ("15:00", 1.001), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 0.990), ("5D ago", 0.994), ("4D ago", 0.988),
            ("3D ago", 0.995), ("2D ago", 0.998), ("Yesterday", 0.994), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 0.970), ("Day 5", 0.975), ("Day 9", 0.980), ("Day 13", 0.976),
            ("Day 17", 0.987), ("Day 21", 0.991), ("Day 25", 0.994), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 0.948), ("10W ago", 0.955), ("8W ago", 0.963), ("6W ago", 0.971),
            ("4W ago", 0.982), ("2W ago", 0.990), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 0.902), ("20W ago", 0.920), ("16W ago", 0.938), ("12W ago", 0.952),
            ("8W ago", 0.968), ("4W ago", 0.985), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 0.795), ("10M ago", 0.830), ("8M ago", 0.865), ("6M ago", 0.905),
            ("4M ago", 0.940), ("2M ago", 0.975), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.550), ("2022", 0.680), ("2023", 0.760),
            ("2024", 0.860), ("2025", 0.940), ("Current", 1.000)
        ]
    },
    "usdinr": {
        "intraday": [
            ("09:15", 1.001), ("09:45", 1.001), ("10:15", 1.000), ("10:45", 1.000),
            ("11:15", 0.999), ("11:45", 1.000), ("12:15", 1.000), ("12:45", 0.999),
            ("13:15", 0.999), ("13:45", 1.000), ("14:15", 1.000), ("14:45", 1.000),
            ("15:15", 1.000), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 1.001), ("10:00", 1.001), ("11:00", 1.000), ("12:00", 1.000),
            ("13:00", 0.999), ("14:00", 1.000), ("15:00", 1.000), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 1.002), ("5D ago", 1.001), ("4D ago", 1.001),
            ("3D ago", 1.000), ("2D ago", 1.000), ("Yesterday", 1.000), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 1.003), ("Day 5", 1.002), ("Day 9", 1.001), ("Day 13", 1.001),
            ("Day 17", 1.000), ("Day 21", 1.000), ("Day 25", 1.000), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 0.996), ("10W ago", 0.997), ("8W ago", 0.998), ("6W ago", 0.999),
            ("4W ago", 1.000), ("2W ago", 1.000), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 0.993), ("20W ago", 0.994), ("16W ago", 0.996), ("12W ago", 0.997),
            ("8W ago", 0.998), ("4W ago", 0.999), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 0.988), ("10M ago", 0.990), ("8M ago", 0.992), ("6M ago", 0.994),
            ("4M ago", 0.996), ("2M ago", 0.998), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.875), ("2022", 0.925), ("2023", 0.965),
            ("2024", 0.985), ("2025", 0.995), ("Current", 1.000)
        ]
    },
    "gsec10y": {
        "intraday": [
            ("09:15", 1.004), ("09:45", 1.003), ("10:15", 1.002), ("10:45", 1.002),
            ("11:15", 1.001), ("11:45", 1.001), ("12:15", 1.000), ("12:45", 1.001),
            ("13:15", 1.000), ("13:45", 1.000), ("14:15", 1.001), ("14:45", 1.000),
            ("15:15", 1.000), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 1.004), ("10:00", 1.003), ("11:00", 1.002), ("12:00", 1.001),
            ("13:00", 1.000), ("14:00", 1.001), ("15:00", 1.000), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 1.006), ("5D ago", 1.005), ("4D ago", 1.004),
            ("3D ago", 1.003), ("2D ago", 1.002), ("Yesterday", 1.001), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 1.012), ("Day 5", 1.010), ("Day 9", 1.008), ("Day 13", 1.006),
            ("Day 17", 1.004), ("Day 21", 1.003), ("Day 25", 1.001), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 1.025), ("10W ago", 1.020), ("8W ago", 1.016), ("6W ago", 1.012),
            ("4W ago", 1.008), ("2W ago", 1.003), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 1.042), ("20W ago", 1.036), ("16W ago", 1.028), ("12W ago", 1.020),
            ("8W ago", 1.014), ("4W ago", 1.006), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 1.060), ("10M ago", 1.050), ("8M ago", 1.040), ("6M ago", 1.030),
            ("4M ago", 1.020), ("2M ago", 1.010), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.905), ("2022", 1.075), ("2023", 1.050),
            ("2024", 1.035), ("2025", 1.015), ("Current", 1.000)
        ]
    },
    "gold": {
        "intraday": [
            ("09:15", 0.997), ("09:45", 0.998), ("10:15", 0.998), ("10:45", 0.999),
            ("11:15", 0.999), ("11:45", 1.000), ("12:15", 1.001), ("12:45", 1.001),
            ("13:15", 1.002), ("13:45", 1.001), ("14:15", 1.000), ("14:45", 1.001),
            ("15:15", 1.000), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 0.997), ("10:00", 0.998), ("11:00", 0.999), ("12:00", 1.000),
            ("13:00", 1.002), ("14:00", 1.001), ("15:00", 1.000), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 0.994), ("5D ago", 0.995), ("4D ago", 0.997),
            ("3D ago", 0.998), ("2D ago", 0.999), ("Yesterday", 0.998), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 0.982), ("Day 5", 0.985), ("Day 9", 0.988), ("Day 13", 0.990),
            ("Day 17", 0.993), ("Day 21", 0.996), ("Day 25", 0.998), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 0.952), ("10W ago", 0.959), ("8W ago", 0.968), ("6W ago", 0.976),
            ("4W ago", 0.985), ("2W ago", 0.993), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 0.908), ("20W ago", 0.922), ("16W ago", 0.938), ("12W ago", 0.955),
            ("8W ago", 0.972), ("4W ago", 0.988), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 0.812), ("10M ago", 0.842), ("8M ago", 0.875), ("6M ago", 0.912),
            ("4M ago", 0.945), ("2M ago", 0.978), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.635), ("2022", 0.690), ("2023", 0.775),
            ("2024", 0.870), ("2025", 0.945), ("Current", 1.000)
        ]
    },
    "crude": {
        "intraday": [
            ("09:15", 0.988), ("09:45", 0.991), ("10:15", 0.993), ("10:45", 0.992),
            ("11:15", 0.995), ("11:45", 0.998), ("12:15", 0.997), ("12:45", 1.002),
            ("13:15", 1.005), ("13:45", 1.004), ("14:15", 1.002), ("14:45", 1.001),
            ("15:15", 1.000), ("15:30", 1.000)
        ],
        "1d": [
            ("09:15", 0.988), ("10:00", 0.992), ("11:00", 0.995), ("12:00", 0.997),
            ("13:00", 1.005), ("14:00", 1.003), ("15:00", 1.001), ("15:30", 1.000)
        ],
        "1w": [
            ("6D ago", 0.982), ("5D ago", 0.986), ("4D ago", 0.990),
            ("3D ago", 0.994), ("2D ago", 0.998), ("Yesterday", 0.992), ("Today", 1.000)
        ],
        "1m": [
            ("Day 1", 1.031), ("Day 5", 1.025), ("Day 9", 1.018), ("Day 13", 1.012),
            ("Day 17", 1.008), ("Day 21", 1.004), ("Day 25", 0.995), ("Current", 1.000)
        ],
        "3m": [
            ("12W ago", 1.094), ("10W ago", 1.078), ("8W ago", 1.060), ("6W ago", 1.042),
            ("4W ago", 1.025), ("2W ago", 1.010), ("Current", 1.000)
        ],
        "6m": [
            ("24W ago", 1.164), ("20W ago", 1.140), ("16W ago", 1.110), ("12W ago", 1.080),
            ("8W ago", 1.050), ("4W ago", 1.020), ("Current", 1.000)
        ],
        "1y": [
            ("12M ago", 1.192), ("10M ago", 1.170), ("8M ago", 1.140), ("6M ago", 1.100),
            ("4M ago", 1.065), ("2M ago", 1.030), ("Current", 1.000)
        ],
        "5y": [
            ("2021", 0.945), ("2022", 1.340), ("2023", 1.120),
            ("2024", 1.080), ("2025", 1.020), ("Current", 1.000)
        ]
    }
}

ASSET_COLORS = {
    "nifty50": "#687747",
    "sensex": "#3E5C3B",
    "banknifty": "#8C6D23",
    "usdinr": "#3B6E8C",
    "gsec10y": "#8C4A2D",
    "gold": "#D4AF37",
    "crude": "#5A6577"
}

class MarketService:
    @staticmethod
    def get_overview() -> MarketsOverviewResponse:
        instruments = [
            MarketInstrument(**data) for data in MARKET_INSTRUMENTS_DATA.values()
        ]
        return MarketsOverviewResponse(
            timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            status="success",
            data_disclaimer=DEMO_DISCLAIMER,
            instruments=instruments,
            global_benchmarks=GLOBAL_BENCHMARKS
        )

    @staticmethod
    def get_by_category(category: str) -> List[MarketInstrument]:
        results = []
        for data in MARKET_INSTRUMENTS_DATA.values():
            if data["category"].lower() == category.lower():
                results.append(MarketInstrument(**data))
        return results

    @staticmethod
    def get_instrument(instrument_id: str) -> MarketInstrument:
        clean_id = instrument_id.lower().strip()
        if clean_id not in MARKET_INSTRUMENTS_DATA:
            raise HTTPException(
                status_code=404,
                detail=f"Financial instrument '{instrument_id}' not found. Available instruments: {list(MARKET_INSTRUMENTS_DATA.keys())}"
            )
        return MarketInstrument(**MARKET_INSTRUMENTS_DATA[clean_id])

    @staticmethod
    def get_history(instrument_id: str, timeframe: str = "1m") -> HistoryResponse:
        clean_id = instrument_id.lower().strip()
        if clean_id not in MARKET_INSTRUMENTS_DATA:
            raise HTTPException(
                status_code=404,
                detail=f"Financial instrument '{instrument_id}' not found. Available instruments: {list(MARKET_INSTRUMENTS_DATA.keys())}"
            )

        clean_tf = timeframe.lower().strip()
        allowed_tfs = ["intraday", "1d", "1w", "1m", "3m", "6m", "1y", "5y"]
        if clean_tf not in allowed_tfs:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid timeframe '{timeframe}'. Allowed: {allowed_tfs}"
            )

        inst = MARKET_INSTRUMENTS_DATA[clean_id]
        curr_price = inst["current_price"]

        profile = TIMEFRAME_PROFILE.get(clean_id, {}).get(clean_tf)
        if not profile:
            # Fallback to nifty50 profile shape scaled
            profile = TIMEFRAME_PROFILE["nifty50"][clean_tf]

        points = []
        for period, mult in profile:
            raw_val = round(curr_price * mult, 2 if curr_price < 1000 else 1)
            points.append(HistoricalPoint(period=period, value=raw_val))

        return HistoryResponse(
            instrument_id=inst["id"],
            instrument_name=inst["name"],
            ticker=inst["ticker"],
            timeframe=clean_tf,
            unit=inst["unit"],
            data_status=DataStatus.DEMO,
            data_status_label=DEMO_DISCLAIMER,
            data_source=inst["data_source"],
            last_updated=inst["last_updated"],
            points_count=len(points),
            history=points
        )

    @staticmethod
    def compare_instruments(instrument_ids: List[str], timeframe: str = "1m") -> CompareResponse:
        if len(instrument_ids) < 2:
            raise HTTPException(
                status_code=400,
                detail="At least 2 instruments are required for comparison."
            )

        clean_tf = timeframe.lower().strip()
        allowed_tfs = ["intraday", "1d", "1w", "1m", "3m", "6m", "1y", "5y"]
        if clean_tf not in allowed_tfs:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid timeframe '{timeframe}'. Allowed: {allowed_tfs}"
            )

        # Validate instruments
        histories = {}
        for i_id in instrument_ids:
            cid = i_id.lower().strip()
            if cid not in MARKET_INSTRUMENTS_DATA:
                raise HTTPException(
                    status_code=404,
                    detail=f"Instrument '{cid}' not found in benchmark universe."
                )
            histories[cid] = MarketService.get_history(cid, clean_tf)

        # Build comparison series
        series_list = []
        for cid, h_resp in histories.items():
            inst = MARKET_INSTRUMENTS_DATA[cid]
            base_val = h_resp.history[0].value
            latest_val = h_resp.history[-1].value
            pct_change = round(((latest_val - base_val) / base_val) * 100, 2)

            series_list.append(
                ComparisonSeries(
                    instrument_id=cid,
                    name=inst["name"],
                    ticker=inst["ticker"],
                    unit=inst["unit"],
                    color=ASSET_COLORS.get(cid, "#687747"),
                    base_value=base_val,
                    latest_value=latest_val,
                    percent_change_over_period=pct_change
                )
            )

        # Build combined timeline (Normalized performance base = 100.0)
        # All series on the same timeframe have identical period labels
        first_cid = instrument_ids[0].lower().strip()
        periods = [pt.period for pt in histories[first_cid].history]

        combined_timeline = []
        for idx, period in enumerate(periods):
            row = {"period": period}
            for cid in instrument_ids:
                cid_clean = cid.lower().strip()
                hist_pt = histories[cid_clean].history[idx]
                base_v = histories[cid_clean].history[0].value
                # Normalized performance: percentage relative to period start (100 = 0% change)
                norm_val = round((hist_pt.value / base_v) * 100, 2)
                pct_val = round(((hist_pt.value - base_v) / base_v) * 100, 2)
                row[f"{cid_clean}_normalized"] = norm_val
                row[f"{cid_clean}_pct_change"] = pct_val
                row[f"{cid_clean}_raw"] = hist_pt.value
            combined_timeline.append(row)

        # Compute correlation if exactly 2 instruments compared
        correlation_info = None
        if len(instrument_ids) == 2:
            id1 = instrument_ids[0].lower().strip()
            id2 = instrument_ids[1].lower().strip()
            vals1 = [pt.value for pt in histories[id1].history]
            vals2 = [pt.value for pt in histories[id2].history]

            n = len(vals1)
            mean1 = sum(vals1) / n
            mean2 = sum(vals2) / n
            num = sum((vals1[i] - mean1) * (vals2[i] - mean2) for i in range(n))
            den1 = math.sqrt(sum((vals1[i] - mean1) ** 2 for i in range(n)))
            den2 = math.sqrt(sum((vals2[i] - mean2) ** 2 for i in range(n)))

            r = 0.0
            if den1 * den2 > 0:
                r = round(num / (den1 * den2), 2)

            direction = "positive" if r > 0.05 else "negative" if r < -0.05 else "neutral"
            abs_r = abs(r)
            strength = "strong" if abs_r >= 0.7 else "moderate" if abs_r >= 0.4 else "weak"

            correlation_info = {
                "pair": f"{MARKET_INSTRUMENTS_DATA[id1]['name']} vs {MARKET_INSTRUMENTS_DATA[id2]['name']}",
                "instrument_a": id1,
                "instrument_b": id2,
                "correlation_coefficient": r,
                "direction": direction,
                "strength": strength,
                "sample_periods": n,
                "timeframe": clean_tf,
                "macro_note": f"A sample correlation coefficient of r = {r} ({strength} {direction}) was observed over the {clean_tf.upper()} timeframe.",
                "causation_warning": "CRITICAL METHODOLOGY NOTE: Correlation does not imply causation. Financial price co-movements frequently reflect shared exogenous macro factors (e.g. global liquidity, oil shock, Fed interest rates) rather than a direct bilateral causal relationship."
            }

        return CompareResponse(
            timeframe=clean_tf,
            instruments=[i.lower().strip() for i in instrument_ids],
            series=series_list,
            combined_timeline=combined_timeline,
            correlation=correlation_info,
            methodology_note="Normalized performance tracks relative percentage change from timeframe commencement (Base = 100.0)."
        )

    @staticmethod
    def get_transmission_channels() -> List[EconomicTransmissionChannel]:
        return [EconomicTransmissionChannel(**ch) for ch in TRANSMISSION_CHANNELS]

    @staticmethod
    def get_market_intelligence() -> List[MarketIntelligenceItem]:
        return [MarketIntelligenceItem(**item) for item in MARKET_INTELLIGENCE]
