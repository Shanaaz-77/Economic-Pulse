"""Public Economic Data API endpoints (/api/v1/economy)."""

from __future__ import annotations

from datetime import date
import hashlib
import math
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.db.models.analytics_layer import AnalyticsIndicatorSnapshot, EvidenceClaim
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    GeographicRegion,
    MethodologyVersion,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.staging_dq import StagingObservation
from app.db.session import get_db
from app.pipelines.base import ConnectorIntegrityError
from app.pipelines.provenance import ProvenanceLineageService
from app.schemas.economy import (
    PaginatedPublicIndicatorsResponse,
    PaginatedPublicObservationsResponse,
    PublicClaimEvidencePoint,
    PublicClaimVerificationResponse,
    PublicCompareResponse,
    PublicDistrictProfileResponse,
    PublicGdpAnalysisResponse,
    PublicGdpBenchmarkPair,
    PublicHotspotListResponse,
    PublicIndicatorDetailResponse,
    PublicIndicatorSummary,
    PublicInflationAnalysisResponse,
    PublicInflationRegimePoint,
    PublicLevelComparisonResponse,
    PublicMethodologySummary,
    PublicObservationPoint,
    PublicPopulationAnalysisResponse,
    PublicProvenanceResponse,
    PublicRegionalAnalysisResponse,
    PublicRegionalSummaryItem,
    PublicRelationshipResponse,
    PublicSeriesSegmentResponse,
    PublicSourceDatasetItem,
    PublicSourcesResponse,
    PublicStateProfileResponse,
    PublicTransmissionAnalyzeResponse,
    PublicTransmissionCatalogResponse,
    PublicTransmissionChannelItem,
    PublicTransmissionPairPoint,
    PublicTransmissionResponse,
    PublicTrendResponse,
    PublicValidationOutcomeSummary,
)
from app.services.analytics_engine_service import (
    EconomicAnalyticsEngine,
    IncompatibleSeriesError,
    IndicatorSeriesSegment,
)
from app.services.claim_verification_service import ClaimVerificationService
from app.services.economic_analysis_service import EconomicAnalysisService
from app.services.indicator_relationship_service import IndicatorRelationshipService
from app.services.level_comparison_service import GeographicLevelComparisonService
from app.services.regional_geography_service import RegionalGeographyService
from app.services.transmission_explorer_service import TransmissionExplorerService
from app.services.transmission_service import EconomicTransmissionService

router = APIRouter()

_NO_DATA_MESSAGE = "Official data is not currently available for this indicator."


def _to_segment_schema(seg: IndicatorSeriesSegment, *, include_derived: bool = True) -> PublicSeriesSegmentResponse:
    pts = [
        PublicObservationPoint(
            observation_id=pt.observation_id,
            reference_period_label=pt.reference_period_label,
            period_start_date=pt.period_start_date,
            period_end_date=pt.period_end_date,
            original_value=pt.original_value,
            original_unit_code=pt.original_unit_code,
            normalized_value=pt.normalized_value,
            normalized_unit_code=pt.normalized_unit_code,
            is_missing=pt.is_missing,
            is_outlier_flagged=pt.is_outlier_flagged,
            is_ytd_cumulative=pt.is_ytd_cumulative,
            validation_status=pt.validation_status,
            data_status=pt.data_status,
            is_derived=False,
            yoy_abs_change=pt.yoy_abs_change if include_derived else None,
            yoy_pct_change=pt.yoy_pct_change if include_derived else None,
            yoy_base_observation_id=pt.yoy_base_observation_id if include_derived else None,
            qoq_abs_change=pt.qoq_abs_change if include_derived else None,
            qoq_pct_change=pt.qoq_pct_change if include_derived else None,
            qoq_base_observation_id=pt.qoq_base_observation_id if include_derived else None,
            vintage_tag=pt.vintage_tag,
            vintage_date=pt.vintage_date,
            revision_status=pt.revision_status,
            derivation_note=pt.derivation_note,
        )
        for pt in seg.points
    ]
    return PublicSeriesSegmentResponse(
        indicator_code=seg.indicator_code,
        indicator_title=seg.indicator_title,
        domain_category=seg.domain_category,
        region_code=seg.region_code,
        region_name=seg.region_name,
        frequency_code=seg.freq_code,
        frequency_name=seg.frequency_name,
        methodology_code=seg.methodology_code,
        base_year=seg.base_year,
        price_basis=seg.price_basis,
        calendar_system=seg.calendar_system,
        institution_code=seg.institution_code,
        institution_name=seg.institution_name,
        dataset_code=seg.dataset_code,
        canonical_unit_code=seg.canonical_unit_code,
        canonical_unit_symbol=seg.canonical_unit_symbol,
        missing_period_count=seg.missing_period_count,
        coverage_start=seg.coverage_start,
        coverage_end=seg.coverage_end,
        limitations=list(seg.limitations),
        observations=pts,
    )


_SUBNATIONAL_ONLY_CODES = frozenset(
    {
        "IN_STATE_NSDP_CURRENT_INR",
        "IN_STATE_NSDP_GROWTH_PCT",
        "IN_STATE_PC_NSDP_CURRENT_INR",
        "IN_STATE_PC_NSDP_GROWTH_PCT",
        "IN_STATE_GSDP_CONST_GROWTH_PCT",
    }
)
_MIXED_SCOPE_CODES = frozenset(
    {
        "IN_STATE_PLFS_LFPR_CWS_PCT",
        "IN_STATE_PLFS_WPR_CWS_PCT",
        "IN_STATE_PLFS_UR_CWS_PCT",
    }
)


