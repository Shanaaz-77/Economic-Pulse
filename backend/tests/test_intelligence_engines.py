"""Phases 6.3-6.5 tests for EconomicAnalysisService, EconomicTransmissionService, and ClaimVerificationService."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select, text

from app.db.models.analytics_layer import AnalyticsTransmissionMetric, EvidenceClaim
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from app.services.analytics_engine_service import IncompatibleSeriesError
from app.services.claim_verification_service import ClaimVerificationService
from app.services.economic_analysis_service import EconomicAnalysisService
from app.services.transmission_service import (
    CAUSALITY_DISCLAIMER,
    EconomicTransmissionService,
    TransmissionChannelDefinition,
)
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_all_analytics_and_core(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
                "analytics.evidence_claims, "
                "analytics.analytics_transmission_metrics, "
                "analytics.analytics_indicator_snapshots, "
                "core.economic_observations, "
                "staging.data_validation_results, "
                "staging.staging_observations, "
                "raw.ingestion_logs, "
                "raw.raw_dataset_records, "
                "raw.ingestion_jobs, "
                "core.data_vintages, "
                "core.dataset_publications, "
                "core.methodology_versions, "
                "core.economic_indicators, "
                "core.geographic_regions, "
                "core.units_and_currencies, "
                "core.frequency_definitions, "
                "core.dataset_access_configs, "
                "core.dataset_registry, "
                "core.data_source_institutions "
                "RESTART IDENTITY CASCADE"
            )
        )
        db_session.commit()

    _clean()
    RegistrySeedService.seed_all(db_session)
    DimensionSeedService.seed_all(db_session)
    yield
    _clean()


def test_gdp_inflation_regional_and_comparison_guards(db_session):
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_CURR",
        norm_unit_code="USD_BN_CURR",
        vintage_tag="V_NOM",
        points=[
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("3350000000000"), Decimal("3350")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("3500000000000"), Decimal("3500")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="WLD",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_CURR",
        norm_unit_code="USD_BN_CURR",
        vintage_tag="V_NOM",
        points=[
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("100000000000000"), Decimal("100000")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("105000000000000"), Decimal("105000")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="V_CONST",
        points=[
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("2900000000000"), Decimal("2900")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("3100000000000"), Decimal("3100")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_INF",
        points=[
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.13"), Decimal("5.13")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
        ],
    )

    gdp = EconomicAnalysisService.analyze_gdp(db_session, region_code="IND")
    assert gdp.nominal_gdp is not None and gdp.real_gdp_2015 is not None
    assert len(gdp.india_vs_world_nominal) == 2
    assert len(gdp.india_vs_usa_nominal) == 0  # USA not ingested in this test

    inf = EconomicAnalysisService.analyze_inflation(db_session, region_code="IND")
    assert inf.latest_rate_pct == Decimal("5.65000000")
    assert inf.latest_direction == "decelerating"
    assert inf.category_breakdown_available is False
    assert len(inf.missing_categories) >= 1

    reg = EconomicAnalysisService.analyze_regional(db_session)
    assert reg.status == "AWAITING_OFFICIAL_DATA"
    assert reg.state_observations_available == 0
    assert any(s.region_code == "IN-AP" and s.status == "AWAITING_OFFICIAL_DATA" for s in reg.subnational_regions)

    # Compatible IND vs WLD comparison succeeds
    ok_cmp = EconomicAnalysisService.compare_series(
        db_session,
        indicator_codes=["WB_GDP_CURRENT_USD"],
        region_codes=["IND", "WLD"],
    )
    assert ok_cmp.compatible is True
    assert len(ok_cmp.segments) == 2

    # Incompatible nominal vs constant base-year comparison rejected cleanly
    with pytest.raises(IncompatibleSeriesError):
        EconomicAnalysisService.compare_series(
            db_session,
            indicator_codes=["WB_GDP_CURRENT_USD", "WB_GDP_CONSTANT_2015_USD"],
            region_codes=["IND"],
        )


def test_transmission_analysis_correlation_and_insufficient_data(db_session):
    # Default channels report INSUFFICIENT_DATA cleanly when paired domestic feeds are absent
    all_reports = EconomicTransmissionService.analyze_all_channels(db_session, region_code="IND")
    assert len(all_reports) >= 7
    for rep in all_reports:
        assert rep.evidence_status == "INSUFFICIENT_DATA"
        assert rep.causal_disclaimer == CAUSALITY_DISCLAIMER
        assert rep.statistical_association["pearson_r"] is None

    # Test real linear correlation computation & persistence on 5 compatible aligned pairs
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="VT_1",
        points=[
            (date(yr, 1, 1), date(yr, 12, 31), str(yr), Decimal(str(100 + i * 10)), Decimal(str(100 + i * 10)))
            for i, yr in enumerate([2019, 2020, 2021, 2022, 2023])
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="VT_2",
        points=[
            (date(yr, 1, 1), date(yr, 12, 31), str(yr), Decimal(str(1000 + i * 20)), Decimal(str(1000 + i * 20)))
            for i, yr in enumerate([2019, 2020, 2021, 2022, 2023])
        ],
    )

    pair_ch = TransmissionChannelDefinition(
        channel_code="test_linear_pair",
        title="Test Linear Association",
        source_indicator_code="WB_POPULATION_TOTAL",
        source_label="Population",
        target_indicator_code="WB_GDP_CONSTANT_2015_USD",
        target_label="Real GDP",
        lag_periods=0,
        economic_theory="Co-movement test channel.",
        limitations_and_alternatives=("Test secular trend confounding limitation.",),
    )
    computed = EconomicTransmissionService.analyze_channel(db_session, pair_ch, region_code="IND")
    assert computed.evidence_status == "SUFFICIENT_COMPATIBLE_DATA"
    assert computed.sample_size == 5
    assert computed.statistical_association["pearson_r"] == 1.0
    assert db_session.execute(select(AnalyticsTransmissionMetric)).scalar_one().sample_size == 5


def test_claim_verification_engine_classifications_and_persistence(db_session):
    # Insert 5 years of India CPI inflation: rises 2020->2022 then falls 2022->2024 (mixed trend)
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_CLAIM",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("6.62"), Decimal("6.62")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.13"), Decimal("5.13")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
        ],
    )
    res_inf = ClaimVerificationService.verify_claim(
        db_session,
        claim_code="IND_INFLATION_CONTINUOUS_5Y",
        claim_text="India's inflation has continuously increased over the last five years.",
    )
    # 2020=6.62 -> 2024=4.95 net negative and fell 3/4 transitions -> REFUTED ("Not supported by available evidence")
    assert res_inf.verdict_status == "REFUTED"
    assert res_inf.classification_label == "Not supported by available evidence"
    assert len(res_inf.contradicting_evidence) == 3
    assert len(res_inf.supporting_evidence) == 1

    # Monotonic increasing series -> SUPPORTED
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="V_CLAIM_POP",
        points=[
            (date(y, 1, 1), date(y, 12, 31), str(y), Decimal(str(1400000000 + i * 10000000)), Decimal(str(1400000000 + i * 10000000)))
            for i, y in enumerate([2020, 2021, 2022, 2023, 2024])
        ],
    )
    res_pop = ClaimVerificationService.verify_claim(
        db_session,
        claim_code="IND_POP_TEST",
        claim_text="India's population continuously increased over the last five years.",
    )
    assert res_pop.verdict_status == "SUPPORTED"
    assert res_pop.classification_label == "Supported by available evidence"

    # Unmapped / unavailable indicator -> UNVERIFIED ("Insufficient evidence")
    res_unv = ClaimVerificationService.verify_claim(
        db_session,
        claim_text="India's semiconductor exports doubled last year.",
    )
    assert res_unv.verdict_status == "UNVERIFIED"
    assert res_unv.classification_label == "Insufficient evidence"
    assert len(db_session.execute(select(EvidenceClaim)).scalars().all()) == 2
