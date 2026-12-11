"""Phase 5.4 Staging Pipeline and Multi-Category Data Quality Engine."""

from __future__ import annotations

import csv
from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, InvalidOperation
import io
import json
import logging
from pathlib import Path
from statistics import median
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid
import xml.etree.ElementTree as ET

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.data.canonical_dimensions_catalog import WORLDBANK_CODE_MAP
from app.db.models.core_metadata import (
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    FrequencyDefinition,
    GeographicRegion,
    MethodologyVersion,
    UnitAndCurrency,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import IngestionJob, IngestionLog, RawDatasetRecord
from app.db.models.staging_dq import DataValidationResult, StagingObservation
from app.pipelines.base import (
    ConnectorIntegrityError,
    ConnectorSecurityError,
    compute_sha256,
)
from app.pipelines.connectors.formats import XmlResponseConnector
from app.pipelines.parsers.economic_survey_pdf import parse_economic_survey_state_pdf

logger = logging.getLogger("economic_pulse.staging")

_MISSING_TOKENS = frozenset({"", "na", "n.a.", "n/a", "null", "none", "-", "..", "..."})
_REVISION_ORDER = {
    "Advance": 1,
    "BE": 1,
    "Quick": 2,
    "Provisional": 3,
    "RE": 4,
    "Revised": 5,
    "Final": 6,
    "Actual": 7,
}
_NON_NEGATIVE_FAMILIES = frozenset(
    {
        "currency_usd_current",
        "currency_usd_const_2015",
        "currency_per_capita_usd",
        "currency_per_capita_usd_2015",
        "currency_inr",
        "population",
        "price_index_2010",
        "price_index_2012",
        "price_index_2024",
        "fx_inr_per_usd",
    }
)


@dataclass
class StagingCandidate:
    """Intermediate parsed observation prior to DB persistence and DQ evaluation."""

    raw_record_id: uuid.UUID
    indicator_code: str
    region_code: str
    freq_code: str
    methodology_code: str
    vintage_tag: str
    source_record_id: str
    period_start_date: Optional[date]
    period_end_date: Optional[date]
    reference_period_label: str
    raw_value_text: Optional[str]
    original_unit_code: str
    normalized_unit_code: str
    revision_status: str
    publication_date: Optional[date] = None
    is_ytd_cumulative: bool = False
    declared_base_year: Optional[str] = None
    date_error_reason: Optional[str] = None


@dataclass(frozen=True)
class StagingValidationReport:
    """Structured summary produced by Phase 5.4 staging and DQ validation."""

    job_id: uuid.UUID
    staged_count: int
    passed_count: int
    quarantined_count: int
    rejected_count: int
    validation_results_count: int
    outlier_flagged_count: int
    missing_preserved_count: int
    job_status: str
    staging_ids: Tuple[uuid.UUID, ...] = ()


class RawArchiveReader:
    """Safely reads archived raw files without modifying originals and verifies SHA-256."""

    def __init__(self, archive_root: Optional[Path] = None) -> None:
        self._archive_root = (archive_root or get_settings().raw_archive_path).resolve()

    def read_verified_bytes(self, raw_record: RawDatasetRecord) -> bytes:
        if raw_record.raw_blob_uri:
            target = (self._archive_root / raw_record.raw_blob_uri).resolve()
            try:
                target.relative_to(self._archive_root)
            except ValueError as exc:
                raise ConnectorSecurityError(
                    f"Raw archive path traversal rejected: '{raw_record.raw_blob_uri}'."
                ) from exc
            if not target.exists() or not target.is_file():
                raise ConnectorIntegrityError(
                    f"Archived raw file missing for record {raw_record.id}: '{raw_record.raw_blob_uri}'."
                )
            content = target.read_bytes()
            actual_sha = compute_sha256(content)
            if actual_sha != raw_record.payload_sha256:
                raise ConnectorIntegrityError(
                    f"SHA-256 mismatch reading archive '{raw_record.raw_blob_uri}': "
                    f"expected {raw_record.payload_sha256}, got {actual_sha}."
                )
            return content

        if raw_record.raw_payload_json is not None:
            return json.dumps(raw_record.raw_payload_json).encode("utf-8")

        raise ConnectorIntegrityError(
            f"RawDatasetRecord {raw_record.id} has neither raw_blob_uri nor raw_payload_json."
        )


class SourceFieldMapper:
    """Parses raw JSON/CSV/XML payloads into typed StagingCandidate records."""

    @staticmethod
    def _parse_iso_date(raw_val: Any) -> Optional[date]:
        if raw_val is None:
            return None
        if isinstance(raw_val, date) and not isinstance(raw_val, datetime):
            return raw_val
        text = str(raw_val).strip()
        if not text:
            return None
        try:
            return date.fromisoformat(text[:10])
        except ValueError:
            return None

    @staticmethod
    def _annual_period_from_year(year_str: str) -> Tuple[Optional[date], Optional[date], Optional[str]]:
        clean = str(year_str or "").strip()
        if not clean.isdigit() or len(clean) != 4:
            return None, None, f"Unparseable year label '{clean}'."
        yr = int(clean)
        if yr < 1900 or yr > 2100:
            return None, None, f"Year '{yr}' outside valid historical range [1900, 2100]."
        return date(yr, 1, 1), date(yr, 12, 31), None

    @classmethod
    def parse_raw_record(
        cls,
        raw_record: RawDatasetRecord,
        raw_bytes: bytes,
        *,
        dataset_code: str,
        default_vintage_tag: Optional[str] = None,
    ) -> List[StagingCandidate]:
        ctype = (raw_record.content_type or "").lower()
        if "pdf" in ctype or (raw_record.raw_blob_uri or "").lower().endswith(".pdf"):
            return cls._parse_economic_survey_pdf_payload(
                raw_record,
                raw_bytes,
                dataset_code=dataset_code,
                default_vintage_tag=default_vintage_tag,
            )
        if "csv" in ctype or (raw_record.raw_blob_uri or "").lower().endswith(".csv"):
            return cls._parse_csv_payload(raw_record, raw_bytes, default_vintage_tag=default_vintage_tag)
        if "xml" in ctype or (raw_record.raw_blob_uri or "").lower().endswith(".xml"):
            return cls._parse_xml_payload(raw_record, raw_bytes, default_vintage_tag=default_vintage_tag)

        # JSON payload path
        try:
            decoded = json.loads(raw_bytes.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ConnectorIntegrityError(
                f"Malformed JSON in archived record {raw_record.id}: {exc}"
            ) from exc

        if dataset_code == "WB_WDI_GLOBAL_BENCHMARKS":
            return cls._parse_worldbank_json(raw_record, decoded, default_vintage_tag=default_vintage_tag)

        # Generic list-of-dicts / envelope JSON staging parser
        rows: List[Dict[str, Any]]
        if isinstance(decoded, list):
            rows = [r for r in decoded if isinstance(r, dict)]
        elif isinstance(decoded, dict):
            rows = [r for r in (decoded.get("records") or decoded.get("items") or []) if isinstance(r, dict)]
        else:
            raise ConnectorIntegrityError("Unsupported JSON payload root type for staging.")

        return [cls._row_dict_to_candidate(raw_record.id, r, default_vintage_tag) for r in rows]

    @classmethod
    def _parse_economic_survey_pdf_payload(
        cls,
        raw_record: RawDatasetRecord,
        raw_bytes: bytes,
        *,
        dataset_code: str,
        default_vintage_tag: Optional[str],
    ) -> List[StagingCandidate]:
        try:
            parsed_rows = parse_economic_survey_state_pdf(raw_bytes)
        except Exception as exc:
            raise ConnectorIntegrityError(
                f"Failed parsing official PDF archive '{raw_record.id}' ({dataset_code}): {exc}"
            ) from exc

        return [
            StagingCandidate(
                raw_record_id=raw_record.id,
                indicator_code=row.indicator_code,
                region_code=row.region_code,
                freq_code=row.freq_code,
                methodology_code=row.methodology_code,
                vintage_tag=default_vintage_tag or row.vintage_tag,
                source_record_id=row.source_record_id,
                period_start_date=row.period_start_date,
                period_end_date=row.period_end_date,
                reference_period_label=row.reference_period_label,
                raw_value_text=row.raw_value_text,
                original_unit_code=row.original_unit_code,
                normalized_unit_code=row.normalized_unit_code,
                revision_status=row.revision_status,
                publication_date=row.publication_date,
                is_ytd_cumulative=False,
                declared_base_year=row.declared_base_year,
            )
            for row in parsed_rows
        ]

    @classmethod
    def _parse_worldbank_json(
        cls,
        raw_record: RawDatasetRecord,
        decoded: Any,
        *,
        default_vintage_tag: Optional[str],
    ) -> List[StagingCandidate]:
        if isinstance(decoded, list) and len(decoded) >= 2 and isinstance(decoded[0], dict):
            meta = decoded[0]
            records = decoded[1] if isinstance(decoded[1], list) else []
        elif isinstance(decoded, dict) and isinstance(decoded.get("records"), list):
            meta = decoded.get("meta") if isinstance(decoded.get("meta"), dict) else {}
            records = decoded["records"]
        else:
            raise ConnectorIntegrityError(
                "World Bank JSON archive must follow [metadata, records] or {meta, records} envelope."
            )

        last_updated = cls._parse_iso_date(meta.get("lastupdated"))
        vintage_tag = default_vintage_tag or (
            f"WB_{last_updated.isoformat()}" if last_updated else f"WB_{raw_record.retrieved_at.date().isoformat()}"
        )

        candidates: List[StagingCandidate] = []
        for idx, row in enumerate(records):
            if not isinstance(row, dict):
                continue
            wb_ind_id = str((row.get("indicator") or {}).get("id") or "").strip()
            mapped = WORLDBANK_CODE_MAP.get(wb_ind_id)
            indicator_code = mapped["indicator_code"] if mapped else wb_ind_id
            unit_code = mapped["source_unit_code"] if mapped else str(row.get("unit") or "UNKNOWN")
            norm_unit_code = mapped["canonical_unit_code"] if mapped else unit_code
            meth_code = (
                mapped["methodology"]["methodology_code"] if mapped else "WB_WDI_UNMAPPED"
            )
            declared_base = mapped["methodology"].get("base_year") if mapped else None

            iso3 = str(row.get("countryiso3code") or (row.get("country") or {}).get("id") or "").strip()
            year_label = str(row.get("date") or "").strip()
            p_start, p_end, date_err = cls._annual_period_from_year(year_label)

            raw_val = row.get("value")
            raw_text = None if raw_val is None else str(raw_val).strip()

            source_row_id = f"WB:{wb_ind_id}:{iso3}:{year_label or idx}"
            candidates.append(
                StagingCandidate(
                    raw_record_id=raw_record.id,
                    indicator_code=indicator_code,
                    region_code=iso3,
                    freq_code="A",
                    methodology_code=meth_code,
                    vintage_tag=vintage_tag,
                    source_record_id=source_row_id[:255],
                    period_start_date=p_start,
                    period_end_date=p_end,
                    reference_period_label=year_label or "UNKNOWN",
                    raw_value_text=raw_text,
                    original_unit_code=unit_code,
                    normalized_unit_code=norm_unit_code,
                    revision_status="Actual",
                    publication_date=last_updated,
                    is_ytd_cumulative=False,
                    declared_base_year=declared_base,
                    date_error_reason=date_err,
                )
            )
        return candidates

    @classmethod
    def _parse_csv_payload(
        cls,
        raw_record: RawDatasetRecord,
        raw_bytes: bytes,
        *,
        default_vintage_tag: Optional[str],
    ) -> List[StagingCandidate]:
        try:
            text_body = raw_bytes.decode("utf-8-sig")
            reader = csv.DictReader(io.StringIO(text_body))
            if not reader.fieldnames:
                raise ConnectorIntegrityError("CSV archive contains no header columns.")
            return [
                cls._row_dict_to_candidate(raw_record.id, row, default_vintage_tag, idx=idx)
                for idx, row in enumerate(reader)
            ]
        except (UnicodeDecodeError, csv.Error) as exc:
            raise ConnectorIntegrityError(f"Malformed CSV archive: {exc}") from exc

    @classmethod
    def _parse_xml_payload(
        cls,
        raw_record: RawDatasetRecord,
        raw_bytes: bytes,
        *,
        default_vintage_tag: Optional[str],
    ) -> List[StagingCandidate]:
        root: ET.Element = XmlResponseConnector.validate_xml_bytes(raw_bytes, raw_record.source_record_id)
        rows: List[StagingCandidate] = []
        for idx, obs in enumerate(root.findall(".//observation")):
            row_dict = {child.tag: (child.text or "").strip() for child in obs}
            row_dict.update(obs.attrib)
            rows.append(
                cls._row_dict_to_candidate(raw_record.id, row_dict, default_vintage_tag, idx=idx)
            )
        return rows

    @classmethod
    def _row_dict_to_candidate(
        cls,
        raw_record_id: uuid.UUID,
        row: Dict[str, Any],
        default_vintage_tag: Optional[str],
        *,
        idx: int = 0,
    ) -> StagingCandidate:
        p_start = cls._parse_iso_date(row.get("period_start_date"))
        p_end = cls._parse_iso_date(row.get("period_end_date"))
        date_err: Optional[str] = None
        if row.get("period_start_date") and p_start is None:
            date_err = f"Unparseable period_start_date '{row.get('period_start_date')}'."
        elif row.get("period_end_date") and p_end is None:
            date_err = f"Unparseable period_end_date '{row.get('period_end_date')}'."
        elif p_start and p_end and p_end < p_start:
            date_err = f"period_end_date ({p_end}) precedes period_start_date ({p_start})."
            # Avoid tripping DB check ck_staging_period_order before DQ records the violation
            p_end = None

        raw_val = row.get("value") if "value" in row else row.get("raw_value_text")
        raw_text = None if raw_val is None else str(raw_val).strip()

        orig_unit = str(row.get("original_unit_code") or "UNKNOWN").strip()
        norm_unit = str(row.get("normalized_unit_code") or orig_unit).strip()
        vintage_tag = str(row.get("vintage_tag") or default_vintage_tag or "V1").strip()

        return StagingCandidate(
            raw_record_id=raw_record_id,
            indicator_code=str(row.get("indicator_code") or "").strip(),
            region_code=str(row.get("region_code") or "").strip(),
            freq_code=str(row.get("freq_code") or "").strip(),
            methodology_code=str(row.get("methodology_code") or "").strip(),
            vintage_tag=vintage_tag,
            source_record_id=str(row.get("source_record_id") or f"row_{idx}").strip()[:255],
            period_start_date=p_start,
            period_end_date=p_end,
            reference_period_label=str(row.get("reference_period_label") or "UNSPECIFIED").strip()[:64],
            raw_value_text=raw_text,
            original_unit_code=orig_unit[:48],
            normalized_unit_code=norm_unit[:48],
            revision_status=str(row.get("revision_status") or "Actual").strip()[:24],
            publication_date=cls._parse_iso_date(row.get("publication_date")),
            is_ytd_cumulative=str(row.get("is_ytd_cumulative") or "").lower() in {"true", "1", "yes"},
            declared_base_year=(
                str(row["declared_base_year"]).strip() if row.get("declared_base_year") else None
            ),
            date_error_reason=date_err,
        )


class StagingDataQualityService:
    """
    Executes Phase 5.4 staging persistence and 8-category Data Quality validation.

    Enforces:
      - Missing values stay NULL (`is_missing=True`), never replaced with zero.
      - Outliers are flagged (`OUTLIER_FLAGGED` / `WARNING`) and quarantined, never auto-rejected.
      - Blocking errors quarantine/reject rows so invalid data never enters analytics/core.
    """

    def __init__(
        self,
        *,
        archive_reader: Optional[RawArchiveReader] = None,
        max_valid_year: Optional[int] = None,
    ) -> None:
        self._reader = archive_reader or RawArchiveReader()
        self._max_valid_year = max_valid_year or (datetime.now(timezone.utc).year + 1)

    @staticmethod
    def _parse_decimal_preserve_null(raw_text: Optional[str]) -> Tuple[Optional[Decimal], bool, Optional[str]]:
        if raw_text is None:
            return None, True, None
        cleaned = raw_text.strip()
        if cleaned.lower() in _MISSING_TOKENS:
            return None, True, None
        try:
            dec = Decimal(cleaned)
            if not dec.is_finite():
                return None, False, f"Non-finite numeric literal '{cleaned}'."
            return dec, False, None
        except InvalidOperation:
            return None, False, f"Invalid numeric literal '{cleaned}'."

    @staticmethod
    def _period_matches_frequency(start: date, end: date, freq: FrequencyDefinition) -> bool:
        span_days = (end - start).days + 1
        tol_map = {
            "D": (1, 1),
            "W": (6, 8),
            "F": (13, 16),
            "M": (28, 31),
            "Q": (88, 93),
            "A": (360, 366),
        }
        lo, hi = tol_map.get(
            freq.freq_code,
            (max(1, int(freq.approx_days * 0.85)), max(1, int(freq.approx_days * 1.15))),
        )
        return lo <= span_days <= hi

    def stage_and_validate_job(
        self,
        db: Session,
        *,
        job_id: uuid.UUID,
        default_vintage_tag: Optional[str] = None,
        extra_candidates: Optional[Sequence[StagingCandidate]] = None,
    ) -> StagingValidationReport:
        """Read job's raw archive records, stage candidate rows, and execute all DQ checks."""
        job = db.execute(select(IngestionJob).where(IngestionJob.id == job_id)).scalar_one_or_none()
        if job is None:
            raise ConnectorIntegrityError(f"IngestionJob '{job_id}' not found.")
        dataset = db.execute(
            select(DatasetRegistry).where(DatasetRegistry.id == job.dataset_id)
        ).scalar_one()

        raw_records = db.execute(
            select(RawDatasetRecord).where(RawDatasetRecord.job_id == job.id)
        ).scalars().all()

        candidates: List[StagingCandidate] = list(extra_candidates or [])
        for raw_rec in raw_records:
            raw_bytes = self._reader.read_verified_bytes(raw_rec)
            parsed = SourceFieldMapper.parse_raw_record(
                raw_rec,
                raw_bytes,
                dataset_code=dataset.dataset_code,
                default_vintage_tag=default_vintage_tag,
            )
            candidates.extend(parsed)

        # Load reference dimensions once per batch
        units_map: Dict[str, UnitAndCurrency] = {
            u.unit_code: u for u in db.execute(select(UnitAndCurrency)).scalars().all()
        }
        freq_map: Dict[str, FrequencyDefinition] = {
            f.freq_code: f for f in db.execute(select(FrequencyDefinition)).scalars().all()
        }
        region_map: Dict[str, GeographicRegion] = {
            r.region_code: r for r in db.execute(select(GeographicRegion)).scalars().all()
        }
        ind_map: Dict[str, EconomicIndicator] = {
            i.indicator_code: i for i in db.execute(select(EconomicIndicator)).scalars().all()
        }
        meth_map: Dict[str, MethodologyVersion] = {
            m.methodology_code: m for m in db.execute(select(MethodologyVersion)).scalars().all()
        }

        existing_vintages = db.execute(
            select(DataVintage).where(DataVintage.dataset_id == dataset.id)
        ).scalars().all()
        vintage_by_tag = {v.vintage_tag: v for v in existing_vintages}

        staged_rows: List[Tuple[StagingCandidate, StagingObservation, Optional[Decimal], bool]] = []
        seen_batch_keys: set[Tuple[str, str, str, Optional[date], Optional[date], str, str]] = set()
        batch_duplicates: List[bool] = []

        # Pass 1: Persist StagingObservation in PENDING state with exact preserved raw values
        for cand in candidates:
            parsed_val, is_missing, _parse_err = self._parse_decimal_preserve_null(cand.raw_value_text)

            norm_val: Optional[Decimal] = None
            orig_unit = units_map.get(cand.original_unit_code)
            ind_obj = ind_map.get(cand.indicator_code)
            norm_unit = units_map.get(cand.normalized_unit_code)

            if (
                parsed_val is not None
                and orig_unit is not None
                and norm_unit is not None
                and ind_obj is not None
                and orig_unit.dimension_family == units_map.get(ind_obj.canonical_unit.unit_code, norm_unit).dimension_family
                and orig_unit.canonical_unit_code == norm_unit.unit_code
                and orig_unit.scale_to_canonical > 0
            ):
                norm_val = (parsed_val * orig_unit.scale_to_canonical).quantize(Decimal("0.00000001"))

            st = StagingObservation(
                job_id=job.id,
                raw_record_id=cand.raw_record_id,
                indicator_code=cand.indicator_code or "MISSING",
                region_code=cand.region_code or "MISSING",
                freq_code=cand.freq_code or "M",
                methodology_code=cand.methodology_code or "UNMAPPED",
                vintage_tag=cand.vintage_tag or "UNSET",
                source_record_id=cand.source_record_id or "UNSET",
                period_start_date=cand.period_start_date,
                period_end_date=cand.period_end_date,
                reference_period_label=cand.reference_period_label or "UNSPECIFIED",
                raw_value_text=None if is_missing else (cand.raw_value_text[:64] if cand.raw_value_text else None),
                parsed_original_value=parsed_val,
                original_unit_code=cand.original_unit_code or "UNKNOWN",
                candidate_normalized_value=norm_val,
                normalized_unit_code=cand.normalized_unit_code or (cand.original_unit_code or "UNKNOWN"),
                revision_status=cand.revision_status or "Actual",
                publication_date=cand.publication_date,
                is_ytd_cumulative=cand.is_ytd_cumulative,
                dq_state="PENDING",
            )
            db.add(st)

            batch_key = (
                cand.indicator_code,
                cand.region_code,
                cand.freq_code,
                cand.period_start_date,
                cand.period_end_date,
                cand.methodology_code,
                cand.vintage_tag,
            )
            is_batch_dup = batch_key in seen_batch_keys
            seen_batch_keys.add(batch_key)
            batch_duplicates.append(is_batch_dup)
            staged_rows.append((cand, st, parsed_val, is_missing))

        db.flush()

        # Precompute baseline MAD statistics per (indicator_code, region_code, methodology_code).
        # For non-rate trending levels (current/constant currency, index, population), compute MAD
        # over chronological period-to-period percentage changes so multi-decade growth is never misflagged.
        series_points: Dict[Tuple[str, str, str], List[Tuple[date, float]]] = {}
        for cand, _st, parsed_val, is_missing in staged_rows:
            if parsed_val is not None and not is_missing and cand.period_start_date is not None:
                key = (cand.indicator_code, cand.region_code, cand.methodology_code)
                series_points.setdefault(key, []).append((cand.period_start_date, float(parsed_val)))

        series_stats: Dict[Tuple[str, str, str], Tuple[float, float, bool]] = {}
        cand_pct_change: Dict[int, float] = {}
        for key, batch_pts in series_points.items():
            ind_obj = ind_map.get(key[0])
            reg_obj = region_map.get(key[1])
            meth_obj = meth_map.get(key[2])
            is_trending_level = meth_obj is not None and meth_obj.price_basis != "rate_pct"

            hist_pts: List[Tuple[date, float]] = []
            if ind_obj and reg_obj and meth_obj:
                db_rows = db.execute(
                    select(EconomicObservation.period_start_date, EconomicObservation.original_value).where(
                        EconomicObservation.indicator_id == ind_obj.id,
                        EconomicObservation.region_id == reg_obj.id,
                        EconomicObservation.methodology_id == meth_obj.id,
                        EconomicObservation.is_missing.is_(False),
                        EconomicObservation.is_latest_for_period.is_(True),
                    )
                ).all()
                hist_pts = [(p_d, float(v)) for p_d, v in db_rows if v is not None]

            by_date: Dict[date, float] = {d: v for d, v in hist_pts}
            for d, v in batch_pts:
                by_date.setdefault(d, v)
            ordered = sorted(by_date.items(), key=lambda x: x[0])

            if is_trending_level:
                pct_changes: List[float] = []
                date_to_pct: Dict[date, float] = {}
                for i in range(1, len(ordered)):
                    prev_v = ordered[i - 1][1]
                    curr_d, curr_v = ordered[i]
                    if abs(prev_v) > 1e-12:
                        chg = ((curr_v - prev_v) / abs(prev_v)) * 100.0
                        pct_changes.append(chg)
                        date_to_pct[curr_d] = chg
                if len(pct_changes) >= 5:
                    med = median(pct_changes)
                    mad = median([abs(x - med) for x in pct_changes])
                    series_stats[key] = (med, mad, True)
                    for idx_c, (c_obj, _st_obj, p_val, is_miss) in enumerate(staged_rows):
                        if (
                            p_val is not None
                            and not is_miss
                            and (c_obj.indicator_code, c_obj.region_code, c_obj.methodology_code) == key
                            and c_obj.period_start_date in date_to_pct
                        ):
                            cand_pct_change[idx_c] = date_to_pct[c_obj.period_start_date]
            else:
                vals = [v for _, v in ordered]
                if len(vals) >= 5:
                    med = median(vals)
                    mad = median([abs(x - med) for x in vals])
                    series_stats[key] = (med, mad, False)

        passed_cnt = 0
        quarantined_cnt = 0
        rejected_cnt = 0
        dq_results_cnt = 0
        outlier_cnt = 0
        missing_cnt = 0

        # Pass 2: Evaluate all DQ validation rules and persist DataValidationResult entries
        for idx, (cand, st, parsed_val, is_missing) in enumerate(staged_rows):
            row_errors: List[Tuple[str, str, Optional[Dict[str, Any]]]] = []
            row_warnings: List[Tuple[str, str, str, Optional[Dict[str, Any]]]] = []  # (rule, outcome, detail, json)
            row_infos: List[Tuple[str, str, Optional[Dict[str, Any]]]] = []

            # 1. Schema validation
            missing_req = [
                f_name
                for f_name, f_val in [
                    ("indicator_code", cand.indicator_code),
                    ("region_code", cand.region_code),
                    ("freq_code", cand.freq_code),
                    ("methodology_code", cand.methodology_code),
                    ("vintage_tag", cand.vintage_tag),
                    ("source_record_id", cand.source_record_id),
                ]
                if not f_val
            ]
            if missing_req:
                row_errors.append(
                    (
                        "DQ_SCHEMA_REQUIRED_FIELDS",
                        f"Missing required schema fields: {', '.join(missing_req)}.",
                        {"missing_fields": missing_req},
                    )
                )

            # 2. Type validation
            _, _, parse_err = self._parse_decimal_preserve_null(cand.raw_value_text)
            if parse_err:
                row_errors.append(("DQ_VALUE_TYPE", parse_err, {"raw_value_text": cand.raw_value_text}))

            # 3. Temporal & frequency validation
            freq_obj = freq_map.get(cand.freq_code)
            if cand.date_error_reason:
                row_errors.append(("DQ_INVALID_DATE", cand.date_error_reason, None))
            elif cand.period_start_date is None or cand.period_end_date is None:
                row_errors.append(
                    ("DQ_INVALID_DATE", "period_start_date and period_end_date are required.", None)
                )
            elif cand.period_end_date < cand.period_start_date:
                row_errors.append(
                    (
                        "DQ_INVALID_DATE",
                        f"period_end_date ({cand.period_end_date}) precedes period_start_date ({cand.period_start_date}).",
                        None,
                    )
                )
            elif cand.period_end_date.year > self._max_valid_year:
                row_errors.append(
                    (
                        "DQ_INVALID_DATE",
                        f"Observation date {cand.period_end_date} exceeds release horizon {self._max_valid_year}.",
                        {"period_end_date": cand.period_end_date.isoformat()},
                    )
                )
            elif freq_obj is None:
                row_errors.append(
                    ("DQ_UNEXPECTED_FREQUENCY", f"Unknown frequency code '{cand.freq_code}'.", None)
                )
            elif not self._period_matches_frequency(cand.period_start_date, cand.period_end_date, freq_obj):
                row_errors.append(
                    (
                        "DQ_UNEXPECTED_FREQUENCY",
                        f"Period {cand.period_start_date}..{cand.period_end_date} does not match frequency '{freq_obj.freq_code}'.",
                        None,
                    )
                )

            # 4. Geographic validation
            reg_obj = region_map.get(cand.region_code)
            if reg_obj is None:
                row_errors.append(
                    (
                        "DQ_GEOGRAPHIC_INCONSISTENCY",
                        f"Unregistered geographic region code '{cand.region_code}'.",
                        {"region_code": cand.region_code},
                    )
                )
            elif cand.period_end_date is not None:
                if cand.period_end_date < reg_obj.valid_from or (
                    reg_obj.valid_to is not None and cand.period_end_date > reg_obj.valid_to
                ):
                    row_errors.append(
                        (
                            "DQ_GEOGRAPHIC_INCONSISTENCY",
                            f"Observation date {cand.period_end_date} outside region '{reg_obj.region_code}' validity [{reg_obj.valid_from}, {reg_obj.valid_to}].",
                            None,
                        )
                    )

            # 5. Indicator, Unit & Base-Year validation
            ind_obj = ind_map.get(cand.indicator_code)
            unit_obj = units_map.get(cand.original_unit_code)
            meth_obj = meth_map.get(cand.methodology_code)

            if ind_obj is None:
                row_errors.append(
                    (
                        "DQ_SCHEMA_REQUIRED_FIELDS",
                        f"Unregistered canonical indicator_code '{cand.indicator_code}'.",
                        None,
                    )
                )
            if unit_obj is None:
                row_errors.append(
                    (
                        "DQ_INVALID_UNIT",
                        f"Unknown unit_code '{cand.original_unit_code}'.",
                        {"original_unit_code": cand.original_unit_code},
                    )
                )
            elif ind_obj is not None:
                ind_unit = ind_obj.canonical_unit
                if unit_obj.dimension_family != ind_unit.dimension_family:
                    row_errors.append(
                        (
                            "DQ_INVALID_UNIT",
                            f"Unit dimension mismatch: '{unit_obj.unit_code}' ({unit_obj.dimension_family}) "
                            f"incompatible with indicator '{ind_obj.indicator_code}' ({ind_unit.dimension_family}).",
                            None,
                        )
                    )

            if meth_obj is None:
                row_errors.append(
                    (
                        "DQ_BASE_YEAR_INCOMPATIBILITY",
                        f"Unregistered methodology_code '{cand.methodology_code}'.",
                        None,
                    )
                )
            else:
                if (
                    cand.declared_base_year is not None
                    and meth_obj.base_year is not None
                    and cand.declared_base_year != meth_obj.base_year
                ):
                    row_errors.append(
                        (
                            "DQ_BASE_YEAR_INCOMPATIBILITY",
                            f"Base-year conflict: source declares '{cand.declared_base_year}', "
                            f"target methodology '{meth_obj.methodology_code}' requires '{meth_obj.base_year}'.",
                            {
                                "declared_base_year": cand.declared_base_year,
                                "methodology_base_year": meth_obj.base_year,
                            },
                        )
                    )
                if ind_obj is not None and meth_obj.indicator_id is not None and meth_obj.indicator_id != ind_obj.id:
                    row_errors.append(
                        (
                            "DQ_BASE_YEAR_INCOMPATIBILITY",
                            f"Methodology '{meth_obj.methodology_code}' does not belong to indicator '{ind_obj.indicator_code}'.",
                            None,
                        )
                    )

            # 6. Physical/domain bounds
            if (
                parsed_val is not None
                and unit_obj is not None
                and unit_obj.dimension_family in _NON_NEGATIVE_FAMILIES
                and parsed_val < Decimal("0")
            ):
                row_errors.append(
                    (
                        "DQ_IMPOSSIBLE_VALUE",
                        f"Negative value {parsed_val} violates non-negative bound for {unit_obj.dimension_family}.",
                        {"parsed_value": str(parsed_val)},
                    )
                )

            # 7. Duplicate & Revision conflict validation
            if batch_duplicates[idx]:
                row_errors.append(
                    (
                        "DQ_DUPLICATE_RECORD",
                        f"Duplicate staging observation for {cand.indicator_code}/{cand.region_code}/{cand.reference_period_label} in same batch.",
                        None,
                    )
                )

            if (
                ind_obj is not None
                and reg_obj is not None
                and freq_obj is not None
                and meth_obj is not None
                and cand.period_start_date is not None
                and cand.period_end_date is not None
            ):
                existing_vin = vintage_by_tag.get(cand.vintage_tag)
                if existing_vin is not None:
                    same_vintage_obs = db.execute(
                        select(EconomicObservation).where(
                            EconomicObservation.indicator_id == ind_obj.id,
                            EconomicObservation.region_id == reg_obj.id,
                            EconomicObservation.frequency_id == freq_obj.id,
                            EconomicObservation.period_start_date == cand.period_start_date,
                            EconomicObservation.period_end_date == cand.period_end_date,
                            EconomicObservation.methodology_id == meth_obj.id,
                            EconomicObservation.vintage_id == existing_vin.id,
                        )
                    ).scalar_one_or_none()
                    if same_vintage_obs is not None:
                        existing_q = (
                            same_vintage_obs.original_value.quantize(Decimal("0.00000001"))
                            if same_vintage_obs.original_value is not None
                            else None
                        )
                        incoming_q = (
                            parsed_val.quantize(Decimal("0.00000001"))
                            if parsed_val is not None
                            else None
                        )
                        if existing_q != incoming_q:
                            row_errors.append(
                                (
                                    "DQ_REVISION_CONFLICT",
                                    f"Incoming value alters existing immutable vintage '{cand.vintage_tag}' without issuing a new vintage.",
                                    {"existing_value": str(same_vintage_obs.original_value), "incoming_value": str(parsed_val)},
                                )
                            )
                else:
                    # Check demotion of Final/Actual by an earlier revision label on same date
                    latest_obs = db.execute(
                        select(EconomicObservation, DataVintage)
                        .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
                        .where(
                            EconomicObservation.indicator_id == ind_obj.id,
                            EconomicObservation.region_id == reg_obj.id,
                            EconomicObservation.frequency_id == freq_obj.id,
                            EconomicObservation.period_start_date == cand.period_start_date,
                            EconomicObservation.period_end_date == cand.period_end_date,
                            EconomicObservation.methodology_id == meth_obj.id,
                            EconomicObservation.is_latest_for_period.is_(True),
                        )
                    ).first()
                    if latest_obs is not None:
                        _prev_obs, prev_vintage = latest_obs
                        prev_rank = _REVISION_ORDER.get(prev_vintage.revision_status, 0)
                        new_rank = _REVISION_ORDER.get(cand.revision_status, 0)
                        if prev_rank >= 6 and new_rank < prev_rank:
                            row_errors.append(
                                (
                                    "DQ_REVISION_CONFLICT",
                                    f"Cannot demote existing '{prev_vintage.revision_status}' release to '{cand.revision_status}'.",
                                    None,
                                )
                            )

            # 8. Completeness (missing preserved cleanly) & Statistical anomaly detection
            if is_missing and not row_errors:
                missing_cnt += 1
                row_warnings.append(
                    (
                        "DQ_MISSING_OBSERVATION",
                        "PASSED",
                        "Official missing observation preserved as NULL; never replaced with zero.",
                        {"is_missing": True},
                    )
                )

            if not row_errors and parsed_val is not None:
                stats_key = (cand.indicator_code, cand.region_code, cand.methodology_code)
                if stats_key in series_stats:
                    med, mad, diff_mode = series_stats[stats_key]
                    metric_val = cand_pct_change.get(idx) if diff_mode else float(parsed_val)
                    scale = 1.4826 * mad
                    if metric_val is not None and scale > 0:
                        z_score = abs(metric_val - med) / scale
                        if z_score > 4.0:
                            outlier_cnt += 1
                            row_warnings.append(
                                (
                                    "DQ_STATISTICAL_OUTLIER",
                                    "OUTLIER_FLAGGED",
                                    f"Robust MAD z-score={z_score:.2f} (>4.0) flagged for shock verification; never auto-rejected.",
                                    {"median": med, "mad": mad, "robust_z": round(z_score, 4), "diff_mode": diff_mode},
                                )
                            )

            # Record explicit validation outcomes & determine dq_state
            if row_errors:
                st.dq_state = "QUARANTINED"
                quarantined_cnt += 1
                for rule_code, detail, diag_json in row_errors:
                    db.add(
                        DataValidationResult(
                            staging_record_id=st.id,
                            job_id=job.id,
                            rule_code=rule_code,
                            severity="ERROR",
                            outcome="FAILED",
                            diagnostic_detail=detail,
                            diagnostic_json=diag_json,
                        )
                    )
                    dq_results_cnt += 1
            elif any(w[1] == "OUTLIER_FLAGGED" for w in row_warnings):
                # Outliers are quarantined (not rejected/deleted) until verified as CONFIRMED_VALID_SHOCK
                st.dq_state = "QUARANTINED"
                quarantined_cnt += 1
                for rule_code, outcome, detail, diag_json in row_warnings:
                    db.add(
                        DataValidationResult(
                            staging_record_id=st.id,
                            job_id=job.id,
                            rule_code=rule_code,
                            severity="WARNING",
                            outcome=outcome,
                            diagnostic_detail=detail,
                            diagnostic_json=diag_json,
                        )
                    )
                    dq_results_cnt += 1
            else:
                st.dq_state = "PASSED"
                passed_cnt += 1
                for rule_code, outcome, detail, diag_json in row_warnings:
                    db.add(
                        DataValidationResult(
                            staging_record_id=st.id,
                            job_id=job.id,
                            rule_code=rule_code,
                            severity="WARNING",
                            outcome=outcome,
                            diagnostic_detail=detail,
                            diagnostic_json=diag_json,
                        )
                    )
                    dq_results_cnt += 1
                if not row_warnings:
                    row_infos.append(
                        (
                            "DQ_ALL_CHECKS",
                            "Passed schema, type, temporal, geographic, unit, completeness, duplicate, and outlier checks.",
                            None,
                        )
                    )
                for rule_code, detail, diag_json in row_infos:
                    db.add(
                        DataValidationResult(
                            staging_record_id=st.id,
                            job_id=job.id,
                            rule_code=rule_code,
                            severity="INFO",
                            outcome="PASSED",
                            diagnostic_detail=detail,
                            diagnostic_json=diag_json,
                        )
                    )
                    dq_results_cnt += 1

        job.records_passed = passed_cnt
        job.records_quarantined = quarantined_cnt
        if quarantined_cnt > 0 or rejected_cnt > 0:
            job.status = "partial_quarantined"
        else:
            job.status = "completed"

        db.add(
            IngestionLog(
                job_id=job.id,
                level="WARNING" if quarantined_cnt > 0 else "INFO",
                stage="validate",
                message=(
                    f"Staged {len(staged_rows)} rows: passed={passed_cnt}, "
                    f"quarantined={quarantined_cnt}, outliers_flagged={outlier_cnt}, "
                    f"missing_preserved={missing_cnt}."
                ),
                context_json={
                    "staged": len(staged_rows),
                    "passed": passed_cnt,
                    "quarantined": quarantined_cnt,
                    "outliers_flagged": outlier_cnt,
                    "missing_preserved": missing_cnt,
                },
            )
        )
        db.commit()

        return StagingValidationReport(
            job_id=job.id,
            staged_count=len(staged_rows),
            passed_count=passed_cnt,
            quarantined_count=quarantined_cnt,
            rejected_count=rejected_cnt,
            validation_results_count=dq_results_cnt,
            outlier_flagged_count=outlier_cnt,
            missing_preserved_count=missing_cnt,
            job_status=job.status,
            staging_ids=tuple(st.id for _c, st, _p, _m in staged_rows),
        )

    @staticmethod
    def review_outlier_validation(
        db: Session,
        *,
        validation_result_id: uuid.UUID,
        decision: str,
        reviewer_user_id: Optional[uuid.UUID] = None,
    ) -> StagingObservation:
        """
        Review a statistical outlier finding:
          - CONFIRMED_VALID_SHOCK -> promotes staging row to dq_state='PASSED'
          - CONFIRMED_BAD_DATA -> marks staging row dq_state='REJECTED'
        """
        if decision not in {"CONFIRMED_VALID_SHOCK", "CONFIRMED_BAD_DATA"}:
            raise ConnectorIntegrityError(f"Invalid outlier review decision '{decision}'.")

        val_res = db.execute(
            select(DataValidationResult).where(DataValidationResult.id == validation_result_id)
        ).scalar_one_or_none()
        if val_res is None:
            raise ConnectorIntegrityError(f"DataValidationResult '{validation_result_id}' not found.")

        staging_rec = db.execute(
            select(StagingObservation).where(StagingObservation.id == val_res.staging_record_id)
        ).scalar_one()

        val_res.review_decision = decision
        val_res.reviewed_by_user_id = reviewer_user_id
        val_res.reviewed_at = datetime.now(timezone.utc)

        if decision == "CONFIRMED_VALID_SHOCK":
            # Promote only if no ERROR/FAILED rules block this staging record
            blocking = db.execute(
                select(DataValidationResult).where(
                    DataValidationResult.staging_record_id == staging_rec.id,
                    DataValidationResult.severity == "ERROR",
                    DataValidationResult.outcome == "FAILED",
                )
            ).scalars().all()
            if blocking:
                raise ConnectorIntegrityError(
                    "Cannot confirm shock for staging record that also has blocking ERROR rules."
                )
            staging_rec.dq_state = "PASSED"
        else:
            staging_rec.dq_state = "REJECTED"

        db.commit()
        return staging_rec