def _indicator_geographic_scope(indicator_code: str) -> str:
    if indicator_code in _SUBNATIONAL_ONLY_CODES:
        return "subnational"
    if indicator_code in _MIXED_SCOPE_CODES:
        return "mixed"
    return "national"


def _build_indicator_summary(
    db: Session,
    ind: EconomicIndicator,
    *,
    region_code: str,
) -> PublicIndicatorSummary:
    ds = ind.primary_dataset
    inst = ds.institution
    geo_scope = _indicator_geographic_scope(ind.indicator_code)
    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db, indicator_code=ind.indicator_code, region_code=region_code
    )
    seg = segs[0] if segs else None
    latest_pt = seg.latest_observation if seg else None
    has_data = latest_pt is not None and not latest_pt.is_missing
    missing_cnt = seg.missing_period_count if seg else 0
    is_missing_latest = bool(latest_pt is not None and latest_pt.is_missing)

    quarantined_cnt = int(
        db.scalar(
            select(func.count(StagingObservation.id)).where(
                StagingObservation.indicator_code == ind.indicator_code,
                StagingObservation.region_code == region_code,
                StagingObservation.dq_state == "QUARANTINED",
            )
        )
        or 0
    )

    if has_data:
        availability_status = "AVAILABLE"
    elif quarantined_cnt > 0:
        availability_status = "QUARANTINED"
    elif not ds.is_active or ds.redistribution_status in {
        "COMMERCIAL_LICENSE_REQUIRED",
        "PERMISSION_REQUIRED",
    }:
        availability_status = "SOURCE_NOT_ONBOARDED"
    else:
        availability_status = "AWAITING_OFFICIAL_DATA"

    yoy_delta = None
    if seg and latest_pt and has_data:
        yoy_delta = (
            latest_pt.yoy_abs_change
            if seg.price_basis == "rate_pct"
            else latest_pt.yoy_pct_change
        )

    sparkline_vals: Optional[List[float]] = None
    if has_data and seg:
        pts_vals = [
            float(p.normalized_value if p.normalized_value is not None else p.original_value)
            for p in seg.points
            if not p.is_missing and (p.normalized_value is not None or p.original_value is not None)
        ]
        if len(pts_vals) >= 2:
            sparkline_vals = pts_vals[-12:]

    if has_data and latest_pt:
        avail_msg = f"Latest official {region_code} release: {latest_pt.reference_period_label}"
    elif availability_status == "QUARANTINED":
        avail_msg = f"{quarantined_cnt} staged {region_code} observation(s) quarantined awaiting validation."
    elif availability_status == "SOURCE_NOT_ONBOARDED":
        avail_msg = f"Source dataset {ds.dataset_code} awaiting legal/onboarding clearance."
    else:
        avail_msg = _NO_DATA_MESSAGE

    return PublicIndicatorSummary(
        indicator_code=ind.indicator_code,
        title=ind.title,
        short_label=ind.short_label,
        domain_category=ind.domain_category,
        priority_tier=ind.priority_tier,
        canonical_unit_code=ind.canonical_unit.unit_code,
        canonical_unit_symbol=ind.canonical_unit.display_symbol,
        frequency_code=ind.canonical_frequency.freq_code,
        frequency_name=ind.canonical_frequency.name,
        institution_code=inst.code,
        institution_name=inst.name,
        dataset_code=ds.dataset_code,
        dataset_name=ds.official_name,
        description=ind.description,
        data_available=has_data,
        availability_message=avail_msg,
        latest_region_code=region_code if has_data else None,
        latest_period_label=latest_pt.reference_period_label if has_data and latest_pt else None,
        latest_original_value=latest_pt.original_value if has_data and latest_pt else None,
        latest_original_unit_code=latest_pt.original_unit_code if has_data and latest_pt else None,
        latest_normalized_value=latest_pt.normalized_value if has_data and latest_pt else None,
        latest_normalized_unit_code=latest_pt.normalized_unit_code if has_data and latest_pt else None,
        latest_yoy_delta=yoy_delta,
        latest_vintage_tag=latest_pt.vintage_tag if has_data and latest_pt else None,
        latest_base_year=seg.base_year if has_data and seg else None,
        latest_methodology_code=seg.methodology_code if has_data and seg else None,
        latest_data_status=latest_pt.data_status if has_data and latest_pt else None,
        availability_status=availability_status,
        geographic_scope=geo_scope,
        quarantined_count=quarantined_cnt,
        missing_period_count=missing_cnt,
        is_missing_latest=is_missing_latest,
        sparkline=sparkline_vals,
    )


