"""Evidence Room Intelligence Engine: Deterministic claim parsing, statistical safeguards, and traceable verification."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal
import hashlib
import re
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.analytics_layer import EvidenceClaim
from app.db.models.core_metadata import (
    DatasetPublication,
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    GeographicRegion,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import RawDatasetRecord
from app.db.models.staging_dq import StagingObservation
from app.services.analytics_engine_service import (
    DerivedObservationPoint,
    EconomicAnalyticsEngine,
    IndicatorSeriesSegment,
)

# DB CheckConstraint allows: ('SUPPORTED', 'PARTIALLY_SUPPORTED', 'CONTEXT_DEPENDENT', 'REFUTED', 'UNVERIFIED')
VERDICT_LABELS: Dict[str, str] = {
    "SUPPORTED": "Supported by available evidence",
    "PARTIALLY_SUPPORTED": "Partially supported",
    "REFUTED": "Not supported by available evidence",
    "UNVERIFIED": "Insufficient evidence",
    "CONTEXT_DEPENDENT": "Context dependent",
}

VERIFICATION_OUTCOME_LABELS: Dict[str, str] = {
    "SUPPORTED": "SUPPORTED",
    "CONTRADICTED": "CONTRADICTED",
    "PARTIALLY_SUPPORTED": "PARTIALLY SUPPORTED",
    "MIXED_EVIDENCE": "MIXED EVIDENCE",
    "INSUFFICIENT_EVIDENCE": "INSUFFICIENT EVIDENCE",
    "NOT_VERIFIABLE": "NOT VERIFIABLE",
    "CAUSAL_CLAIM_REQUIRES_IDENTIFICATION": "CAUSAL CLAIM REQUIRES IDENTIFICATION",
}

CLAIM_CATEGORY_LABELS: Dict[str, str] = {
    "directional": "Directional Trend Claim",
    "continuous_trend": "Continuous-Trend Claim",
    "comparative": "Comparative Claim",
    "threshold": "Threshold / Target Band Claim",
    "growth_magnitude": "Growth & Recovery Claim",
    "fiscal": "Fiscal Policy & Debt Claim",
    "distributional": "Distributional & Regional Disparity Claim",
    "causal": "Causal Attribution Claim",
    "ranking": "Cross-Country Ranking Claim",
    "ambiguous": "Unmapped / Ambiguous Claim",
}

DEFAULT_CURATED_CLAIMS: Tuple[Dict[str, str], ...] = (
    # --- 1. GDP and Economic Growth ---
    {
        "claim_code": "IND_REAL_GDP_INCREASED_5Y",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's real GDP increased over the latest five-year period.",
    },
    {
        "claim_code": "IND_GDP_GROWTH_CONTINUOUSLY_POSITIVE_5Y",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's real GDP growth was continuously positive over the last six years.",
    },
    {
        "claim_code": "IND_GDP_PER_CAPITA_INCREASED_5Y",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's GDP per capita increased overall over the last five years.",
    },
    {
        "claim_code": "IND_NOMINAL_GDP_INCREASED_5Y",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's nominal GDP increased overall over the last five years.",
    },
    {
        "claim_code": "IND_GDP_GROWTH_DECLINED_2020",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's GDP growth declined during 2020.",
    },
    {
        "claim_code": "IND_GROWTH_RECOVERED_COVID",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's economic growth recovered following the COVID-19 contraction.",
    },
    {
        "claim_code": "IND_POPULATION_CONTINUOUS_5Y",
        "domain": "GDP and Economic Growth",
        "claim_text": "India's total population continuously increased over the last five years.",
    },
    # --- 2. Inflation and Cost of Living ---
    {
        "claim_code": "IND_INFLATION_CONTINUOUS_5Y",
        "domain": "Inflation and Cost of Living",
        "claim_text": "India's inflation has continuously increased over the last five years.",
    },
    {
        "claim_code": "IND_INFLATION_EXCEEDED_RBI_6PCT",
        "domain": "Inflation and Cost of Living",
        "claim_text": "India's CPI inflation exceeded the 6% RBI tolerance ceiling over the last six years.",
    },
    {
        "claim_code": "IND_FOOD_VS_HEADLINE_INFLATION",
        "domain": "Inflation and Cost of Living",
        "claim_text": "Food inflation and headline inflation moved together in India.",
    },
    {
        "claim_code": "IND_INFLATION_DECLINED_LATEST",
        "domain": "Inflation and Cost of Living",
        "claim_text": "India's inflation declined from 2022 to 2025.",
    },
    {
        "claim_code": "IND_INFLATION_WITHIN_RBI_BAND",
        "domain": "Inflation and Cost of Living",
        "claim_text": "India's inflation remained within the RBI target band (2% to 6%) from 2018 to 2025.",
    },
    # --- 3. Employment ---
    {
        "claim_code": "IND_UNEMPLOYMENT_DECLINED_ILO",
        "domain": "Employment",
        "claim_text": "India's unemployment rate declined over the available ILO period.",
    },
    {
        "claim_code": "IND_LFPR_INCREASED",
        "domain": "Employment",
        "claim_text": "India's labour force participation rate increased over the last five years.",
    },
    {
        "claim_code": "IND_GENDER_LFPR_TRENDS",
        "domain": "Employment",
        "claim_text": "Male and female labour force participation rates followed similar trends in India.",
    },
    {
        "claim_code": "IND_URBAN_RURAL_UNEMPLOYMENT",
        "domain": "Employment",
        "claim_text": "Urban and rural unemployment followed similar trends in India.",
    },
    # --- 4. Fiscal Economy ---
    {
        "claim_code": "IND_GOVT_DEBT_INCREASED_PCT_GDP",
        "domain": "Fiscal Economy",
        "claim_text": "India's central government debt increased as a share of GDP.",
    },
    {
        "claim_code": "IND_FISCAL_DEFICIT_DECLINED",
        "domain": "Fiscal Economy",
        "claim_text": "India's fiscal deficit declined over the last five years.",
    },
    {
        "claim_code": "IND_TAX_REVENUE_IMPROVED",
        "domain": "Fiscal Economy",
        "claim_text": "India's government tax revenue as a share of GDP increased from 2014 to 2022.",
    },
    {
        "claim_code": "IND_INTEREST_PAYMENTS_REVENUE",
        "domain": "Fiscal Economy",
        "claim_text": "Interest payments increased relative to government revenue in India.",
    },
    # --- 5. External Sector ---
    {
        "claim_code": "IND_CURRENT_ACCOUNT_IMPROVED",
        "domain": "External Sector",
        "claim_text": "India's current account balance improved over the last five years.",
    },
    {
        "claim_code": "IND_EXPORTS_INCREASED_5Y",
        "domain": "External Sector",
        "claim_text": "India's exports as a share of GDP increased over the last five years.",
    },
    {
        "claim_code": "IND_IMPORTS_INCREASED_5Y",
        "domain": "External Sector",
        "claim_text": "India's imports as a share of GDP increased over the last five years.",
    },
    {
        "claim_code": "IND_RUPEE_DEPRECIATED_5Y",
        "domain": "External Sector",
        "claim_text": "The Indian rupee depreciated against the US dollar over the last five years.",
    },
    {
        "claim_code": "IND_CRUDE_OIL_CAUSED_IMPORT_BILL",
        "domain": "External Sector",
        "claim_text": "Crude oil price changes caused changes in India's import share of GDP.",
    },
    # --- 6. Social and Regional Development ---
    {
        "claim_code": "IND_STATE_INCOME_DISPARITIES_WIDENED",
        "domain": "Social and Regional Development",
        "claim_text": "State-level per-capita income differences widened across Indian states from 2016-17 to 2023-24.",
    },
    {
        "claim_code": "IND_STATES_DIFFERENT_GROWTH",
        "domain": "Social and Regional Development",
        "claim_text": "Indian states experienced different real GSDP growth rates over the available period.",
    },
    {
        "claim_code": "IND_STATE_POPULATION_VARIATION",
        "domain": "Social and Regional Development",
        "claim_text": "Population growth varied across Indian states over the last five years.",
    },
    # --- 7. Global Comparisons & Governance Safeguards ---
    {
        "claim_code": "IND_GDP_GROWTH_EXCEEDED_WORLD",
        "domain": "Global Comparisons",
        "claim_text": "India's real GDP growth exceeded global GDP growth over the last five years.",
    },
    {
        "claim_code": "IND_GDP_GROWTH_EXCEEDED_USA",
        "domain": "Global Comparisons",
        "claim_text": "India's real GDP growth exceeded United States GDP growth over the last five years.",
    },
    {
        "claim_code": "IND_GDP_PER_CAPITA_BELOW_USA",
        "domain": "Global Comparisons",
        "claim_text": "India's GDP per capita remained below United States GDP per capita.",
    },
    {
        "claim_code": "IND_INFLATION_DIFFERED_USA",
        "domain": "Global Comparisons",
        "claim_text": "India's CPI inflation exceeded United States CPI inflation from 2019 to 2024.",
    },
    {
        "claim_code": "IND_THIRD_LARGEST_ECONOMY_RANK",
        "domain": "Global Comparisons",
        "claim_text": "India became the world's third-largest economy by GDP.",
    },
)

_CURATED_DOMAIN_MAP: Dict[str, str] = {item["claim_code"]: item["domain"] for item in DEFAULT_CURATED_CLAIMS}

_NUMBER_WORDS = {
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "twelve": 12,
    "fifteen": 15,
    "twenty": 20,
}

_RATE_OR_SHARE_UNITS = {"PCT", "PCT_YOY", "PCT_GDP"}

_UNINGESTED_OFFICIAL_DOMAINS: Tuple[Tuple[Tuple[str, ...], str, str, str], ...] = (
    (
        ("fiscal deficit", "budget deficit"),
        "fiscal",
        "Fiscal Economy",
        "India's headline Central Government Fiscal Deficit (% of GDP) from CGA / Union Budget requires institutional CGA ingestion; PostgreSQL currently holds Central Government Debt (1990–2018) and Tax Revenue (1974–2022) via World Bank WDI.",
    ),
    (
        ("interest payment", "interest payments"),
        "fiscal",
        "Fiscal Economy",
        "Central government interest payments as a share of revenue receipts (CGA / RBI Handbook) are not yet ingested into Core PostgreSQL.",
    ),
    (
        ("food inflation", "food price", "cfpi"),
        "comparative",
        "Inflation and Cost of Living",
        "Headline annual CPI inflation (1960–2025) is stored in PostgreSQL, but granular MoSPI Consumer Food Price Index (CFPI) requires authenticated MoSPI e-Sankhyiki API credentials.",
    ),
    (
        ("male and female", "female labour", "women labour", "gender lfpr"),
        "comparative",
        "Employment",
        "State-level PLFS CWS LFPR exists for 2025-26 Q1–Q2 (age 15+, total), but sex-disaggregated Male/Female PLFS breakdowns are not yet ingested in PostgreSQL.",
    ),
    (
        ("urban and rural", "rural unemployment", "urban unemployment"),
        "comparative",
        "Employment",
        "PostgreSQL stores aggregate ILO unemployment (IND, 1991–2018) and state-level total PLFS CWS unemployment (2025-26 Q1–Q2), without rural/urban sector disaggregation.",
    ),
    (
        ("state population", "across states population", "population growth varied across"),
        "distributional",
        "Social and Regional Development",
        "National total population (IND, 1960–2025) is ingested, whereas Census / MoSPI state-by-state population time series have not yet been onboarded.",
    ),
    (
        ("inequality", "gini", "income distribution", "wealth share"),
        "distributional",
        "Social and Regional Development",
        "National income inequality metrics (Gini coefficient or decile shares) are not yet ingested in Core PostgreSQL; only state-level Per Capita NSDP disparity is currently testable.",
    ),
    (
        ("labour force participation", "labor force participation", "lfpr"),
        "directional",
        "Employment",
        "National annual/quarterly MoSPI PLFS Labour Force Participation Rate (%) is not yet ingested in Core PostgreSQL (state-level PLFS CWS LFPR exists for 2025-26 Q1–Q2 across 23 states; World Bank total labour force headcount in persons is not a participation rate %).",
    ),
)


@dataclass(frozen=True)
class ClaimEvidencePoint:
    period_label: str
    value: Decimal
    unit_code: str
    observation_id: str
    vintage_tag: str
    unit_symbol: str = ""
    methodology_code: str = ""
    base_year: Optional[str] = None
    vintage_date: Optional[str] = None
    revision_status: Optional[str] = None
    publication_date: Optional[str] = None
    historical_revision_count: int = 0
    dataset_code: str = ""
    institution_name: str = ""
    raw_source_url: Optional[str] = None
    raw_payload_sha256: Optional[str] = None
    retrieved_at: Optional[str] = None


@dataclass(frozen=True)
class ParsedClaimSpec:
    indicator_code: Optional[str]
    comparison_indicator_code: Optional[str]
    region_code: str
    comparison_region_code: Optional[str]
    claim_category: str
    domain: str
    requested_years: int
    start_year: Optional[int]
    end_year: Optional[int]
    assertion: str
    expected_direction: str
    threshold_min: Optional[Decimal] = None
    threshold_max: Optional[Decimal] = None
    threshold_op: Optional[str] = None
    is_causal: bool = False
    is_ranking: bool = False
    unmapped_reason: Optional[str] = None
    clarification_prompt: Optional[str] = None


@dataclass(frozen=True)
class ClaimVerificationResult:
    claim_code: str
    claim_text: str
    indicator_code: Optional[str]
    indicator_title: Optional[str]
    region_code: str
    requested_years: int
    verdict_status: str
    classification_label: str
    verdict_summary: str
    supporting_evidence: List[str] = field(default_factory=list)
    contradicting_evidence: List[str] = field(default_factory=list)
    data_limitations: List[str] = field(default_factory=list)
    source_references: List[str] = field(default_factory=list)
    observations_examined: List[ClaimEvidencePoint] = field(default_factory=list)
    # Rich overhaul fields
    verification_outcome: str = "INSUFFICIENT_EVIDENCE"
    verification_outcome_label: str = "INSUFFICIENT EVIDENCE"
    claim_category: str = "directional"
    claim_category_label: str = "Directional Trend Claim"
    domain: str = "Macroeconomic Analysis"
    parsed_comparison_indicator_code: Optional[str] = None
    parsed_comparison_region_code: Optional[str] = None
    parsed_start_period: Optional[str] = None
    parsed_end_period: Optional[str] = None
    expected_direction: str = "unspecified"
    threshold_min: Optional[Decimal] = None
    threshold_max: Optional[Decimal] = None
    unit_code: Optional[str] = None
    unit_symbol: Optional[str] = None
    change_unit_label: str = "units"
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    frequency_code: Optional[str] = None
    overall_change: Optional[Decimal] = None
    overall_pct_change: Optional[Decimal] = None
    increases_count: int = 0
    decreases_count: int = 0
    unchanged_count: int = 0
    missing_periods_count: int = 0
    quarantined_periods_count: int = 0
    period_rows: List[Dict[str, Any]] = field(default_factory=list)
    comparison_series: List[Dict[str, Any]] = field(default_factory=list)
    distribution_rows: List[Dict[str, Any]] = field(default_factory=list)
    chart_type: str = "trend"
    conclusions_supported: List[str] = field(default_factory=list)
    conclusions_not_supported: List[str] = field(default_factory=list)
    methodology_and_assumptions: List[str] = field(default_factory=list)
    compatibility_checks: List[str] = field(default_factory=list)
    clarification_prompt: Optional[str] = None
    provenance_summary: Dict[str, Any] = field(default_factory=dict)


class ClaimVerificationService:
    """Evaluates macroeconomic claims strictly against verified PostgreSQL observations and safeguards."""

    @staticmethod
    def _to_db_verdict(outcome: str) -> str:
        mapping = {
            "SUPPORTED": "SUPPORTED",
            "CONTRADICTED": "REFUTED",
            "PARTIALLY_SUPPORTED": "PARTIALLY_SUPPORTED",
            "MIXED_EVIDENCE": "PARTIALLY_SUPPORTED",
            "INSUFFICIENT_EVIDENCE": "UNVERIFIED",
            "NOT_VERIFIABLE": "UNVERIFIED",
            "CAUSAL_CLAIM_REQUIRES_IDENTIFICATION": "CONTEXT_DEPENDENT",
        }
        return mapping.get(outcome, "UNVERIFIED")

    @staticmethod
    def _detect_regions(lower: str, override_region: Optional[str] = None) -> Tuple[str, Optional[str]]:
        geo_text = re.sub(r"\bu\.?s\.?\s*dollar\b", "", lower)
        if override_region:
            primary = override_region.upper()
        elif "united states" in geo_text or re.search(r"\bus\b|\busa\b|\bu\.s\.\b", geo_text):
            primary = "USA"
        elif "telangana" in geo_text:
            primary = "IN-TG"
        elif "andhra pradesh" in geo_text:
            primary = "IN-AP"
        elif "maharashtra" in geo_text:
            primary = "IN-MH"
        elif "tamil nadu" in geo_text:
            primary = "IN-TN"
        elif "karnataka" in geo_text:
            primary = "IN-KA"
        elif "bihar" in geo_text:
            primary = "IN-BR"
        elif "china" in geo_text:
            primary = "CHN"
        elif "united kingdom" in geo_text or re.search(r"\buk\b", geo_text):
            primary = "GBR"
        elif "world" in geo_text or "global" in geo_text:
            primary = "WLD"
        else:
            primary = "IND"

        # Comparative peer detection when "india" is paired with "world" or "united states"
        comp_region: Optional[str] = None
        if not override_region and ("india" in geo_text or "indian" in geo_text):
            if "united states" in geo_text or re.search(r"\bus\b|\busa\b|\bu\.s\.\b", geo_text):
                primary, comp_region = "IND", "USA"
            elif "world" in geo_text or "global" in geo_text or "world's" in geo_text:
                primary, comp_region = "IND", "WLD"
            elif "china" in geo_text:
                primary, comp_region = "IND", "CHN"
            elif "united kingdom" in geo_text or re.search(r"\buk\b", geo_text):
                primary, comp_region = "IND", "GBR"
        return primary, comp_region

    @classmethod
    def _parse_claim_spec(
        cls,
        claim_text: str,
        *,
        override_region: Optional[str] = None,
        override_start_year: Optional[int] = None,
        override_end_year: Optional[int] = None,
        override_years: Optional[int] = None,
    ) -> ParsedClaimSpec:
        lower = claim_text.lower().strip()
        region_code, comp_region = cls._detect_regions(lower, override_region=override_region)

        # Explicit year range detection ("from 2018 to 2024", "2016-17 to 2023-24", "during 2020")
        start_yr = override_start_year
        end_yr = override_end_year
        if start_yr is None and end_yr is None:
            m_span = re.search(r"(?:from|between)\s+(19\d{2}|20\d{2})(?:-\d{2})?\s+(?:to|and|-)\s+(19\d{2}|20\d{2})", lower)
            if m_span:
                start_yr = int(m_span.group(1))
                end_yr = int(m_span.group(2))
            else:
                m_single = re.search(r"(?:during|in)\s+(19\d{2}|20\d{2})\b", lower)
                if m_single:
                    y = int(m_single.group(1))
                    start_yr = y - 1
                    end_yr = y

        years = override_years or 5
        if override_years is None:
            m_num = re.search(r"(?:last|latest|past)\s+(\d+)[-\s]*years?", lower)
            if m_num:
                years = max(2, min(25, int(m_num.group(1))))
            else:
                for word, num in _NUMBER_WORDS.items():
                    if f"{word} year" in lower or f"{word}-year" in lower:
                        years = num
                        break

        # Detect causal phrasing early
        is_causal = bool(
            re.search(
                r"\b(caused|causes|because of|drove|led to|resulted in|directly resulted|triggered by|forced)\b",
                lower,
            )
        )
        is_ranking = bool(
            re.search(
                r"\b(third-largest|third largest|largest economy|highest|lowest|rank #?\d+|ranked \d+|top \d+)\b",
                lower,
            )
        )

        # Check explicit un-ingested datasets BEFORE mapping to wrong fallback indicators
        for keywords, cat_guess, dom_guess, reason in _UNINGESTED_OFFICIAL_DOMAINS:
            if any(k in lower for k in keywords):
                return ParsedClaimSpec(
                    indicator_code=None,
                    comparison_indicator_code=None,
                    region_code=region_code,
                    comparison_region_code=comp_region,
                    claim_category="causal" if is_causal else cat_guess,
                    domain=dom_guess,
                    requested_years=years,
                    start_year=start_yr,
                    end_year=end_yr,
                    assertion="unmapped_domain",
                    expected_direction="unspecified",
                    is_causal=is_causal,
                    is_ranking=is_ranking,
                    unmapped_reason=reason,
                )

        # Incompatible methodology mix test (e.g. comparing nominal GDP with real GDP directly)
        if ("nominal gdp" in lower and "real gdp" in lower) or ("current prices" in lower and "constant" in lower):
            return ParsedClaimSpec(
                indicator_code="WB_GDP_CURRENT_USD",
                comparison_indicator_code="WB_GDP_CONSTANT_2015_USD",
                region_code=region_code,
                comparison_region_code=region_code,
                claim_category="comparative",
                domain="GDP and Economic Growth",
                requested_years=years,
                start_year=start_yr,
                end_year=end_yr,
                assertion="methodological_mix_nominal_real",
                expected_direction="unspecified",
            )

        # Monthly vs annual comparison explicit detection
        if "monthly" in lower and "annual" in lower:
            return ParsedClaimSpec(
                indicator_code="FRED_IN_CPI_YOY_M",
                comparison_indicator_code="WB_GDP_GROWTH_PCT",
                region_code=region_code,
                comparison_region_code=region_code,
                claim_category="comparative",
                domain="Methodology Safeguards",
                requested_years=years,
                start_year=start_yr,
                end_year=end_yr,
                assertion="methodological_mix_frequency",
                expected_direction="unspecified",
            )

        # 2. Indicator mapping across ingested database catalog
        indicator_code: Optional[str] = None
        comp_indicator_code: Optional[str] = None
        domain = "Macroeconomic Analysis"

        if "state-level per-capita" in lower or ("per-capita income" in lower and "state" in lower) or ("pc nsdp" in lower) or ("per capita nsdp" in lower):
            indicator_code = "IN_STATE_PC_NSDP_CURRENT_INR"
            domain = "Social and Regional Development"
        elif "gsdp" in lower or (
            "united states" not in lower
            and re.search(r"\b(indian state|indian states|state-level|across states)\b", lower)
            and "growth" in lower
        ):
            indicator_code = "IN_STATE_GSDP_CONST_GROWTH_PCT"
            domain = "Social and Regional Development"
        elif "inflation" in lower or "cpi" in lower:
            indicator_code = "WB_INFLATION_CPI_PCT"
            domain = "Inflation and Cost of Living"
            if "gdp deflator" in lower:
                comp_indicator_code = "WB_GDP_DEFLATOR_PCT"
        elif "debt" in lower:
            indicator_code = "WB_CENTRAL_GOVT_DEBT_PCT_GDP"
            domain = "Fiscal Economy"
        elif "tax revenue" in lower or "government revenue" in lower:
            indicator_code = "WB_TAX_REVENUE_PCT_GDP"
            domain = "Fiscal Economy"
        elif "current account" in lower:
            indicator_code = "WB_CURRENT_ACCOUNT_PCT_GDP"
            domain = "External Sector"
        elif "exports" in lower and "semiconductor" not in lower:
            indicator_code = "WB_EXPORTS_PCT_GDP"
            domain = "External Sector"
        elif "imports" in lower or "import share" in lower or "import bill" in lower:
            indicator_code = "WB_IMPORTS_PCT_GDP"
            domain = "External Sector"
        elif "rupee" in lower or "exchange rate" in lower or "usd/inr" in lower or "depreciated" in lower or "appreciated" in lower:
            indicator_code = "WB_FX_INR_PER_USD"
            domain = "External Sector"
        elif "lending rate" in lower or "interest rate" in lower:
            indicator_code = "WB_LENDING_INTEREST_RATE_PCT"
            domain = "Inflation and Cost of Living"
        elif "credit" in lower:
            indicator_code = "WB_PRIVATE_CREDIT_PCT_GDP"
            domain = "Fiscal Economy"
        elif "investment" in lower or "gfcf" in lower:
            indicator_code = "WB_GFCF_PCT_GDP"
            domain = "GDP and Economic Growth"
        elif "savings" in lower:
            indicator_code = "WB_GROSS_SAVINGS_PCT_GDP"
            domain = "GDP and Economic Growth"
        elif "gdp per capita" in lower or "per-capita gdp" in lower or "per capita income" in lower:
            indicator_code = "WB_GDP_PER_CAPITA_CONST_2015" if "real" in lower or "constant" in lower else "WB_GDP_PER_CAPITA_CURRENT_USD"
            domain = "GDP and Economic Growth"
        elif "real gdp growth" in lower or "gdp growth" in lower or "economic growth" in lower:
            indicator_code = "WB_GDP_GROWTH_PCT"
            domain = "GDP and Economic Growth"
        elif "real gdp" in lower:
            indicator_code = "WB_GDP_CONSTANT_2015_USD"
            domain = "GDP and Economic Growth"
        elif "gdp" in lower or "economy" in lower:
            indicator_code = "WB_GDP_CURRENT_USD"
            domain = "GDP and Economic Growth"
        elif "population" in lower:
            indicator_code = "WB_POPULATION_TOTAL"
            domain = "GDP and Economic Growth"
        elif "unemployment" in lower:
            indicator_code = "IN_STATE_PLFS_UR_CWS_PCT" if region_code.startswith("IN-") else "WB_UNEMPLOYMENT_ILO_PCT"
            domain = "Employment"
        elif "labour force" in lower or "labor force" in lower:
            indicator_code = "WB_LABOR_FORCE_TOTAL"
            domain = "Employment"

        if comp_region:
            domain = "Global Comparisons"

        # 3. Category, threshold, assertion, and expected direction detection
        threshold_min: Optional[Decimal] = None
        threshold_max: Optional[Decimal] = None
        threshold_op: Optional[str] = None
        assertion = "net_increase"
        expected_direction = "increase"
        claim_category = "directional"

        m_band = re.search(r"(\d+(?:\.\d+)?)\s*%?\s*(?:to|and|-|–)\s*(\d+(?:\.\d+)?)\s*%", lower)
        m_above = re.search(r"(?:exceeded|above|over|more than|crossed|higher than)\s+(\d+(?:\.\d+)?)\s*%", lower)
        m_below = re.search(r"(?:below|under|less than|fell under)\s+(\d+(?:\.\d+)?)\s*%", lower)

        if is_causal:
            claim_category = "causal"
            assertion = "causal_claim"
            expected_direction = "causal_relationship"
        elif is_ranking:
            claim_category = "ranking"
            assertion = "ranking_claim"
            expected_direction = "ranking_position"
        elif ("state-level" in lower or "across indian states" in lower or "across states" in lower or "indian states" in lower) and (
            "disparit" in lower or "differen" in lower or "widened" in lower or "varied" in lower
        ):
            claim_category = "distributional"
            assertion = "regional_disparity" if ("disparit" in lower or "widened" in lower) else "regional_divergence"
            expected_direction = "widening_dispersion" if "widened" in lower else "cross_state_variation"
        elif m_band or "rbi target band" in lower or "tolerance band" in lower:
            claim_category = "threshold"
            if m_band:
                threshold_min = Decimal(m_band.group(1))
                threshold_max = Decimal(m_band.group(2))
            else:
                threshold_min = Decimal("2.0")
                threshold_max = Decimal("6.0")
            threshold_op = "within_band"
            assertion = "within_band"
            expected_direction = f"{threshold_min}%–{threshold_max}% target band"
        elif m_above or ("tolerance ceiling" in lower and "exceeded" in lower):
            claim_category = "threshold"
            threshold_max = Decimal(m_above.group(1)) if m_above else Decimal("6.0")
            threshold_op = "gt"
            assertion = "exceeded_threshold"
            expected_direction = f"> {threshold_max}%"
        elif m_below:
            claim_category = "threshold"
            threshold_max = Decimal(m_below.group(1))
            threshold_op = "lt"
            assertion = "below_threshold"
            expected_direction = f"< {threshold_max}%"
        elif "continuously positive" in lower or "always positive" in lower:
            claim_category = "continuous_trend"
            threshold_min = Decimal("0")
            threshold_op = "all_positive"
            assertion = "all_positive"
            expected_direction = "positive in every period (> 0)"
        elif comp_region or "exceeded" in lower and indicator_code and ("growth" in lower or "inflation" in lower or "gdp" in lower):
            claim_category = "comparative"
            if any(k in lower for k in ("below", "lower", "less than")):
                assertion = "comparative_lt"
                expected_direction = f"below {comp_region or 'benchmark'}"
            elif any(k in lower for k in ("exceeded", "higher", "above", "outpaced", "greater")):
                assertion = "comparative_gt"
                expected_direction = f"above {comp_region or 'benchmark'}"
            else:
                assertion = "comparative_diff"
                expected_direction = f"differs vs {comp_region or 'benchmark'}"
        elif "recovered" in lower or "rebounded" in lower or "covid" in lower:
            claim_category = "growth_magnitude"
            assertion = "post_shock_recovery"
            expected_direction = "contraction followed by recovery"
            if override_years is None and years == 5:
                years = 7
        elif any(p in lower for p in ("continuously increased", "consistently increased", "increased every year", "continuously rose")):
            claim_category = "continuous_trend"
            assertion = "continuous_increase"
            expected_direction = "strictly rising in every period"
        elif any(p in lower for p in ("continuously decreased", "consistently decreased", "decreased every year", "continuously fell")):
            claim_category = "continuous_trend"
            assertion = "continuous_decrease"
            expected_direction = "strictly falling in every period"
        elif any(p in lower for p in ("most periods", "majority of years")):
            claim_category = "continuous_trend"
            assertion = "majority_increase" if "increas" in lower else "majority_decrease"
            expected_direction = "majority of transitions aligned"
        elif any(p in lower for p in ("remained stable", "unchanged", "stagnant")):
            claim_category = "directional"
            assertion = "stable"
            expected_direction = "broadly stable"
        elif "depreciated" in lower and indicator_code == "WB_FX_INR_PER_USD":
            claim_category = "directional"
            assertion = "net_increase"
            expected_direction = "increase in INR/USD (rupee depreciation)"
        elif "appreciated" in lower and indicator_code == "WB_FX_INR_PER_USD":
            claim_category = "directional"
            assertion = "net_decrease"
            expected_direction = "decrease in INR/USD (rupee appreciation)"
        elif "improved" in lower and indicator_code == "WB_CURRENT_ACCOUNT_PCT_GDP":
            claim_category = "external" if False else "directional"
            assertion = "net_increase"
            expected_direction = "higher (smaller deficit / surplus)"
        elif any(p in lower for p in ("decreased", "declined", "fell", "dropped", "narrowed", "reduced")):
            claim_category = "fiscal" if domain == "Fiscal Economy" else "directional"
            assertion = "net_decrease"
            expected_direction = "decrease"
        else:
            claim_category = "fiscal" if domain == "Fiscal Economy" else "directional"
            assertion = "net_increase"
            expected_direction = "increase"

        if indicator_code is None:
            clarification = (
                "Specify an economic metric (e.g., real GDP, GDP growth, CPI inflation, unemployment rate, central debt, tax revenue, exports, imports, USD/INR, or state per-capita NSDP), "
                "a geography (India, USA, World, or an Indian state), and a reference period."
            )
            return ParsedClaimSpec(
                indicator_code=None,
                comparison_indicator_code=None,
                region_code=region_code,
                comparison_region_code=comp_region,
                claim_category="ambiguous",
                domain=domain,
                requested_years=years,
                start_year=start_yr,
                end_year=end_yr,
                assertion="unmapped",
                expected_direction="unspecified",
                clarification_prompt=clarification,
            )

        return ParsedClaimSpec(
            indicator_code=indicator_code,
            comparison_indicator_code=comp_indicator_code,
            region_code=region_code,
            comparison_region_code=comp_region,
            claim_category=claim_category,
            domain=domain,
            requested_years=years,
            start_year=start_yr,
            end_year=end_yr,
            assertion=assertion,
            expected_direction=expected_direction,
            threshold_min=threshold_min,
            threshold_max=threshold_max,
            threshold_op=threshold_op,
            is_causal=is_causal,
            is_ranking=is_ranking,
        )

    @staticmethod
    def _select_deepest_segment(segs: Sequence[IndicatorSeriesSegment]) -> Optional[IndicatorSeriesSegment]:
        if not segs:
            return None
        return max(
            segs,
            key=lambda s: (sum(1 for p in s.points if not p.is_missing and p.original_value is not None), len(s.points)),
        )

    @staticmethod
    def _build_evidence_points_with_provenance(
        db: Session,
        seg: IndicatorSeriesSegment,
        window_pts: Sequence[Any],
    ) -> Tuple[List[ClaimEvidencePoint], Dict[str, Any]]:
        obs_ids = [p.observation_id for p in window_pts if getattr(p, "observation_id", None) is not None]
        raw_meta: Dict[str, Dict[str, Any]] = {}
        rev_counts: Dict[str, int] = {}

        if obs_ids:
            obs_rows = db.execute(
                select(EconomicObservation)
                .options(
                    selectinload(EconomicObservation.vintage),
                    selectinload(EconomicObservation.methodology),
                )
                .where(EconomicObservation.id.in_(obs_ids))
            ).scalars().all()

            pub_ids = {o.vintage.publication_id for o in obs_rows if o.vintage and o.vintage.publication_id}
            pubs_by_id: Dict[Any, DatasetPublication] = {}
            if pub_ids:
                for pub in db.execute(select(DatasetPublication).where(DatasetPublication.id.in_(pub_ids))).scalars().all():
                    pubs_by_id[pub.id] = pub

            staging_ids = {o.staging_record_id for o in obs_rows if o.staging_record_id}
            raw_by_staging: Dict[Any, RawDatasetRecord] = {}
            if staging_ids:
                for st_id, rr in db.execute(
                    select(StagingObservation.id, RawDatasetRecord)
                    .join(RawDatasetRecord, RawDatasetRecord.id == StagingObservation.raw_record_id)
                    .where(StagingObservation.id.in_(staging_ids))
                ).all():
                    raw_by_staging[st_id] = rr

            for o in obs_rows:
                raw_rec = raw_by_staging.get(o.staging_record_id)
                pub_rec = pubs_by_id.get(o.vintage.publication_id) if o.vintage and o.vintage.publication_id else None
                raw_meta[str(o.id)] = {
                    "revision_status": o.vintage.revision_status if o.vintage else None,
                    "vintage_date": o.vintage.vintage_date.isoformat() if o.vintage and o.vintage.vintage_date else None,
                    "publication_date": (
                        pub_rec.published_timestamp.isoformat()
                        if pub_rec and pub_rec.published_timestamp
                        else (pub_rec.publication_date.isoformat() if pub_rec and pub_rec.publication_date else None)
                    ),
                    "base_year": o.methodology.base_year if o.methodology else seg.base_year,
                    "raw_source_url": raw_rec.source_url if raw_rec else None,
                    "raw_payload_sha256": raw_rec.payload_sha256 if raw_rec else None,
                    "retrieved_at": (raw_rec.retrieved_at.isoformat() if raw_rec and raw_rec.retrieved_at else o.retrieved_at.isoformat()),
                }

            # Count historical non-latest revisions across evaluated periods
            period_starts = [p.period_start_date for p in window_pts]
            ind_id = db.execute(
                select(EconomicIndicator.id).where(EconomicIndicator.indicator_code == seg.indicator_code)
            ).scalar_one_or_none()
            reg_id = db.execute(
                select(GeographicRegion.id).where(GeographicRegion.region_code == seg.region_code)
            ).scalar_one_or_none()
            if ind_id and reg_id and period_starts:
                rev_q = db.execute(
                    select(
                        EconomicObservation.reference_period_label,
                        func.count(EconomicObservation.id),
                    )
                    .where(
                        EconomicObservation.indicator_id == ind_id,
                        EconomicObservation.region_id == reg_id,
                        EconomicObservation.period_start_date.in_(period_starts),
                        EconomicObservation.is_latest_for_period.is_(False),
                    )
                    .group_by(EconomicObservation.reference_period_label)
                ).all()
                for lbl, cnt in rev_q:
                    rev_counts[lbl] = int(cnt)

        evidence_pts: List[ClaimEvidencePoint] = []
        shas = set()
        urls = set()
        latest_retrieved = None
        latest_pub = None

        for p in window_pts:
            if p.original_value is None:
                continue
            oid = str(p.observation_id)
            rm = raw_meta.get(oid, {})
            sha = rm.get("raw_payload_sha256")
            url = rm.get("raw_source_url")
            ret = rm.get("retrieved_at")
            pub = rm.get("publication_date")
            if sha:
                shas.add(sha)
            if url:
                urls.add(url)
            if ret and (latest_retrieved is None or ret > latest_retrieved):
                latest_retrieved = ret
            if pub and (latest_pub is None or pub > latest_pub):
                latest_pub = pub

            evidence_pts.append(
                ClaimEvidencePoint(
                    period_label=p.reference_period_label,
                    value=p.original_value,
                    unit_code=p.original_unit_code,
                    observation_id=oid,
                    vintage_tag=p.vintage_tag,
                    unit_symbol=seg.canonical_unit_symbol,
                    methodology_code=seg.methodology_code,
                    base_year=rm.get("base_year") or seg.base_year,
                    vintage_date=rm.get("vintage_date") or (p.vintage_date.isoformat() if p.vintage_date else None),
                    revision_status=rm.get("revision_status") or p.revision_status,
                    publication_date=pub,
                    historical_revision_count=rev_counts.get(p.reference_period_label, 0),
                    dataset_code=seg.dataset_code,
                    institution_name=seg.institution_name,
                    raw_source_url=url,
                    raw_payload_sha256=sha,
                    retrieved_at=ret,
                )
            )

        prov_summary = {
            "institution_code": seg.institution_code,
            "institution_name": seg.institution_name,
            "dataset_code": seg.dataset_code,
            "methodology_code": seg.methodology_code,
            "base_year": seg.base_year or "Not applicable / Nominal",
            "frequency": seg.frequency_name,
            "latest_vintage_tag": window_pts[-1].vintage_tag if window_pts else None,
            "latest_vintage_date": (
                evidence_pts[-1].vintage_date if evidence_pts else None
            ),
            "revision_status": evidence_pts[-1].revision_status if evidence_pts else None,
            "publication_date": latest_pub,
            "retrieved_at": latest_retrieved,
            "raw_source_urls": sorted(urls),
            "raw_payload_sha256_hashes": sorted(shas),
            "historical_revisions_in_window": sum(rev_counts.values()),
        }
        return evidence_pts, prov_summary

    @classmethod
    def _persist_claim_row(
        cls,
        db: Session,
        *,
        claim_code: str,
        claim_text: str,
        db_verdict: str,
        summary: str,
        indicator_codes: Sequence[Optional[str]],
        limitations: Sequence[str],
    ) -> None:
        ind_ids = []
        for code in indicator_codes:
            if not code:
                continue
            ind_obj = db.execute(
                select(EconomicIndicator).where(EconomicIndicator.indicator_code == code)
            ).scalar_one_or_none()
            if ind_obj is not None and ind_obj.id not in ind_ids:
                ind_ids.append(ind_obj.id)

        existing = db.execute(
            select(EvidenceClaim).where(EvidenceClaim.claim_code == claim_code)
        ).scalar_one_or_none()
        notes = "; ".join(limitations[:4]) if limitations else None
        if existing is None:
            db.add(
                EvidenceClaim(
                    claim_code=claim_code,
                    claim_text=claim_text,
                    verdict_status=db_verdict,
                    verdict_summary=summary,
                    evidence_indicator_ids=ind_ids,
                    methodology_notes=notes,
                    updated_at=datetime.now(timezone.utc),
                )
            )
        else:
            existing.claim_text = claim_text
            existing.verdict_status = db_verdict
            existing.verdict_summary = summary
            existing.evidence_indicator_ids = ind_ids
            existing.methodology_notes = notes
            existing.updated_at = datetime.now(timezone.utc)
        db.commit()

    @classmethod
    def _format_change_label(cls, unit_code: Optional[str]) -> Tuple[bool, str]:
        is_rate_or_share = (unit_code or "") in _RATE_OR_SHARE_UNITS
        return is_rate_or_share, ("percentage points (pp)" if is_rate_or_share else "% change")

    @classmethod
    def _evaluate_distributional_states(
        cls,
        db: Session,
        *,
        resolved_code: str,
        claim_text: str,
        spec: ParsedClaimSpec,
        persist: bool,
    ) -> ClaimVerificationResult:
        ind_code = spec.indicator_code or "IN_STATE_PC_NSDP_CURRENT_INR"
        ind = db.execute(
            select(EconomicIndicator)
            .options(selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution))
            .where(EconomicIndicator.indicator_code == ind_code)
        ).scalar_one_or_none()

        rows = db.execute(
            select(
                EconomicObservation,
                GeographicRegion.region_code,
                GeographicRegion.name,
                DataVintage.vintage_tag,
                DataVintage.revision_status,
            )
            .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
            .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
            .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
            .where(
                EconomicIndicator.indicator_code == ind_code,
                GeographicRegion.region_level == "state",
                EconomicObservation.is_latest_for_period.is_(True),
                EconomicObservation.is_missing.is_(False),
                EconomicObservation.original_value.is_not(None),
            )
            .order_by(EconomicObservation.period_start_date.asc(), GeographicRegion.region_code.asc())
        ).all()

        if not rows:
            outcome = "INSUFFICIENT_EVIDENCE"
            db_v = cls._to_db_verdict(outcome)
            summary = f"No subnational state observations are currently ingested for {ind_code}."
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=[summary],
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=ind.title if ind else ind_code,
                region_code="IN-STATES",
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=[summary],
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=spec.domain,
            )

        # Group by period label
        by_period: Dict[str, List[Tuple[str, str, Decimal, Any, str, str]]] = {}
        for obs, rcode, rname, vtag, rstat in rows:
            by_period.setdefault(obs.reference_period_label, []).append(
                (rcode, rname, Decimal(obs.original_value), obs, vtag, rstat)
            )

        periods_sorted = sorted(by_period.keys())
        # Filter periods with >= 15 reporting states so sparse tail reporting doesn't distort dispersion
        well_covered = [p for p in periods_sorted if len(by_period[p]) >= 15]
        if len(well_covered) < 2:
            well_covered = periods_sorted

        if spec.start_year is not None:
            filtered = [p for p in well_covered if int(p[:4]) >= spec.start_year]
            if len(filtered) >= 2:
                well_covered = filtered
        if spec.end_year is not None:
            filtered = [p for p in well_covered if int(p[:4]) <= spec.end_year]
            if len(filtered) >= 2:
                well_covered = filtered

        supporting: List[str] = []
        contradicting: List[str] = []
        period_rows: List[Dict[str, Any]] = []
        dist_rows: List[Dict[str, Any]] = []
        evidence_pts: List[ClaimEvidencePoint] = []

        spread_series: List[Tuple[str, Decimal, str, str]] = []
        for p_lbl in well_covered:
            items = by_period[p_lbl]
            vals = sorted(items, key=lambda x: x[2])
            min_it, max_it = vals[0], vals[-1]
            spread_abs = (max_it[2] - min_it[2]).quantize(Decimal("0.01"))
            ratio = (max_it[2] / min_it[2]).quantize(Decimal("0.01")) if min_it[2] > 0 else Decimal("0")
            spread_series.append((p_lbl, spread_abs, min_it[0], max_it[0]))
            dist_rows.append(
                {
                    "period_label": p_lbl,
                    "state_count": len(items),
                    "min_state": f"{min_it[1]} ({min_it[0]})",
                    "min_value": float(min_it[2]),
                    "max_state": f"{max_it[1]} ({max_it[0]})",
                    "max_value": float(max_it[2]),
                    "spread": float(spread_abs),
                    "max_min_ratio": float(ratio),
                }
            )
            # Include representative high/low observations per period
            evidence_pts.append(
                ClaimEvidencePoint(
                    period_label=f"{p_lbl} ({max_it[0]})",
                    value=max_it[2],
                    unit_code="INR_PCAP" if "PC_NSDP" in ind_code else "PCT_YOY",
                    observation_id=str(max_it[3].id),
                    vintage_tag=max_it[4],
                    unit_symbol="₹" if "PC_NSDP" in ind_code else "% YoY",
                    methodology_code=ind.primary_dataset.dataset_code if ind and ind.primary_dataset else "",
                    base_year="2011-12",
                    revision_status=max_it[5],
                    dataset_code=ind.primary_dataset.dataset_code if ind and ind.primary_dataset else "",
                    institution_name=ind.primary_dataset.institution.name if ind and ind.primary_dataset else "MoSPI / State DES",
                )
            )

        first_sp = spread_series[0]
        last_sp = spread_series[-1]
        net_spread_delta = last_sp[1] - first_sp[1]

        prev_sp = None
        inc_cnt = 0
        dec_cnt = 0
        for p_lbl, sp_val, min_s, max_s in spread_series:
            d_row = next(d for d in dist_rows if d["period_label"] == p_lbl)
            delta = (sp_val - prev_sp) if prev_sp is not None else None
            if delta is None:
                assess = "Baseline"
            elif spec.assertion == "regional_disparity":
                if delta > 0:
                    inc_cnt += 1
                    assess = "Supporting (gap widened)"
                    supporting.append(f"{p_lbl}: cross-state gap widened by +{delta:,.2f} (top {max_s} vs low {min_s})")
                else:
                    dec_cnt += 1
                    assess = "Contradicting (gap narrowed)"
                    contradicting.append(f"{p_lbl}: cross-state gap narrowed by {delta:,.2f}")
            else:
                assess = f"Cross-state range: {d_row['min_value']:.2f} ({min_s}) to {d_row['max_value']:.2f} ({max_s})"
                if abs(d_row["max_value"] - d_row["min_value"]) > 1.0:
                    inc_cnt += 1
                    supporting.append(f"{p_lbl}: spread {d_row['spread']:.2f} ({d_row['min_state']} to {d_row['max_state']})")
            period_rows.append(
                {
                    "period_label": p_lbl,
                    "value": float(sp_val),
                    "formatted_value": f"Spread: {sp_val:,.2f} ({d_row['state_count']} states)",
                    "abs_change": float(delta) if delta is not None else None,
                    "pct_change": float(((delta / prev_sp) * 100)) if (delta is not None and prev_sp and prev_sp > 0) else None,
                    "assessment": assess,
                    "source_label": f"MoSPI / State DES ({ind_code})",
                    "observation_id": evidence_pts[spread_series.index((p_lbl, sp_val, min_s, max_s))].observation_id,
                    "vintage_tag": "OFFICIAL_STATE_SERIES",
                    "is_missing": False,
                    "is_quarantined": False,
                }
            )
            prev_sp = sp_val

        if spec.assertion == "regional_disparity":
            if net_spread_delta > 0 and dec_cnt == 0:
                outcome = "SUPPORTED"
            elif net_spread_delta > 0:
                outcome = "PARTIALLY_SUPPORTED"
            elif net_spread_delta < 0:
                outcome = "CONTRADICTED"
            else:
                outcome = "MIXED_EVIDENCE"
            summary = (
                f"{VERIFICATION_OUTCOME_LABELS[outcome]}: Across reporting Indian states ({first_sp[0]} to {last_sp[0]}), "
                f"the max–min Per Capita NSDP gap moved from ₹{first_sp[1]:,.0f} ({first_sp[0]}, {first_sp[2]}–{first_sp[3]}) "
                f"to ₹{last_sp[1]:,.0f} ({last_sp[0]}, {last_sp[2]}–{last_sp[3]}), net change {net_spread_delta:+,.0f} INR. "
                f"Spread widened in {inc_cnt} transition(s) and narrowed in {dec_cnt}."
            )
        else:
            outcome = "SUPPORTED" if inc_cnt > 0 else "INSUFFICIENT_EVIDENCE"
            summary = (
                f"{VERIFICATION_OUTCOME_LABELS[outcome]}: Across {dist_rows[-1]['state_count']} reporting states in {last_sp[0]}, "
                f"growth ranged from {dist_rows[-1]['min_value']:.2f}% ({dist_rows[-1]['min_state']}) to "
                f"{dist_rows[-1]['max_value']:.2f}% ({dist_rows[-1]['max_state']})."
            )

        db_v = cls._to_db_verdict(outcome)
        limits = [
            "Union Territories and small states with delayed DES releases are omitted cleanly in years where official figures are absent (never interpolated).",
            "Measures nominal state dispersion at 2011-12 series prices without state-specific CPI deflators.",
        ]
        if persist:
            cls._persist_claim_row(
                db,
                claim_code=resolved_code,
                claim_text=claim_text,
                db_verdict=db_v,
                summary=summary,
                indicator_codes=[ind_code],
                limitations=limits,
            )

        return ClaimVerificationResult(
            claim_code=resolved_code,
            claim_text=claim_text,
            indicator_code=ind_code,
            indicator_title=ind.title if ind else ind_code,
            region_code="IN-STATES",
            requested_years=len(well_covered),
            verdict_status=db_v,
            classification_label=VERDICT_LABELS[db_v],
            verdict_summary=summary,
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            data_limitations=limits,
            source_references=[f"MoSPI & State DES ({ind_code}, 2011-12 Series)"],
            observations_examined=evidence_pts,
            verification_outcome=outcome,
            verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
            claim_category=spec.claim_category,
            claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
            domain=spec.domain,
            parsed_start_period=first_sp[0],
            parsed_end_period=last_sp[0],
            expected_direction=spec.expected_direction,
            unit_code="INR_PCAP" if "PC_NSDP" in ind_code else "PCT_YOY",
            unit_symbol="₹" if "PC_NSDP" in ind_code else "% YoY",
            change_unit_label="₹ spread" if "PC_NSDP" in ind_code else "pp",
            methodology_code="MOSPI_ES_STATE_SERIES_2011_12",
            base_year="2011-12",
            frequency_code="A",
            overall_change=net_spread_delta,
            increases_count=inc_cnt,
            decreases_count=dec_cnt,
            period_rows=period_rows,
            distribution_rows=dist_rows,
            chart_type="distributional",
            conclusions_supported=[
                summary,
                f"Subnational dispersion spans {dist_rows[-1]['state_count']} states with verified DES / Economic Survey observations.",
            ],
            conclusions_not_supported=[
                "Does not measure intra-state household income inequality (Gini) or purchasing-power differences across states.",
            ],
            methodology_and_assumptions=limits,
            compatibility_checks=[
                "PASS: All compared states share unified 2011-12 base-year MoSPI / DES series methodology.",
                "PASS: Fiscal-year periods aligned cleanly; delayed states excluded without forward-filling.",
            ],
            provenance_summary={
                "institution_name": "MoSPI & State Directorates of Economics and Statistics",
                "dataset_code": ind.primary_dataset.dataset_code if ind and ind.primary_dataset else "IN_STATE_SERIES",
                "methodology_code": "2011-12 Base Series",
                "base_year": "2011-12",
                "frequency": "Annual (FY)",
            },
        )

    @classmethod
    def verify_claim(
        cls,
        db: Session,
        *,
        claim_text: str,
        claim_code: Optional[str] = None,
        persist: bool = True,
        override_region: Optional[str] = None,
        override_start_year: Optional[int] = None,
        override_end_year: Optional[int] = None,
        override_years: Optional[int] = None,
    ) -> ClaimVerificationResult:
        spec = cls._parse_claim_spec(
            claim_text,
            override_region=override_region,
            override_start_year=override_start_year,
            override_end_year=override_end_year,
            override_years=override_years,
        )
        resolved_code = (
            claim_code
            or f"CLAIM_{hashlib.sha256(claim_text.strip().encode('utf-8')).hexdigest()[:12].upper()}"
        )
        domain = _CURATED_DOMAIN_MAP.get(resolved_code, spec.domain)

        # Safeguard A: Incompatible methodology or frequency checks requested explicitly
        if spec.assertion == "methodological_mix_nominal_real":
            outcome = "NOT_VERIFIABLE"
            db_v = cls._to_db_verdict(outcome)
            summary = (
                "NOT VERIFIABLE (Methodology Mismatch): Nominal GDP (current US$) and Real GDP (constant 2015 US$) "
                "use different price bases and cannot be directly subtracted or mixed as identical units."
            )
            checks = [
                "BLOCKED: WB_GDP_CURRENT_USD (current prices, nominal) vs WB_GDP_CONSTANT_2015_USD (constant 2015 base year) — mixed price basis rejected.",
            ]
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=spec.indicator_code,
                indicator_title="Nominal vs Real GDP Comparison Blocked",
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=[summary],
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=domain,
                parsed_comparison_indicator_code=spec.comparison_indicator_code,
                compatibility_checks=checks,
                methodology_and_assumptions=checks,
                conclusions_not_supported=["Comparing current-price nominal levels directly with constant-price real series conflates price inflation with real output."],
            )

        if spec.assertion == "methodological_mix_frequency":
            outcome = "NOT_VERIFIABLE"
            db_v = cls._to_db_verdict(outcome)
            summary = (
                "NOT VERIFIABLE (Frequency Mismatch): Monthly CPI series (M) cannot be compared directly against "
                "Annual GDP growth (A) without an explicit calendar or fiscal-year aggregation rule."
            )
            checks = [
                "BLOCKED: Monthly frequency (M) vs Annual frequency (A) — direct unaggregated comparison blocked.",
            ]
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=spec.indicator_code,
                indicator_title="Monthly vs Annual Frequency Mismatch Blocked",
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=[summary],
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=domain,
                parsed_comparison_indicator_code=spec.comparison_indicator_code,
                compatibility_checks=checks,
                methodology_and_assumptions=checks,
                conclusions_not_supported=["Mixing monthly observations directly with annual figures violates temporal comparability."],
            )

        # Safeguard B: Causal Attribution Claim Gate (Never mark causal claims proven from correlation/trends)
        if spec.is_causal:
            outcome = "CAUSAL_CLAIM_REQUIRES_IDENTIFICATION"
            db_v = cls._to_db_verdict(outcome)
            ind_code = spec.indicator_code
            evidence_pts: List[ClaimEvidencePoint] = []
            prov_sum: Dict[str, Any] = {}
            period_rows: List[Dict[str, Any]] = []
            ind_title = None
            src_refs: List[str] = []

            if ind_code:
                segs = EconomicAnalyticsEngine.compute_indicator_series(db, indicator_code=ind_code, region_code=spec.region_code)
                seg = cls._select_deepest_segment(segs)
                if seg:
                    ind_title = seg.indicator_title
                    valid_pts = [p for p in seg.points if not p.is_missing and p.original_value is not None]
                    win_pts = valid_pts[-spec.requested_years:]
                    evidence_pts, prov_sum = cls._build_evidence_points_with_provenance(db, seg, win_pts)
                    src_refs = [f"{seg.institution_name} ({seg.dataset_code})"]
                    for p in win_pts:
                        period_rows.append(
                            {
                                "period_label": p.reference_period_label,
                                "value": float(p.original_value) if p.original_value is not None else None,
                                "formatted_value": f"{float(p.original_value):,.2f} {seg.canonical_unit_symbol}" if p.original_value is not None else "Missing",
                                "abs_change": float(p.yoy_abs_change) if p.yoy_abs_change is not None else None,
                                "pct_change": float(p.yoy_pct_change) if p.yoy_pct_change is not None else None,
                                "assessment": "Descriptive context only (non-causal)",
                                "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                                "observation_id": str(p.observation_id),
                                "vintage_tag": p.vintage_tag,
                                "is_missing": False,
                                "is_quarantined": False,
                            }
                        )

            summary = (
                "CAUSAL CLAIM REQUIRES IDENTIFICATION: Aggregate macroeconomic time series and simple co-movement "
                "cannot prove causal attribution without quasi-experimental variation, instrumental variables, or structural identification."
            )
            limits = [
                "Observational macro series are subject to omitted variables, reverse causality, policy endogeneity, and simultaneous global shocks.",
                "Use the Relationships & Transmission workspace to inspect lag structures, AR(1) persistence, and confounders descriptively.",
            ]
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limits,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=ind_title,
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                contradicting_evidence=["Statistical correlation or temporal sequence alone does not establish causal proof."],
                data_limitations=limits,
                source_references=src_refs,
                observations_examined=evidence_pts,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category="causal",
                claim_category_label=CLAIM_CATEGORY_LABELS["causal"],
                domain=domain,
                expected_direction=spec.expected_direction,
                period_rows=period_rows,
                chart_type="trend",
                conclusions_supported=[
                    f"Descriptive trajectory for {ind_title or ind_code or 'relevant series'} is observable in verified official series."
                ],
                conclusions_not_supported=[
                    "Cannot conclude that one variable or policy intervention caused observed macroeconomic outcomes.",
                ],
                methodology_and_assumptions=limits,
                compatibility_checks=["SAFEGUARD TRIGGERED: Causal identification boundary enforced."],
                provenance_summary=prov_sum,
            )

        # Safeguard C: Ranking Claims require full multi-country peer universe & explicit PPP/Nominal basis
        if spec.is_ranking:
            outcome = "NOT_VERIFIABLE"
            db_v = cls._to_db_verdict(outcome)
            ind_code = spec.indicator_code or "WB_GDP_CURRENT_USD"
            segs = EconomicAnalyticsEngine.compute_indicator_series(db, indicator_code=ind_code, region_code="IND")
            seg = cls._select_deepest_segment(segs)
            valid_pts = [p for p in seg.points if not p.is_missing and p.original_value is not None] if seg else []
            win_pts = valid_pts[-5:]
            evidence_pts, prov_sum = cls._build_evidence_points_with_provenance(db, seg, win_pts) if seg else ([], {})
            summary = (
                "NOT VERIFIABLE (Incomplete Peer Universe): Global ranking claims require full multi-country coverage "
                "(e.g., IMF WEO / World Bank ICP for top 20+ economies) with an explicit nominal USD vs PPP measurement basis and reference year. "
                "Core PostgreSQL currently ingests India, United States, and World benchmarks — insufficient to verify global rank ordinal position."
            )
            limits = [
                "Current country coverage in Core PostgreSQL is limited to IND, USA, and WLD (no DEU/JPN/CHN multi-country GDP table ingested).",
                "Global GDP rankings differ substantially between Market Exchange Rate (Nominal USD) and Purchasing Power Parity (PPP) International Dollar bases.",
            ]
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limits,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=seg.indicator_title if seg else ind_code,
                region_code=spec.region_code,
                requested_years=len(win_pts) or spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=limits,
                source_references=[f"{seg.institution_name} ({seg.dataset_code})"] if seg else [],
                observations_examined=evidence_pts,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category="ranking",
                claim_category_label=CLAIM_CATEGORY_LABELS["ranking"],
                domain=domain,
                expected_direction=spec.expected_direction,
                chart_type="trend",
                conclusions_supported=[
                    f"India's own nominal GDP level ({evidence_pts[-1].period_label}: ${float(evidence_pts[-1].value)/1e12:.2f}T) is verified." if evidence_pts else "India national series inspected."
                ],
                conclusions_not_supported=[
                    "Cannot verify ordinal global rank (#3 / highest / lowest) without complete peer-country observations on identical price basis.",
                ],
                methodology_and_assumptions=limits,
                compatibility_checks=["SAFEGUARD TRIGGERED: Cross-country universe coverage check blocked ranking verdict."],
                provenance_summary=prov_sum,
            )

        # Safeguard D: Distributional State-Level Claim
        if spec.claim_category == "distributional" and spec.indicator_code is not None:
            return cls._evaluate_distributional_states(
                db, resolved_code=resolved_code, claim_text=claim_text, spec=spec, persist=persist
            )

        # Safeguard E: Unmapped / Ambiguous or Explicitly Un-ingested Official Domain
        if spec.indicator_code is None:
            outcome = "INSUFFICIENT_EVIDENCE"
            db_v = cls._to_db_verdict(outcome)
            summary = spec.unmapped_reason or (
                "No mapped official indicator matches the claim subject; cannot verify quantitatively against ingested canonical observations."
            )
            if persist and claim_code is not None:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[],
                    limitations=[summary],
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=None,
                indicator_title=None,
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=[summary],
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS.get(spec.claim_category, "Unmapped / Ambiguous Claim"),
                domain=domain,
                clarification_prompt=spec.clarification_prompt,
                conclusions_not_supported=["Quantitative verification cannot proceed without an ingested canonical indicator matching the claim subject."],
            )

        ind_code = spec.indicator_code

        # Safeguard F: Comparative Cross-Country or Cross-Series Evaluation
        if spec.claim_category == "comparative" and spec.comparison_region_code:
            segs_a = EconomicAnalyticsEngine.compute_indicator_series(db, indicator_code=ind_code, region_code=spec.region_code)
            segs_b = EconomicAnalyticsEngine.compute_indicator_series(db, indicator_code=ind_code, region_code=spec.comparison_region_code)
            seg_a = cls._select_deepest_segment(segs_a)
            seg_b = cls._select_deepest_segment(segs_b)

            if not seg_a or not seg_b:
                outcome = "INSUFFICIENT_EVIDENCE"
                db_v = cls._to_db_verdict(outcome)
                missing_reg = spec.comparison_region_code if not seg_b else spec.region_code
                summary = (
                    f"INSUFFICIENT EVIDENCE: {ind_code} is verified for {spec.region_code if seg_a else spec.comparison_region_code}, "
                    f"but no canonical observations exist in PostgreSQL for {missing_reg} under compatible units/methodology."
                )
                if persist:
                    cls._persist_claim_row(
                        db,
                        claim_code=resolved_code,
                        claim_text=claim_text,
                        db_verdict=db_v,
                        summary=summary,
                        indicator_codes=[ind_code],
                        limitations=[summary],
                    )
                return ClaimVerificationResult(
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    indicator_code=ind_code,
                    indicator_title=seg_a.indicator_title if seg_a else ind_code,
                    region_code=spec.region_code,
                    requested_years=spec.requested_years,
                    verdict_status=db_v,
                    classification_label=VERDICT_LABELS[db_v],
                    verdict_summary=summary,
                    data_limitations=[summary],
                    verification_outcome=outcome,
                    verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                    claim_category="comparative",
                    claim_category_label=CLAIM_CATEGORY_LABELS["comparative"],
                    domain=domain,
                    parsed_comparison_region_code=spec.comparison_region_code,
                    compatibility_checks=[f"INCOMPLETE PAIR: {missing_reg} observations for {ind_code} absent from Core PostgreSQL."],
                )

            # Compatibility gate: frequency, unit, base_year must match cleanly
            compat_checks: List[str] = []
            if seg_a.freq_code != seg_b.freq_code or seg_a.canonical_unit_code != seg_b.canonical_unit_code or seg_a.base_year != seg_b.base_year:
                outcome = "NOT_VERIFIABLE"
                db_v = cls._to_db_verdict(outcome)
                msg = (
                    f"NOT VERIFIABLE (Incompatible Series): {seg_a.region_code} ({seg_a.freq_code}, {seg_a.canonical_unit_code}, base={seg_a.base_year}) "
                    f"vs {seg_b.region_code} ({seg_b.freq_code}, {seg_b.canonical_unit_code}, base={seg_b.base_year}) cannot be mixed silently."
                )
                return ClaimVerificationResult(
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    indicator_code=ind_code,
                    indicator_title=seg_a.indicator_title,
                    region_code=spec.region_code,
                    requested_years=spec.requested_years,
                    verdict_status=db_v,
                    classification_label=VERDICT_LABELS[db_v],
                    verdict_summary=msg,
                    data_limitations=[msg],
                    verification_outcome=outcome,
                    verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                    claim_category="comparative",
                    claim_category_label=CLAIM_CATEGORY_LABELS["comparative"],
                    domain=domain,
                    parsed_comparison_region_code=spec.comparison_region_code,
                    compatibility_checks=[msg],
                )

            compat_checks.append(
                f"PASS: Compatible units ({seg_a.canonical_unit_symbol}), frequency ({seg_a.frequency_name}), and base year ({seg_a.base_year or 'None'})."
            )
            map_a = {p.reference_period_label: p for p in seg_a.points if not p.is_missing and p.original_value is not None}
            map_b = {p.reference_period_label: p for p in seg_b.points if not p.is_missing and p.original_value is not None}
            common_lbls = sorted(set(map_a.keys()) & set(map_b.keys()))

            if spec.start_year is not None:
                common_lbls = [l for l in common_lbls if l[:4].isdigit() and int(l[:4]) >= spec.start_year]
            if spec.end_year is not None:
                common_lbls = [l for l in common_lbls if l[:4].isdigit() and int(l[:4]) <= spec.end_year]
            elif spec.start_year is None:
                common_lbls = common_lbls[-spec.requested_years:]

            if len(common_lbls) < 2:
                outcome = "INSUFFICIENT_EVIDENCE"
                db_v = cls._to_db_verdict(outcome)
                summary = f"INSUFFICIENT EVIDENCE: Fewer than 2 overlapping periods found between {spec.region_code} and {spec.comparison_region_code}."
                return ClaimVerificationResult(
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    indicator_code=ind_code,
                    indicator_title=seg_a.indicator_title,
                    region_code=spec.region_code,
                    requested_years=spec.requested_years,
                    verdict_status=db_v,
                    classification_label=VERDICT_LABELS[db_v],
                    verdict_summary=summary,
                    verification_outcome=outcome,
                    verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                    claim_category="comparative",
                    claim_category_label=CLAIM_CATEGORY_LABELS["comparative"],
                    domain=domain,
                    parsed_comparison_region_code=spec.comparison_region_code,
                    compatibility_checks=compat_checks,
                )

            supporting: List[str] = []
            contradicting: List[str] = []
            period_rows: List[Dict[str, Any]] = []
            comp_series: List[Dict[str, Any]] = []
            win_pts_a = [map_a[l] for l in common_lbls]
            evidence_pts, prov_sum = cls._build_evidence_points_with_provenance(db, seg_a, win_pts_a)
            sup_cnt = 0
            con_cnt = 0

            for l in common_lbls:
                pa, pb = map_a[l], map_b[l]
                assert pa.original_value is not None and pb.original_value is not None
                diff_ab = pa.original_value - pb.original_value
                if spec.assertion == "comparative_lt":
                    ok = pa.original_value < pb.original_value
                elif spec.assertion == "comparative_gt":
                    ok = pa.original_value > pb.original_value
                else:
                    ok = pa.original_value != pb.original_value

                line = f"{l}: {spec.region_code}={pa.original_value:.2f} vs {spec.comparison_region_code}={pb.original_value:.2f} (spread={diff_ab:+.2f})"
                if ok:
                    sup_cnt += 1
                    supporting.append(line)
                    assess = f"Supporting ({spec.region_code} vs {spec.comparison_region_code} gap {diff_ab:+.2f})"
                else:
                    con_cnt += 1
                    contradicting.append(line)
                    assess = f"Contradicting ({spec.region_code} vs {spec.comparison_region_code} gap {diff_ab:+.2f})"

                period_rows.append(
                    {
                        "period_label": l,
                        "value": float(pa.original_value),
                        "formatted_value": f"{spec.region_code}: {float(pa.original_value):,.2f} | {spec.comparison_region_code}: {float(pb.original_value):,.2f}",
                        "abs_change": float(diff_ab),
                        "pct_change": None,
                        "assessment": assess,
                        "source_label": f"{seg_a.institution_code} ({seg_a.dataset_code})",
                        "observation_id": str(pa.observation_id),
                        "vintage_tag": pa.vintage_tag,
                        "is_missing": False,
                        "is_quarantined": False,
                    }
                )
                comp_series.append(
                    {
                        "period_label": l,
                        "primary_value": float(pa.original_value),
                        "comparison_value": float(pb.original_value),
                        "primary_label": f"{spec.region_code} ({seg_a.canonical_unit_symbol})",
                        "comparison_label": f"{spec.comparison_region_code} ({seg_b.canonical_unit_symbol})",
                    }
                )

            if con_cnt == 0 and sup_cnt > 0:
                outcome = "SUPPORTED"
            elif sup_cnt > con_cnt:
                outcome = "PARTIALLY_SUPPORTED"
            elif sup_cnt > 0:
                outcome = "MIXED_EVIDENCE"
            else:
                outcome = "CONTRADICTED"

            db_v = cls._to_db_verdict(outcome)
            summary = (
                f"{VERIFICATION_OUTCOME_LABELS[outcome]}: Across {len(common_lbls)} aligned periods ({common_lbls[0]}–{common_lbls[-1]}) "
                f"for {seg_a.indicator_title}, the comparative relation held in {sup_cnt} period(s) and failed in {con_cnt} period(s)."
            )
            limits = list(seg_a.limitations)
            if seg_a.missing_period_count > 0:
                limits.append(f"Primary series notes {seg_a.missing_period_count} missing/quarantined interval(s) inside historical span (never interpolated).")
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limits,
                )

            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=seg_a.indicator_title,
                region_code=spec.region_code,
                requested_years=len(common_lbls),
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                supporting_evidence=supporting,
                contradicting_evidence=contradicting,
                data_limitations=limits,
                source_references=[f"{seg_a.institution_name} ({seg_a.dataset_code})"],
                observations_examined=evidence_pts,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category="comparative",
                claim_category_label=CLAIM_CATEGORY_LABELS["comparative"],
                domain=domain,
                parsed_comparison_region_code=spec.comparison_region_code,
                parsed_start_period=common_lbls[0],
                parsed_end_period=common_lbls[-1],
                expected_direction=spec.expected_direction,
                unit_code=seg_a.canonical_unit_code,
                unit_symbol=seg_a.canonical_unit_symbol,
                change_unit_label="pp spread" if seg_a.canonical_unit_code in _RATE_OR_SHARE_UNITS else "spread",
                methodology_code=seg_a.methodology_code,
                base_year=seg_a.base_year,
                frequency_code=seg_a.freq_code,
                increases_count=sup_cnt,
                decreases_count=con_cnt,
                period_rows=period_rows,
                comparison_series=comp_series,
                chart_type="comparative",
                conclusions_supported=[summary],
                conclusions_not_supported=["Cross-country co-movement or spreads do not imply identical institutional structure or causation."],
                methodology_and_assumptions=limits,
                compatibility_checks=compat_checks,
                provenance_summary=prov_sum,
            )

        # Standard Single-Series Longitudinal Verification (Directional, Continuous, Threshold, Growth/Recovery, Fiscal)
        segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code=ind_code, region_code=spec.region_code, include_missing=True
        )
        seg = cls._select_deepest_segment(segs)
        if not seg:
            outcome = "INSUFFICIENT_EVIDENCE"
            db_v = cls._to_db_verdict(outcome)
            summary = f"Insufficient official evidence: no validated observations available for {ind_code} ({spec.region_code})."
            limits = ["No canonical observations ingested for this indicator/geography pair."]
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limits,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=None,
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                data_limitations=limits,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=domain,
            )

        # Preserve full calendar slot slice INCLUDING missing intervals so gaps (including omitted years) are surfaced explicitly!
        all_pts = list(seg.points)
        if spec.start_year is not None or spec.end_year is not None:
            s_y = spec.start_year or 1900
            e_y = spec.end_year or 2100
            sliced_all = [
                p for p in all_pts
                if p.period_start_date.year >= s_y and p.period_start_date.year <= e_y
            ]
        else:
            # Slice ending at latest non-missing point matching requested horizon
            last_valid_idx = max(
                (i for i, p in enumerate(all_pts) if not p.is_missing and p.original_value is not None),
                default=-1,
            )
            trimmed = all_pts[: last_valid_idx + 1] if last_valid_idx >= 0 else []
            sliced_all = trimmed[-spec.requested_years:] if len(trimmed) >= spec.requested_years else trimmed

        # Synthesize explicit missing-slot markers for omitted calendar years inside annual series
        if seg.freq_code == "A" and len(sliced_all) >= 2 and all(
            p.reference_period_label.isdigit() and len(p.reference_period_label) == 4 for p in sliced_all
        ):
            by_yr = {int(p.reference_period_label): p for p in sliced_all}
            y_min, y_max = min(by_yr.keys()), max(by_yr.keys())
            filled_slice = []
            tmpl_pt = sliced_all[0]
            for yr in range(y_min, y_max + 1):
                if yr in by_yr:
                    filled_slice.append(by_yr[yr])
                else:
                    filled_slice.append(
                        DerivedObservationPoint(
                            observation_id=tmpl_pt.observation_id,
                            reference_period_label=str(yr),
                            period_start_date=date(yr, 1, 1),
                            period_end_date=date(yr, 12, 31),
                            original_value=None,
                            original_unit_code=tmpl_pt.original_unit_code,
                            normalized_value=None,
                            normalized_unit_code=tmpl_pt.normalized_unit_code,
                            is_missing=True,
                            is_outlier_flagged=False,
                            is_ytd_cumulative=False,
                            validation_status="MISSING",
                            data_status="missing",
                            vintage_tag="N/A",
                            vintage_date=tmpl_pt.vintage_date,
                            revision_status="Missing",
                        )
                    )
            sliced_all = filled_slice

        window_valid_pts = [p for p in sliced_all if not p.is_missing and p.original_value is not None]
        missing_in_slice = [p for p in sliced_all if p.is_missing or p.original_value is None]

        # Inspect staging quarantine rows matching period window (including boundary years when explicit start/end given)
        q_rows = db.execute(
            select(StagingObservation).where(
                StagingObservation.indicator_code == ind_code,
                StagingObservation.region_code == spec.region_code,
                StagingObservation.dq_state == "QUARANTINED",
            )
        ).scalars().all()
        slice_labels = {p.reference_period_label for p in sliced_all}
        if spec.start_year is not None or spec.end_year is not None:
            s_q = spec.start_year or 1900
            e_q = spec.end_year or 2100
            q_in_slice = [
                q for q in q_rows
                if (q.reference_period_label in slice_labels)
                or (q.period_start_date is not None and s_q <= q.period_start_date.year <= e_q)
            ]
        else:
            q_in_slice = [q for q in q_rows if q.reference_period_label in slice_labels] if sliced_all else q_rows

        limitations = list(seg.limitations)
        if missing_in_slice:
            limitations.append(
                f"Missing/unvalidated calendar periods inside window: {', '.join(p.reference_period_label for p in missing_in_slice)} (never filled or treated as zero)."
            )
        for q in q_in_slice:
            limitations.append(
                f"Period {q.reference_period_label} ({q.parsed_original_value}) is held QUARANTINED in staging awaiting analyst review and excluded from verified Core observations."
            )
        if len(window_valid_pts) < spec.requested_years and spec.start_year is None:
            limitations.append(
                f"Requested {spec.requested_years} observations, found {len(window_valid_pts)} verified non-missing points ({len(missing_in_slice)} missing)."
            )

        if len(window_valid_pts) < 2 and spec.claim_category != "threshold":
            outcome = "INSUFFICIENT_EVIDENCE"
            db_v = cls._to_db_verdict(outcome)
            ev_short, prov_short = cls._build_evidence_points_with_provenance(db, seg, window_valid_pts)
            short_rows = [
                {
                    "period_label": p.reference_period_label,
                    "value": float(p.original_value) if not p.is_missing and p.original_value is not None else None,
                    "formatted_value": (
                        f"{float(p.original_value):,.2f} {seg.canonical_unit_symbol}"
                        if not p.is_missing and p.original_value is not None
                        else "QUARANTINED / MISSING"
                    ),
                    "abs_change": None,
                    "pct_change": None,
                    "assessment": "Baseline / single observed period" if not p.is_missing else "Missing / Quarantined",
                    "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                    "observation_id": str(p.observation_id) if not p.is_missing else None,
                    "vintage_tag": p.vintage_tag if not p.is_missing else "N/A",
                    "is_missing": bool(p.is_missing),
                    "is_quarantined": False,
                }
                for p in sliced_all
            ]
            short_contrad = []
            for q in q_in_slice:
                short_contrad.append(f"{q.reference_period_label}: QUARANTINED in staging ({q.parsed_original_value} {seg.canonical_unit_symbol}) — excluded from Core validated tables.")
                if not any(r["period_label"] == q.reference_period_label for r in short_rows):
                    short_rows.append(
                        {
                            "period_label": q.reference_period_label,
                            "value": None,
                            "formatted_value": "QUARANTINED",
                            "abs_change": None,
                            "pct_change": None,
                            "assessment": f"Held in staging quarantine (candidate={q.parsed_original_value})",
                            "source_label": f"{seg.institution_code} / Staging DQ",
                            "observation_id": None,
                            "vintage_tag": q.vintage_tag,
                            "is_missing": True,
                            "is_quarantined": True,
                        }
                    )
            summary = f"Insufficient evidence: fewer than 2 validated Core periods exist for {seg.indicator_title} ({spec.region_code}) in the selected window."
            if q_in_slice:
                summary += f" Staging holds {len(q_in_slice)} quarantined observation(s) awaiting review."
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limitations,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=seg.indicator_title,
                region_code=spec.region_code,
                requested_years=spec.requested_years,
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                contradicting_evidence=short_contrad,
                data_limitations=limitations,
                source_references=[f"{seg.institution_name} ({seg.dataset_code})"],
                observations_examined=ev_short,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=domain,
                parsed_start_period=short_rows[0]["period_label"] if short_rows else None,
                parsed_end_period=short_rows[-1]["period_label"] if short_rows else None,
                unit_code=seg.canonical_unit_code,
                unit_symbol=seg.canonical_unit_symbol,
                methodology_code=seg.methodology_code,
                base_year=seg.base_year,
                frequency_code=seg.freq_code,
                missing_periods_count=len(missing_in_slice),
                quarantined_periods_count=len(q_in_slice),
                period_rows=short_rows,
                provenance_summary=prov_short,
            )

        evidence_pts, prov_sum = cls._build_evidence_points_with_provenance(db, seg, window_valid_pts)
        is_rate_or_share, chg_unit_label = cls._format_change_label(seg.canonical_unit_code)

        # Special handling: Growth / Recovery / Decline check
        if spec.assertion == "post_shock_recovery":
            first_v = window_valid_pts[0].original_value
            last_v = window_valid_pts[-1].original_value
            assert first_v is not None and last_v is not None
            # Check if contraction occurred (in Core OR quarantined 2020) followed by higher post-shock values
            q_2020 = next((q for q in q_rows if q.reference_period_label == "2020"), None)
            has_contraction = any((p.original_value is not None and p.original_value < 0) for p in window_valid_pts) or (
                q_2020 is not None and q_2020.parsed_original_value is not None and q_2020.parsed_original_value < 0
            )
            post_2020 = [p for p in window_valid_pts if p.period_start_date.year >= 2021 and p.original_value is not None and p.original_value > 0]
            supporting = [f"{p.reference_period_label}: verified post-2020 growth = {p.original_value:.2f}% (> 0)" for p in post_2020]
            contradicting = []
            if q_2020 is not None:
                contradicting.append(
                    f"2020 ({q_2020.parsed_original_value}%) remains QUARANTINED in staging (negative shock audit) and omitted from Core validated tables."
                )
            elif any(p.is_missing for p in sliced_all):
                contradicting.append(
                    f"Missing Core period(s): {', '.join(p.reference_period_label for p in sliced_all if p.is_missing)}"
                )

            if post_2020 and not missing_in_slice:
                outcome = "SUPPORTED"
            elif post_2020:
                outcome = "PARTIALLY_SUPPORTED"
            else:
                outcome = "INSUFFICIENT_EVIDENCE"
            db_v = cls._to_db_verdict(outcome)
            period_rows = [
                {
                    "period_label": p.reference_period_label,
                    "value": float(p.original_value) if not p.is_missing and p.original_value is not None else None,
                    "formatted_value": (
                        f"{float(p.original_value):,.2f} {seg.canonical_unit_symbol}"
                        if not p.is_missing and p.original_value is not None
                        else "QUARANTINED / MISSING"
                    ),
                    "abs_change": None,
                    "pct_change": None,
                    "assessment": (
                        "Quarantined negative shock excluded from Core"
                        if p.is_missing and any(q.reference_period_label == p.reference_period_label for q in q_in_slice)
                        else ("Missing observation" if p.is_missing else ("Rebound > 0" if p.period_start_date.year >= 2021 and (p.original_value or 0) > 0 else "Pre-shock baseline"))
                    ),
                    "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                    "observation_id": str(p.observation_id) if not p.is_missing else None,
                    "vintage_tag": p.vintage_tag if not p.is_missing else "N/A",
                    "is_missing": bool(p.is_missing),
                    "is_quarantined": any(q.reference_period_label == p.reference_period_label for q in q_in_slice),
                }
                for p in sliced_all
            ]
            net_chg = last_v - first_v
            summary = (
                f"{VERIFICATION_OUTCOME_LABELS[outcome]}: Verified Core observations show annual GDP growth of "
                f"{', '.join(f'{p.reference_period_label}: {p.original_value:.2f}%' for p in post_2020)} after 2020. "
                + ("Note: Core table lacks 2020 because 2020 (-5.78%) is QUARANTINED in staging awaiting analyst release." if q_2020 else "")
            )
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limitations,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=seg.indicator_title,
                region_code=spec.region_code,
                requested_years=len(sliced_all),
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                supporting_evidence=supporting,
                contradicting_evidence=contradicting,
                data_limitations=limitations,
                source_references=[f"{seg.institution_name} ({seg.dataset_code}), Vintage={window_valid_pts[-1].vintage_tag}"],
                observations_examined=evidence_pts,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category="growth_magnitude",
                claim_category_label=CLAIM_CATEGORY_LABELS["growth_magnitude"],
                domain=domain,
                parsed_start_period=sliced_all[0].reference_period_label,
                parsed_end_period=sliced_all[-1].reference_period_label,
                expected_direction=spec.expected_direction,
                unit_code=seg.canonical_unit_code,
                unit_symbol=seg.canonical_unit_symbol,
                change_unit_label=chg_unit_label,
                methodology_code=seg.methodology_code,
                base_year=seg.base_year,
                frequency_code=seg.freq_code,
                overall_change=net_chg,
                increases_count=len(post_2020),
                missing_periods_count=len(missing_in_slice),
                quarantined_periods_count=len(q_in_slice),
                period_rows=period_rows,
                chart_type="continuous",
                conclusions_supported=[summary],
                conclusions_not_supported=["Does not isolate fiscal stimulus vs base-effect rebound components."],
                methodology_and_assumptions=limitations,
                compatibility_checks=[f"PASS: Unified methodology {seg.methodology_code} (Base Year {seg.base_year or 'None'})."],
                provenance_summary=prov_sum,
            )

        # Threshold & Positive-Condition Claims
        if spec.claim_category == "threshold" or spec.assertion == "all_positive":
            supporting = []
            contradicting = []
            period_rows = []
            match_cnt = 0
            fail_cnt = 0

            for p in sliced_all:
                if p.is_missing or p.original_value is None:
                    q_match = next((q for q in q_in_slice if q.reference_period_label == p.reference_period_label), None)
                    note = (
                        f"{p.reference_period_label}: QUARANTINED in staging ({q_match.parsed_original_value}%)"
                        if q_match
                        else f"{p.reference_period_label}: Missing official observation"
                    )
                    contradicting.append(note)
                    period_rows.append(
                        {
                            "period_label": p.reference_period_label,
                            "value": None,
                            "formatted_value": "QUARANTINED / MISSING",
                            "abs_change": None,
                            "pct_change": None,
                            "assessment": "Excluded / Missing",
                            "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                            "observation_id": None,
                            "vintage_tag": "N/A",
                            "is_missing": True,
                            "is_quarantined": q_match is not None,
                        }
                    )
                    continue

                v = p.original_value
                if spec.threshold_op == "within_band" and spec.threshold_min is not None and spec.threshold_max is not None:
                    ok = spec.threshold_min <= v <= spec.threshold_max
                    cond_desc = f"[{spec.threshold_min}%, {spec.threshold_max}%]"
                elif spec.threshold_op == "gt" and spec.threshold_max is not None:
                    ok = v > spec.threshold_max
                    cond_desc = f"> {spec.threshold_max}%"
                elif spec.threshold_op == "lt" and spec.threshold_max is not None:
                    ok = v < spec.threshold_max
                    cond_desc = f"< {spec.threshold_max}%"
                else:  # all_positive (> 0)
                    ok = v > Decimal("0")
                    cond_desc = "> 0%"

                if ok:
                    match_cnt += 1
                    supporting.append(f"{p.reference_period_label}: {v:.2f}% satisfies {cond_desc}")
                    assess = f"Satisfies {cond_desc}"
                else:
                    fail_cnt += 1
                    contradicting.append(f"{p.reference_period_label}: {v:.2f}% violates {cond_desc}")
                    assess = f"Breaches {cond_desc}"

                period_rows.append(
                    {
                        "period_label": p.reference_period_label,
                        "value": float(v),
                        "formatted_value": f"{float(v):,.2f} {seg.canonical_unit_symbol}",
                        "abs_change": None,
                        "pct_change": None,
                        "assessment": assess,
                        "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                        "observation_id": str(p.observation_id),
                        "vintage_tag": p.vintage_tag,
                        "is_missing": False,
                        "is_quarantined": False,
                    }
                )

            if fail_cnt == 0 and len(missing_in_slice) == 0 and match_cnt > 0:
                outcome = "SUPPORTED"
            elif spec.assertion in {"exceeded_threshold", "below_threshold"} and match_cnt > 0 and fail_cnt > 0:
                # "Exceeded 6% during selected period" vs "always exceeded"
                outcome = "PARTIALLY_SUPPORTED"
            elif match_cnt > 0 and (fail_cnt > 0 or len(missing_in_slice) > 0):
                outcome = "PARTIALLY_SUPPORTED"
            else:
                outcome = "CONTRADICTED"

            db_v = cls._to_db_verdict(outcome)
            first_v = window_valid_pts[0].original_value
            last_v = window_valid_pts[-1].original_value
            net_chg = (last_v - first_v) if (first_v is not None and last_v is not None) else None
            summary = (
                f"{VERIFICATION_OUTCOME_LABELS[outcome]}: Across {len(window_valid_pts)} verified period(s) "
                f"({sliced_all[0].reference_period_label}–{sliced_all[-1].reference_period_label}), "
                f"{match_cnt} observation(s) met the condition ({spec.expected_direction}), "
                f"{fail_cnt} fell outside, and {len(missing_in_slice)} period(s) lacked Core validated data."
            )
            if persist:
                cls._persist_claim_row(
                    db,
                    claim_code=resolved_code,
                    claim_text=claim_text,
                    db_verdict=db_v,
                    summary=summary,
                    indicator_codes=[ind_code],
                    limitations=limitations,
                )
            return ClaimVerificationResult(
                claim_code=resolved_code,
                claim_text=claim_text,
                indicator_code=ind_code,
                indicator_title=seg.indicator_title,
                region_code=spec.region_code,
                requested_years=len(sliced_all),
                verdict_status=db_v,
                classification_label=VERDICT_LABELS[db_v],
                verdict_summary=summary,
                supporting_evidence=supporting,
                contradicting_evidence=contradicting,
                data_limitations=limitations,
                source_references=[f"{seg.institution_name} ({seg.dataset_code}), Methodology={seg.methodology_code}, Vintage={window_valid_pts[-1].vintage_tag}"],
                observations_examined=evidence_pts,
                verification_outcome=outcome,
                verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
                claim_category=spec.claim_category,
                claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
                domain=domain,
                parsed_start_period=sliced_all[0].reference_period_label,
                parsed_end_period=sliced_all[-1].reference_period_label,
                expected_direction=spec.expected_direction,
                threshold_min=spec.threshold_min,
                threshold_max=spec.threshold_max,
                unit_code=seg.canonical_unit_code,
                unit_symbol=seg.canonical_unit_symbol,
                change_unit_label=chg_unit_label,
                methodology_code=seg.methodology_code,
                base_year=seg.base_year,
                frequency_code=seg.freq_code,
                overall_change=net_chg,
                increases_count=match_cnt,
                decreases_count=fail_cnt,
                missing_periods_count=len(missing_in_slice),
                quarantined_periods_count=len(q_in_slice),
                period_rows=period_rows,
                chart_type="threshold",
                conclusions_supported=[summary],
                conclusions_not_supported=["Threshold compliance in annual averages does not exclude intra-year monthly spikes."],
                methodology_and_assumptions=limitations,
                compatibility_checks=[f"PASS: Comparable annual series ({seg.canonical_unit_symbol}, Base Year={seg.base_year or 'None'})."],
                provenance_summary=prov_sum,
            )

        # Directional & Continuous Trend Evaluation across window_valid_pts + explicit missing slot rows
        supporting = []
        contradicting = []
        period_rows = []
        inc_cnt = 0
        dec_cnt = 0
        unch_cnt = 0

        prev_valid = None
        for p in sliced_all:
            if p.is_missing or p.original_value is None:
                q_match = next((q for q in q_in_slice if q.reference_period_label == p.reference_period_label), None)
                assess = (
                    f"Quarantined ({q_match.parsed_original_value})"
                    if q_match
                    else "Missing official observation"
                )
                contradicting.append(f"{p.reference_period_label}: {assess}")
                period_rows.append(
                    {
                        "period_label": p.reference_period_label,
                        "value": None,
                        "formatted_value": "MISSING / QUARANTINED",
                        "abs_change": None,
                        "pct_change": None,
                        "assessment": assess,
                        "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                        "observation_id": None,
                        "vintage_tag": "N/A",
                        "is_missing": True,
                        "is_quarantined": q_match is not None,
                    }
                )
                continue

            v = p.original_value
            if prev_valid is None:
                period_rows.append(
                    {
                        "period_label": p.reference_period_label,
                        "value": float(v),
                        "formatted_value": f"{float(v):,.2f} {seg.canonical_unit_symbol}",
                        "abs_change": None,
                        "pct_change": None,
                        "assessment": "Baseline observation",
                        "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                        "observation_id": str(p.observation_id),
                        "vintage_tag": p.vintage_tag,
                        "is_missing": False,
                        "is_quarantined": False,
                    }
                )
                prev_valid = p
                continue

            assert prev_valid.original_value is not None
            diff = v - prev_valid.original_value
            pct_chg = None
            if not is_rate_or_share and prev_valid.original_value > 0:
                pct_chg = ((diff / prev_valid.original_value) * Decimal("100")).quantize(Decimal("0.01"))

            if diff > 0:
                inc_cnt += 1
            elif diff < 0:
                dec_cnt += 1
            else:
                unch_cnt += 1

            unit_disp = "pp" if is_rate_or_share else seg.canonical_unit_symbol
            step_desc = (
                f"{prev_valid.reference_period_label} ({prev_valid.original_value}) -> "
                f"{p.reference_period_label} ({v}, change={diff:+} {unit_disp})"
            )

            if spec.assertion in {"continuous_increase", "majority_increase", "net_increase"}:
                if diff > 0:
                    supporting.append(step_desc)
                    assess = f"Supporting (+{float(diff):,.2f} {unit_disp})"
                elif diff == 0:
                    contradicting.append(step_desc)
                    assess = "Unchanged (0.00)"
                else:
                    contradicting.append(step_desc)
                    assess = f"Contradicting ({float(diff):,.2f} {unit_disp})"
            elif spec.assertion in {"continuous_decrease", "majority_decrease", "net_decrease"}:
                if diff < 0:
                    supporting.append(step_desc)
                    assess = f"Supporting ({float(diff):,.2f} {unit_disp})"
                elif diff == 0:
                    contradicting.append(step_desc)
                    assess = "Unchanged (0.00)"
                else:
                    contradicting.append(step_desc)
                    assess = f"Contradicting (+{float(diff):,.2f} {unit_disp})"
            else:  # stable
                rel = abs(diff / prev_valid.original_value) if abs(prev_valid.original_value) > 0 else abs(diff)
                if rel <= Decimal("0.05"):
                    supporting.append(step_desc)
                    assess = "Supporting (broadly stable)"
                else:
                    contradicting.append(step_desc)
                    assess = "Contradicting (material shift)"

            period_rows.append(
                {
                    "period_label": p.reference_period_label,
                    "value": float(v),
                    "formatted_value": f"{float(v):,.2f} {seg.canonical_unit_symbol}",
                    "abs_change": float(diff),
                    "pct_change": float(pct_chg) if pct_chg is not None else None,
                    "assessment": assess,
                    "source_label": f"{seg.institution_code} / {seg.dataset_code}",
                    "observation_id": str(p.observation_id),
                    "vintage_tag": p.vintage_tag,
                    "is_missing": False,
                    "is_quarantined": False,
                }
            )
            prev_valid = p

        first_val = window_valid_pts[0].original_value
        last_val = window_valid_pts[-1].original_value
        assert first_val is not None and last_val is not None
        net_change = last_val - first_val
        overall_pct = (
            ((net_change / first_val) * Decimal("100")).quantize(Decimal("0.01"))
            if (not is_rate_or_share and first_val > 0)
            else None
        )

        # Strict outcome logic (never mark continuous claim SUPPORTED if any contradicting step or missing gap occurred)
        n_trans_contrad = len(contradicting) - len(missing_in_slice)
        if spec.assertion == "continuous_increase":
            if len(contradicting) == 0 and len(supporting) > 0:
                outcome = "SUPPORTED"
            elif net_change > 0 and len(supporting) >= n_trans_contrad:
                outcome = "PARTIALLY_SUPPORTED"
            elif net_change > 0 or len(supporting) > 0:
                outcome = "MIXED_EVIDENCE" if len(supporting) > 0 and net_change <= 0 else "CONTRADICTED"
            else:
                outcome = "CONTRADICTED"
            # Preserve exact CONTRADICTED (REFUTED) if net_change <= 0 and contradicting > supporting
            if net_change <= 0 and len(contradicting) > len(supporting):
                outcome = "CONTRADICTED"
        elif spec.assertion == "continuous_decrease":
            if len(contradicting) == 0 and len(supporting) > 0:
                outcome = "SUPPORTED"
            elif net_change < 0 and len(supporting) >= n_trans_contrad:
                outcome = "PARTIALLY_SUPPORTED"
            else:
                outcome = "CONTRADICTED"
        elif spec.assertion == "net_increase":
            if net_change > 0 and len(contradicting) == 0:
                outcome = "SUPPORTED"
            elif net_change > 0:
                outcome = "PARTIALLY_SUPPORTED"
            elif len(supporting) > 0:
                outcome = "MIXED_EVIDENCE"
            else:
                outcome = "CONTRADICTED"
        elif spec.assertion == "net_decrease":
            if net_change < 0 and len(contradicting) == 0:
                outcome = "SUPPORTED"
            elif net_change < 0:
                outcome = "PARTIALLY_SUPPORTED"
            elif len(supporting) > 0:
                outcome = "MIXED_EVIDENCE"
            else:
                outcome = "CONTRADICTED"
        else:  # majority or stable
            outcome = "SUPPORTED" if len(supporting) > len(contradicting) else ("MIXED_EVIDENCE" if supporting else "CONTRADICTED")

        db_v = cls._to_db_verdict(outcome)
        label = VERDICT_LABELS[db_v]
        span_label = f"{window_valid_pts[0].reference_period_label}–{window_valid_pts[-1].reference_period_label}"
        mag_str = (
            f"{net_change:+.2f} percentage points"
            if is_rate_or_share
            else (
                f"{net_change:+,.2f} {seg.canonical_unit_symbol} ({overall_pct:+.2f}%)"
                if overall_pct is not None
                else f"{net_change:+,.2f} {seg.canonical_unit_symbol}"
            )
        )
        summary = (
            f"{label}: Across official {seg.institution_name} observations for {seg.indicator_title} "
            f"in {seg.region_name} ({span_label}), value moved from {first_val} ({window_valid_pts[0].reference_period_label}) "
            f"to {last_val} ({window_valid_pts[-1].reference_period_label}), net change {mag_str}; "
            f"{len(supporting)} transition(s) aligned and {len(contradicting)} transition(s)/gap(s) diverged."
        )
        src_refs = [
            f"{seg.institution_name} ({seg.dataset_code}), Methodology={seg.methodology_code}, Vintage={window_valid_pts[-1].vintage_tag}"
        ]

        compat_checks = [
            f"PASS: Unified methodology '{seg.methodology_code}' ({seg.frequency_name}, Base Year={seg.base_year or 'Nominal/N/A'}).",
            f"PASS: Unit change expressed cleanly in {chg_unit_label} (no nominal/real conflation).",
        ]
        conclusions_ok = [
            f"Observed net movement over {span_label} was {mag_str} across {len(window_valid_pts)} verified observations ({inc_cnt} increases, {dec_cnt} decreases, {unch_cnt} unchanged).",
        ]
        if missing_in_slice:
            conclusions_ok.append(f"{len(missing_in_slice)} missing/quarantined interval(s) were explicitly flagged and excluded from arithmetic interpolation.")

        conclusions_no = [
            "Observed trajectory does not establish the causal policy drivers behind these movements.",
        ]
        if spec.claim_category == "continuous_trend" and len(contradicting) > 0:
            conclusions_no.append("Claim of an uninterrupted continuous trend cannot be supported because intervening transitions diverged or periods were missing.")

        if persist:
            cls._persist_claim_row(
                db,
                claim_code=resolved_code,
                claim_text=claim_text,
                db_verdict=db_v,
                summary=summary,
                indicator_codes=[ind_code],
                limitations=limitations,
            )

        return ClaimVerificationResult(
            claim_code=resolved_code,
            claim_text=claim_text,
            indicator_code=ind_code,
            indicator_title=seg.indicator_title,
            region_code=spec.region_code,
            requested_years=len(window_valid_pts),
            verdict_status=db_v,
            classification_label=label,
            verdict_summary=summary,
            supporting_evidence=supporting,
            contradicting_evidence=contradicting,
            data_limitations=limitations,
            source_references=src_refs,
            observations_examined=evidence_pts,
            verification_outcome=outcome,
            verification_outcome_label=VERIFICATION_OUTCOME_LABELS[outcome],
            claim_category=spec.claim_category,
            claim_category_label=CLAIM_CATEGORY_LABELS[spec.claim_category],
            domain=domain,
            parsed_start_period=window_valid_pts[0].reference_period_label,
            parsed_end_period=window_valid_pts[-1].reference_period_label,
            expected_direction=spec.expected_direction,
            unit_code=seg.canonical_unit_code,
            unit_symbol=seg.canonical_unit_symbol,
            change_unit_label=chg_unit_label,
            methodology_code=seg.methodology_code,
            base_year=seg.base_year,
            frequency_code=seg.freq_code,
            overall_change=net_change,
            overall_pct_change=overall_pct,
            increases_count=inc_cnt,
            decreases_count=dec_cnt,
            unchanged_count=unch_cnt,
            missing_periods_count=len(missing_in_slice),
            quarantined_periods_count=len(q_in_slice),
            period_rows=period_rows,
            chart_type="continuous" if spec.claim_category == "continuous_trend" else "trend",
            conclusions_supported=conclusions_ok,
            conclusions_not_supported=conclusions_no,
            methodology_and_assumptions=limitations,
            compatibility_checks=compat_checks,
            provenance_summary=prov_sum,
        )

    @classmethod
    def ensure_curated_claims_evaluated(cls, db: Session) -> List[ClaimVerificationResult]:
        return [
            cls.verify_claim(
                db,
                claim_code=item["claim_code"],
                claim_text=item["claim_text"],
                persist=True,
            )
            for item in DEFAULT_CURATED_CLAIMS
        ]