@router.get(
    "/indicators",
    response_model=PaginatedPublicIndicatorsResponse,
    summary="List public verified economic indicators with latest snapshot and provenance",
)
def list_public_indicators(
    response: Response,
    region_code: str = Query(default="IND", max_length=48),
    domain_category: Optional[str] = Query(default=None, max_length=48),
    scope: Optional[str] = Query(default=None, pattern="^(all|national|subnational)$"),
    page: int = Query(default=1, ge=1, le=1000),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    q = (
        select(EconomicIndicator)
        .options(
            selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
            selectinload(EconomicIndicator.canonical_unit),
            selectinload(EconomicIndicator.canonical_frequency),
        )
        .where(EconomicIndicator.is_public.is_(True))
    )
    if domain_category:
        q = q.where(EconomicIndicator.domain_category == domain_category)
    if scope == "national":
        q = q.where(~EconomicIndicator.indicator_code.in_(_SUBNATIONAL_ONLY_CODES))
    elif scope == "subnational":
        q = q.where(EconomicIndicator.indicator_code.in_(_SUBNATIONAL_ONLY_CODES | _MIXED_SCOPE_CODES))

    all_matching = db.execute(
        q.order_by(EconomicIndicator.priority_tier.asc(), EconomicIndicator.indicator_code.asc())
    ).scalars().all()
    total = len(all_matching)
    offset = (page - 1) * page_size
    inds = all_matching[offset : offset + page_size]

    items = [_build_indicator_summary(db, ind, region_code=region_code) for ind in inds]
    etag_seed = "|".join(f"{i.indicator_code}:{i.latest_vintage_tag}:{i.latest_period_label}" for i in items)
    response.headers["ETag"] = f'W/"{hashlib.sha256(etag_seed.encode("utf-8")).hexdigest()[:16]}"'
    response.headers["Cache-Control"] = "public, max-age=300"

    return PaginatedPublicIndicatorsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


@router.get(
    "/indicators/relationship",
    response_model=PublicRelationshipResponse,
    summary="Two-indicator historical comparison, indexing, correlation, lags, rolling windows, and non-causal interpretation",
)
def get_indicator_relationship(
    indicator_a: str = Query(..., min_length=2, max_length=64),
    indicator_b: str = Query(..., min_length=2, max_length=64),
    region_code: str = Query(default="IND", max_length=48),
    freq_code: Optional[str] = Query(default=None, max_length=8),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    try:
        return IndicatorRelationshipService.analyze(
            db,
            indicator_a_code=indicator_a,
            indicator_b_code=indicator_b,
            region_code=region_code,
            freq_code=freq_code,
            start_date=start_date,
            end_date=end_date,
        )
    except ValueError as exc:
        raise AppError(
            code="INDICATOR_RELATIONSHIP_NOT_FOUND",
            message=str(exc),
            status_code=status.HTTP_404_NOT_FOUND,
        ) from exc


@router.get(
    "/indicators/levels",
    response_model=PublicLevelComparisonResponse,
    summary="Geographic level comparison for one indicator across India, Indian States/UTs, and peers",
)
def get_geographic_level_comparison(
    indicator_code: str = Query(..., min_length=2, max_length=64),
    region_codes: List[str] = Query(..., min_length=1, max_length=6),
    freq_code: Optional[str] = Query(default=None, max_length=8),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    try:
        return GeographicLevelComparisonService.analyze(
            db,
            indicator_code=indicator_code,
            region_codes=region_codes,
            freq_code=freq_code,
            start_date=start_date,
            end_date=end_date,
        )
    except ValueError as exc:
        raise AppError(
            code="LEVEL_COMPARISON_INVALID",
            message=str(exc),
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc


@router.get(
    "/indicators/compare",
    response_model=PublicCompareResponse,
    summary="Compare compatible indicators and geographies cleanly",
)
def compare_indicators(
    indicator_codes: List[str] = Query(..., min_length=1, max_length=6),
    region_codes: List[str] = Query(default=["IND"], min_length=1, max_length=6),
    freq_code: Optional[str] = Query(default=None, max_length=8),
    methodology_code: Optional[str] = Query(default=None, max_length=80),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
):
    try:
        res = EconomicAnalysisService.compare_series(
            db,
            indicator_codes=indicator_codes,
            region_codes=region_codes,
            freq_code=freq_code,
            methodology_code=methodology_code,
            start_date=start_date,
            end_date=end_date,
            require_compatible_base_year=True,
        )
    except IncompatibleSeriesError as exc:
        raise AppError(
            code="INCOMPATIBLE_SERIES_COMPARISON",
            message=str(exc),
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc

    return PublicCompareResponse(
        compatible=res.compatible,
        shared_frequency=res.shared_frequency,
        shared_base_year=res.shared_base_year,
        limitations=res.limitations,
        segments=[_to_segment_schema(s) for s in res.segments],
    )


@router.get(
    "/indicators/{code}",
    response_model=PublicIndicatorDetailResponse,
    summary="Get detailed indicator metadata, methodologies, and availability",
)
def get_public_indicator_detail(
    code: str = Path(..., max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    ind = db.execute(
        select(EconomicIndicator)
        .options(
            selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
            selectinload(EconomicIndicator.canonical_unit),
            selectinload(EconomicIndicator.canonical_frequency),
            selectinload(EconomicIndicator.methodologies),
        )
        .where(EconomicIndicator.indicator_code == code, EconomicIndicator.is_public.is_(True))
    ).scalar_one_or_none()
    if ind is None:
        raise AppError(
            code="INDICATOR_NOT_FOUND",
            message=f"Indicator '{code}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    avail_regions = db.execute(
        select(GeographicRegion.region_code)
        .join(EconomicObservation, EconomicObservation.region_id == GeographicRegion.id)
        .where(
            EconomicObservation.indicator_id == ind.id,
            EconomicObservation.is_latest_for_period.is_(True),
            EconomicObservation.is_missing.is_(False),
        )
        .distinct()
        .order_by(GeographicRegion.region_code.asc())
    ).scalars().all()

    summary = _build_indicator_summary(db, ind, region_code=region_code)
    limitations: List[str] = []
    if not summary.data_available:
        limitations.append(_NO_DATA_MESSAGE)
    if any(m.base_year for m in ind.methodologies):
        limitations.append("Preserve base-year boundaries; never concatenate observations across incompatible methodologies.")

    return PublicIndicatorDetailResponse(
        indicator=summary,
        methodologies=[
            PublicMethodologySummary(
                methodology_code=m.methodology_code,
                base_year=m.base_year,
                price_basis=m.price_basis,
                calendar_system=m.calendar_system,
                methodology_summary=m.methodology_summary,
            )
            for m in ind.methodologies
        ],
        available_regions=list(avail_regions),
        limitations=limitations,
    )


@router.get(
    "/indicators/{code}/observations",
    response_model=PaginatedPublicObservationsResponse,
    summary="Fetch canonical methodology-segmented observations with pagination and provenance",
)
def get_indicator_observations(
    response: Response,
    code: str = Path(..., max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    methodology_code: Optional[str] = Query(default=None, max_length=80),
    freq_code: Optional[str] = Query(default=None, max_length=8),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    as_of_vintage_date: Optional[date] = Query(default=None),
    include_missing: bool = Query(default=True),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    ind_exists = db.execute(
        select(EconomicIndicator.id).where(
            EconomicIndicator.indicator_code == code,
            EconomicIndicator.is_public.is_(True),
        )
    ).scalar_one_or_none()
    if ind_exists is None:
        raise AppError(
            code="INDICATOR_NOT_FOUND",
            message=f"Indicator '{code}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db,
        indicator_code=code,
        region_code=region_code,
        methodology_code=methodology_code,
        freq_code=freq_code,
        start_date=start_date,
        end_date=end_date,
        as_of_vintage_date=as_of_vintage_date,
        include_missing=include_missing,
    )

    total_obs = sum(len(s.points) for s in segs)
    start_idx = (page - 1) * page_size
    end_idx = start_idx + page_size
    paged_segments: List[PublicSeriesSegmentResponse] = []
    running = 0
    for seg in segs:
        seg_schema = _to_segment_schema(seg, include_derived=True)
        seg_len = len(seg_schema.observations)
        seg_start = max(0, start_idx - running)
        seg_end = max(0, min(seg_len, end_idx - running))
        if seg_end > seg_start:
            seg_schema.observations = seg_schema.observations[seg_start:seg_end]
            paged_segments.append(seg_schema)
        running += seg_len

    etag_src = "|".join(
        f"{s.methodology_code}:{s.latest_observation.vintage_tag if s.latest_observation else 'none'}:{len(s.points)}"
        for s in segs
    )
    response.headers["ETag"] = f'W/"{hashlib.sha256(etag_src.encode("utf-8")).hexdigest()[:16]}"'
    response.headers["Cache-Control"] = "public, max-age=300"

    return PaginatedPublicObservationsResponse(
        indicator_code=code,
        region_code=region_code,
        total_segments=len(segs),
        page=page,
        page_size=page_size,
        total_observations=total_obs,
        total_pages=max(1, math.ceil(total_obs / page_size)) if total_obs else 1,
        availability_message=None if total_obs > 0 else _NO_DATA_MESSAGE,
        segments=paged_segments,
    )


@router.get(
    "/indicators/{code}/trend",
    response_model=PublicTrendResponse,
    summary="Fetch reproducible trend & growth calculations for an indicator",
)
def get_indicator_trend(
    code: str = Path(..., max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    methodology_code: Optional[str] = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
):
    ind_exists = db.execute(
        select(EconomicIndicator.id).where(
            EconomicIndicator.indicator_code == code,
            EconomicIndicator.is_public.is_(True),
        )
    ).scalar_one_or_none()
    if ind_exists is None:
        raise AppError(
            code="INDICATOR_NOT_FOUND",
            message=f"Indicator '{code}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db, indicator_code=code, region_code=region_code, methodology_code=methodology_code
    )
    has_data = bool(segs)
    return PublicTrendResponse(
        indicator_code=code,
        region_code=region_code,
        data_available=has_data,
        availability_message=(
            f"Derived YoY/QoQ trends computed over {len(segs)} methodology-compatible segment(s)."
            if has_data
            else _NO_DATA_MESSAGE
        ),
        segments=[_to_segment_schema(s, include_derived=True) for s in segs],
    )


@router.get(
    "/gdp",
    response_model=PublicGdpAnalysisResponse,
    summary="GDP nominal vs real analysis and cross-country benchmarks",
)
def get_gdp_analysis(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    res = EconomicAnalysisService.analyze_gdp(db, region_code=region_code)
    return PublicGdpAnalysisResponse(
        region_code=res.region_code,
        nominal_gdp=_to_segment_schema(res.nominal_gdp) if res.nominal_gdp else None,
        real_gdp_2015=_to_segment_schema(res.real_gdp_2015) if res.real_gdp_2015 else None,
        real_gdp_growth=_to_segment_schema(res.real_gdp_growth) if res.real_gdp_growth else None,
        gdp_per_capita=_to_segment_schema(res.gdp_per_capita) if res.gdp_per_capita else None,
        india_vs_world_nominal=[
            PublicGdpBenchmarkPair(
                period_label=p.period_label,
                india_value=p.india_value,
                benchmark_value=p.benchmark_value,
                unit_code=p.unit_code,
                methodology_code=p.methodology_code,
            )
            for p in res.india_vs_world_nominal
        ],
        india_vs_usa_nominal=[
            PublicGdpBenchmarkPair(
                period_label=p.period_label,
                india_value=p.india_value,
                benchmark_value=p.benchmark_value,
                unit_code=p.unit_code,
                methodology_code=p.methodology_code,
            )
            for p in res.india_vs_usa_nominal
        ],
        quarantined_notices=res.quarantined_notices,
        limitations=res.limitations,
    )


@router.get(
    "/inflation",
    response_model=PublicInflationAnalysisResponse,
    summary="CPI inflation trend, acceleration regimes, and missing category disclosure",
)
def get_inflation_analysis(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    res = EconomicAnalysisService.analyze_inflation(db, region_code=region_code)
    return PublicInflationAnalysisResponse(
        region_code=res.region_code,
        headline_series=_to_segment_schema(res.headline_series) if res.headline_series else None,
        regime_timeline=[
            PublicInflationRegimePoint(
                period_label=pt.period_label,
                cpi_inflation_pct=pt.cpi_inflation_pct,
                pp_change=pt.pp_change,
                direction=pt.direction,
                observation_id=pt.observation_id,
            )
            for pt in res.regime_timeline
        ],
        latest_rate_pct=res.latest_rate_pct,
        latest_direction=res.latest_direction,
        historical_min_pct=res.historical_min_pct,
        historical_max_pct=res.historical_max_pct,
        category_breakdown_available=res.category_breakdown_available,
        missing_categories=res.missing_categories,
        limitations=res.limitations,
    )


@router.get(
    "/population",
    response_model=PublicPopulationAnalysisResponse,
    summary="Total population trend and annual demographic growth rates",
)
def get_population_analysis(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db, indicator_code="WB_POPULATION_TOTAL", region_code=region_code
    )
    limits = [] if segs else [_NO_DATA_MESSAGE]
    return PublicPopulationAnalysisResponse(
        region_code=region_code,
        population_series=_to_segment_schema(segs[0]) if segs else None,
        limitations=limits,
    )


@router.get(
    "/regional",
    response_model=PublicRegionalAnalysisResponse,
    summary="Sub-national state availability & national benchmarks (never synthetic)",
)
def get_regional_analysis(
    region_code: Optional[str] = Query(default=None, max_length=48),
    db: Session = Depends(get_db),
):
    res = EconomicAnalysisService.analyze_regional(db, region_code=region_code)
    return PublicRegionalAnalysisResponse(
        status=res.status,
        state_observations_available=res.state_observations_available,
        subnational_regions=[
            PublicRegionalSummaryItem(
                region_code=s.region_code,
                region_name=s.region_name,
                region_level=s.region_level,
                iso_code=s.iso_code,
                lgd_code=s.lgd_code,
                valid_from=s.valid_from,
                observation_count=s.observation_count,
                status=s.status,
                latest_metrics=s.latest_metrics,
                coverage_classification=s.coverage_classification,
                quarantined_count=s.quarantined_count,
                missing_official_count=s.missing_official_count,
                quarantined_periods=s.quarantined_periods,
                domain_coverage=s.domain_coverage,
            )
            for s in res.subnational_regions
        ],
        country_benchmarks=[
            PublicRegionalSummaryItem(
                region_code=s.region_code,
                region_name=s.region_name,
                region_level=s.region_level,
                iso_code=s.iso_code,
                lgd_code=s.lgd_code,
                valid_from=s.valid_from,
                observation_count=s.observation_count,
                status=s.status,
                latest_metrics=s.latest_metrics,
                coverage_classification=s.coverage_classification,
                quarantined_count=s.quarantined_count,
                missing_official_count=s.missing_official_count,
                quarantined_periods=s.quarantined_periods,
                domain_coverage=s.domain_coverage,
            )
            for s in res.country_benchmarks
        ],
        message=res.message,
        limitations=res.limitations,
    )


@router.get(
    "/regional/hotspots",
    response_model=PublicHotspotListResponse,
    summary="Curated economic hotspots & industrial/logistics clusters across India",
)
def get_regional_hotspots(region_code: Optional[str] = Query(default=None, max_length=24)):
    return RegionalGeographyService.list_hotspots(region_code=region_code)


@router.get(
    "/regional/state/{region_code}",
    response_model=PublicStateProfileResponse,
    summary="State-specific economic identity, timelines, peer comparisons, availability matrix & hotspots",
)
def get_regional_state_profile(
    region_code: str = Path(..., min_length=2, max_length=24),
    db: Session = Depends(get_db),
):
    try:
        return RegionalGeographyService.get_state_profile(db, region_code=region_code)
    except ValueError as exc:
        raise AppError(code="REGION_NOT_FOUND", message=str(exc), status_code=404) from exc


@router.get(
    "/regional/district/{region_code}/{district_name}",
    response_model=PublicDistrictProfileResponse,
    summary="District Economic Explorer profile with strict state/district non-substitution guard",
)
def get_regional_district_profile(
    region_code: str = Path(..., min_length=2, max_length=24),
    district_name: str = Path(..., min_length=1, max_length=120),
    db: Session = Depends(get_db),
):
    try:
        return RegionalGeographyService.get_district_profile(
            db, region_code=region_code, district_name=district_name
        )
    except ValueError as exc:
        raise AppError(code="REGION_NOT_FOUND", message=str(exc), status_code=404) from exc


@router.get(
    "/transmission",
    response_model=PublicTransmissionResponse,
    summary="Macroeconomic transmission channels separating theory from empirical association",
)
def get_transmission_analysis(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    reports = EconomicTransmissionService.analyze_all_channels(db, region_code=region_code)
    return PublicTransmissionResponse(
        region_code=region_code,
        channels=[
            PublicTransmissionChannelItem(
                channel_code=r.channel_code,
                title=r.title,
                region_code=r.region_code,
                source_indicator_code=r.source_indicator_code,
                source_label=r.source_label,
                target_indicator_code=r.target_indicator_code,
                target_label=r.target_label,
                lag_periods=r.lag_periods,
                evidence_status=r.evidence_status,
                sample_size=r.sample_size,
                window_start_date=r.window_start_date,
                window_end_date=r.window_end_date,
                observed_relationship=r.observed_relationship,
                economic_theory=r.economic_theory,
                statistical_association=r.statistical_association,
                model_based_estimate=r.model_based_estimate,
                causal_evidence=r.causal_evidence,
                causal_disclaimer=r.causal_disclaimer,
                paired_observations=[
                    PublicTransmissionPairPoint(
                        period_label=p.period_label,
                        source_value=p.source_value,
                        target_value=p.target_value,
                        source_observation_id=p.source_observation_id,
                        target_observation_id=p.target_observation_id,
                    )
                    for p in r.paired_observations
                ],
                missing_indicators=r.missing_indicators,
                limitations_and_alternatives=r.limitations_and_alternatives,
                citations=r.citations,
            )
            for r in reports
        ],
    )


@router.get(
    "/transmission/catalog",
    response_model=PublicTransmissionCatalogResponse,
    summary="List available indicators (Core PostgreSQL + Verified Monthly Feeds) and predefined relationship templates",
)
def get_transmission_catalog(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    return TransmissionExplorerService.get_catalog(db, region_code=region_code)


@router.get(
    "/transmission/analyze",
    response_model=PublicTransmissionAnalyzeResponse,
    summary="Analyze econometric relationship, transforms, OLS regression, stationarity, lags, structural breaks, and historical events",
)
def analyze_transmission_relationship(
    indicator_a: str = Query(..., min_length=2, max_length=64),
    indicator_b: str = Query(..., min_length=2, max_length=64),
    region_code: str = Query(default="IND", max_length=48),
    transform_a: str = Query(default="level", max_length=24),
    transform_b: str = Query(default="level", max_length=24),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    lag_periods: int = Query(default=0, ge=-4, le=4),
    template_code: Optional[str] = Query(default=None, max_length=64),
    db: Session = Depends(get_db),
):
    try:
        return TransmissionExplorerService.analyze(
            db,
            indicator_a=indicator_a,
            indicator_b=indicator_b,
            region_code=region_code,
            transform_a=transform_a,
            transform_b=transform_b,
            start_date=start_date,
            end_date=end_date,
            lag_periods=lag_periods,
            template_code=template_code,
        )
    except ValueError as exc:
        raise AppError(
            code="TRANSMISSION_ANALYSIS_INVALID",
            message=str(exc),
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc


def _to_claim_response(res, *, claim_id: Optional[uuid.UUID] = None) -> PublicClaimVerificationResponse:
    return PublicClaimVerificationResponse(
        claim_id=claim_id,
        claim_code=res.claim_code,
        claim_text=res.claim_text,
        indicator_code=res.indicator_code,
        indicator_title=res.indicator_title,
        region_code=res.region_code,
        requested_years=res.requested_years,
        verdict_status=res.verdict_status,
        classification_label=res.classification_label,
        verdict_summary=res.verdict_summary,
        supporting_evidence=res.supporting_evidence,
        contradicting_evidence=res.contradicting_evidence,
        data_limitations=res.data_limitations,
        source_references=res.source_references,
        observations_examined=[
            PublicClaimEvidencePoint(
                period_label=pt.period_label,
                value=pt.value,
                unit_code=pt.unit_code,
                observation_id=pt.observation_id,
                vintage_tag=pt.vintage_tag,
                unit_symbol=pt.unit_symbol,
                methodology_code=pt.methodology_code,
                base_year=pt.base_year,
                vintage_date=pt.vintage_date,
                revision_status=pt.revision_status,
                publication_date=pt.publication_date,
                historical_revision_count=pt.historical_revision_count,
                dataset_code=pt.dataset_code,
                institution_name=pt.institution_name,
                raw_source_url=pt.raw_source_url,
                raw_payload_sha256=pt.raw_payload_sha256,
                retrieved_at=pt.retrieved_at,
            )
            for pt in res.observations_examined
        ],
        verification_outcome=res.verification_outcome,
        verification_outcome_label=res.verification_outcome_label,
        claim_category=res.claim_category,
        claim_category_label=res.claim_category_label,
        domain=res.domain,
        parsed_comparison_indicator_code=res.parsed_comparison_indicator_code,
        parsed_comparison_region_code=res.parsed_comparison_region_code,
        parsed_start_period=res.parsed_start_period,
        parsed_end_period=res.parsed_end_period,
        expected_direction=res.expected_direction,
        threshold_min=res.threshold_min,
        threshold_max=res.threshold_max,
        unit_code=res.unit_code,
        unit_symbol=res.unit_symbol,
        change_unit_label=res.change_unit_label,
        methodology_code=res.methodology_code,
        base_year=res.base_year,
        frequency_code=res.frequency_code,
        overall_change=res.overall_change,
        overall_pct_change=res.overall_pct_change,
        increases_count=res.increases_count,
        decreases_count=res.decreases_count,
        unchanged_count=res.unchanged_count,
        missing_periods_count=res.missing_periods_count,
        quarantined_periods_count=res.quarantined_periods_count,
        period_rows=res.period_rows,
        comparison_series=res.comparison_series,
        distribution_rows=res.distribution_rows,
        chart_type=res.chart_type,
        conclusions_supported=res.conclusions_supported,
        conclusions_not_supported=res.conclusions_not_supported,
        methodology_and_assumptions=res.methodology_and_assumptions,
        compatibility_checks=res.compatibility_checks,
        clarification_prompt=res.clarification_prompt,
        provenance_summary=res.provenance_summary,
    )


@router.get(
    "/claims",
    response_model=List[PublicClaimVerificationResponse],
    summary="List curated evidence-verified economic claims",
)
def list_evaluated_claims(db: Session = Depends(get_db)):
    curated = ClaimVerificationService.ensure_curated_claims_evaluated(db)
    stored = db.execute(select(EvidenceClaim)).scalars().all()
    id_by_code = {row.claim_code: row.id for row in stored}
    curated_codes = {res.claim_code for res in curated}
    results = [_to_claim_response(res, claim_id=id_by_code.get(res.claim_code)) for res in curated]
    for row in stored:
        if row.claim_code not in curated_codes:
            evaluated = ClaimVerificationService.verify_claim(
                db, claim_code=row.claim_code, claim_text=row.claim_text, persist=False
            )
            results.append(_to_claim_response(evaluated, claim_id=row.id))
    return results


@router.get(
    "/claims/evaluate",
    response_model=PublicClaimVerificationResponse,
    summary="Evaluate a user-supplied economic claim strictly against verified observations",
)
def evaluate_claim_query(
    q: str = Query(..., min_length=6, max_length=500),
    region_code: Optional[str] = Query(default=None, max_length=48),
    start_year: Optional[int] = Query(default=None, ge=1950, le=2100),
    end_year: Optional[int] = Query(default=None, ge=1950, le=2100),
    years: Optional[int] = Query(default=None, ge=2, le=30),
    db: Session = Depends(get_db),
):
    if start_year is not None and end_year is not None and start_year > end_year:
        raise AppError(
            code="CLAIM_RANGE_INVALID",
            message="start_year cannot be greater than end_year.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    evaluated = ClaimVerificationService.verify_claim(
        db,
        claim_text=q,
        persist=False,
        override_region=region_code,
        override_start_year=start_year,
        override_end_year=end_year,
        override_years=years,
    )
    return _to_claim_response(evaluated)


@router.get(
    "/claims/{claim_id}",
    response_model=PublicClaimVerificationResponse,
    summary="Inspect a specific evidence-verified claim by UUID or claim_code",
)
def get_evaluated_claim(
    claim_id: str = Path(..., max_length=80),
    region_code: Optional[str] = Query(default=None, max_length=48),
    start_year: Optional[int] = Query(default=None, ge=1950, le=2100),
    end_year: Optional[int] = Query(default=None, ge=1950, le=2100),
    years: Optional[int] = Query(default=None, ge=2, le=30),
    db: Session = Depends(get_db),
):
    if start_year is not None and end_year is not None and start_year > end_year:
        raise AppError(
            code="CLAIM_RANGE_INVALID",
            message="start_year cannot be greater than end_year.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    stored: Optional[EvidenceClaim] = None
    try:
        uid = uuid.UUID(claim_id)
        stored = db.execute(select(EvidenceClaim).where(EvidenceClaim.id == uid)).scalar_one_or_none()
    except ValueError:
        stored = db.execute(
            select(EvidenceClaim).where(EvidenceClaim.claim_code == claim_id)
        ).scalar_one_or_none()

    if stored is None:
        raise AppError(
            code="CLAIM_NOT_FOUND",
            message=f"Evidence claim '{claim_id}' was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    evaluated = ClaimVerificationService.verify_claim(
        db,
        claim_code=stored.claim_code,
        claim_text=stored.claim_text,
        persist=False,
        override_region=region_code,
        override_start_year=start_year,
        override_end_year=end_year,
        override_years=years,
    )
    return _to_claim_response(evaluated, claim_id=stored.id)


@router.get(
    "/sources",
    response_model=PublicSourcesResponse,
    summary="Public official source registry, licensing status, and latest vintage metadata",
)
def list_public_sources(db: Session = Depends(get_db)):
    inst_cnt = int(db.scalar(select(func.count(DataSourceInstitution.id))) or 0)
    datasets = db.execute(
        select(DatasetRegistry)
        .options(selectinload(DatasetRegistry.institution))
        .order_by(DatasetRegistry.priority_tier.asc(), DatasetRegistry.dataset_code.asc())
    ).scalars().all()

    items: List[PublicSourceDatasetItem] = []
    for ds in datasets:
        latest_vin = db.execute(
            select(DataVintage)
            .where(DataVintage.dataset_id == ds.id)
            .order_by(DataVintage.vintage_date.desc(), DataVintage.created_at.desc())
        ).scalars().first()
        obs_cnt = int(
            db.scalar(
                select(func.count(EconomicObservation.id))
                .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
                .where(EconomicIndicator.primary_dataset_id == ds.id)
            )
            or 0
        )
        items.append(
            PublicSourceDatasetItem(
                dataset_code=ds.dataset_code,
                official_name=ds.official_name,
                institution_code=ds.institution.code,
                institution_name=ds.institution.name,
                jurisdiction=ds.institution.jurisdiction,
                license_type=ds.institution.default_license_type,
                priority_tier=ds.priority_tier,
                redistribution_status=ds.redistribution_status,
                expected_update_cadence=ds.expected_update_cadence,
                is_active=ds.is_active,
                source_portal_url=ds.source_portal_url,
                latest_vintage_tag=latest_vin.vintage_tag if latest_vin else None,
                latest_vintage_date=latest_vin.vintage_date if latest_vin else None,
                observation_count=obs_cnt,
            )
        )

    return PublicSourcesResponse(
        institutions_count=inst_cnt,
        datasets_count=len(datasets),
        datasets=items,
    )


@router.get(
    "/provenance/{observation_id}",
    response_model=PublicProvenanceResponse,
    summary="Full public lineage for a canonical economic observation",
)
def get_observation_provenance(
    observation_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
):
    try:
        trace = ProvenanceLineageService().trace_observation(
            db, observation_id=observation_id, verify_archive_checksum=True
        )
    except ConnectorIntegrityError as exc:
        raise AppError(
            code="OBSERVATION_NOT_FOUND",
            message=str(exc),
            status_code=status.HTTP_404_NOT_FOUND,
        ) from exc

    return PublicProvenanceResponse(
        observation_id=trace.observation_id,
        institution_code=trace.institution_code,
        institution_name=trace.institution_name,
        dataset_code=trace.dataset_code,
        dataset_name=trace.dataset_name,
        redistribution_status=trace.redistribution_status,
        raw_source_url=trace.raw_source_url,
        raw_payload_sha256=trace.raw_payload_sha256,
        archive_checksum_verified=trace.archive_checksum_verified,
        retrieved_at=trace.retrieved_at,
        validated_at=trace.validated_at,
        validation_status=trace.validation_status,
        validation_results=[
            PublicValidationOutcomeSummary(
                rule_code=v.rule_code,
                severity=v.severity,
                outcome=v.outcome,
                review_decision=v.review_decision,
                diagnostic_detail=v.diagnostic_detail,
            )
            for v in trace.validation_results
        ],
        indicator_code=trace.indicator_code,
        indicator_title=trace.indicator_title,
        region_code=trace.region_code,
        region_name=trace.region_name,
        frequency_code=trace.frequency_code,
        period_start_date=trace.period_start_date,
        period_end_date=trace.period_end_date,
        reference_period_label=trace.reference_period_label,
        original_value=trace.original_value,
        original_unit_code=trace.original_unit_code,
        normalized_value=trace.normalized_value,
        normalized_unit_code=trace.normalized_unit_code,
        is_missing=trace.is_missing,
        is_outlier_flagged=trace.is_outlier_flagged,
        methodology_code=trace.methodology_code,
        base_year=trace.base_year,
        price_basis=trace.price_basis,
        calendar_system=trace.calendar_system,
        vintage_tag=trace.vintage_tag,
        vintage_date=trace.vintage_date,
        revision_status=trace.revision_status,
        publication_date=trace.publication_date,
        is_latest_for_period=trace.is_latest_for_period,
    )


@router.get(
    "/coverage",
    summary="Data Coverage Dashboard across indicators, missing periods, methodologies, base years, and vintages",
)
def get_data_coverage(
    region_code: str = Query(default="IND", max_length=48),
    indicator_code: Optional[str] = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
):
    rows = EconomicAnalyticsEngine.compute_data_coverage(
        db, region_code=region_code, indicator_code=indicator_code
    )
    return {
        "region_code": region_code,
        "total_series": len(rows),
        "available_series": sum(1 for r in rows if r["coverage_status"] == "AVAILABLE"),
        "items": rows,
    }


@router.get(
    "/vintages",
    summary="Inspect historical data vintages and revision deltas for an indicator",
)
def get_indicator_vintages(
    indicator_code: str = Query(default="WB_GDP_CURRENT_USD", max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    return EconomicAnalyticsEngine.compare_indicator_vintages(
        db, indicator_code=indicator_code, region_code=region_code
    )


@router.get(
    "/intelligence-domains",
    summary="Integrated 8-pillar macroeconomic intelligence analysis",
)
def get_intelligence_domains(
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    return EconomicAnalysisService.analyze_intelligence_domains(db, region_code=region_code)
