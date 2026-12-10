"""Phase 5.5 Canonical Economic Observation Transformer."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
import logging
from typing import Dict, List, Optional, Tuple
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.core_metadata import (
    DatasetPublication,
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
from app.pipelines.base import ConnectorIntegrityError

logger = logging.getLogger("economic_pulse.transformer")


@dataclass(frozen=True)
class TransformationReport:
    """Structured result of promoting validated staging rows into core.economic_observations."""

    job_id: uuid.UUID
    eligible_passed_count: int
    inserted_count: int
    skipped_existing_count: int
    revisions_superseded_count: int
    missing_values_promoted_count: int
    observation_ids: Tuple[uuid.UUID, ...] = ()


class CanonicalObservationTransformer:
    """
    Transforms strictly validated (`dq_state='PASSED'`) staging rows into canonical
    `core.economic_observations`, enforcing base-year isolation, unit conversion rules,
    null-preserving missing semantics, and historical vintage preservation.
    """

    @staticmethod
    def _compute_normalized_value(
        *,
        original_value: Optional[Decimal],
        original_unit: UnitAndCurrency,
        normalized_unit: UnitAndCurrency,
    ) -> Optional[Decimal]:
        if original_value is None:
            return None
        # Strict invariant: never convert across incompatible dimension families or undocumented targets
        if original_unit.dimension_family != normalized_unit.dimension_family:
            return None
        if original_unit.canonical_unit_code != normalized_unit.unit_code:
            return None
        if original_unit.scale_to_canonical <= 0:
            return None
        return (original_value * original_unit.scale_to_canonical).quantize(Decimal("0.00000001"))

    @staticmethod
    def _get_or_create_publication_and_vintage(
        db: Session,
        *,
        dataset: DatasetRegistry,
        st: StagingObservation,
        source_url: Optional[str],
        cache_pub: Dict[Tuple[uuid.UUID, str], DatasetPublication],
        cache_vintage: Dict[Tuple[uuid.UUID, str], DataVintage],
    ) -> DataVintage:
        v_key = (dataset.id, st.vintage_tag)
        if v_key in cache_vintage:
            return cache_vintage[v_key]

        existing_vin = db.execute(
            select(DataVintage).where(
                DataVintage.dataset_id == dataset.id,
                DataVintage.vintage_tag == st.vintage_tag,
            )
        ).scalar_one_or_none()
        if existing_vin is not None:
            cache_vintage[v_key] = existing_vin
            return existing_vin

        pub_obj: Optional[DatasetPublication] = None
        if st.publication_date is not None:
            pub_title = f"{dataset.dataset_code} release {st.publication_date.isoformat()}"
            p_key = (dataset.id, pub_title)
            pub_obj = cache_pub.get(p_key)
            if pub_obj is None:
                pub_obj = db.execute(
                    select(DatasetPublication).where(
                        DatasetPublication.dataset_id == dataset.id,
                        DatasetPublication.publication_date == st.publication_date,
                        DatasetPublication.publication_title == pub_title,
                    )
                ).scalar_one_or_none()
            if pub_obj is None:
                pub_obj = DatasetPublication(
                    dataset_id=dataset.id,
                    publication_title=pub_title,
                    official_release_url=source_url,
                    publication_date=st.publication_date,
                )
                db.add(pub_obj)
                db.flush()
            cache_pub[p_key] = pub_obj

        vin_date = st.publication_date or datetime.now(timezone.utc).date()
        vin_obj = DataVintage(
            dataset_id=dataset.id,
            publication_id=pub_obj.id if pub_obj else None,
            vintage_date=vin_date,
            revision_status=st.revision_status,
            vintage_tag=st.vintage_tag,
        )
        db.add(vin_obj)
        db.flush()
        cache_vintage[v_key] = vin_obj
        return vin_obj

    def promote_job_observations(
        self,
        db: Session,
        *,
        job_id: uuid.UUID,
    ) -> TransformationReport:
        """Promote validated (`dq_state='PASSED'`) observations for an ingestion job into core."""
        job = db.execute(select(IngestionJob).where(IngestionJob.id == job_id)).scalar_one_or_none()
        if job is None:
            raise ConnectorIntegrityError(f"IngestionJob '{job_id}' not found.")

        dataset = db.execute(
            select(DatasetRegistry).where(DatasetRegistry.id == job.dataset_id)
        ).scalar_one()

        passed_rows = db.execute(
            select(StagingObservation)
            .where(
                StagingObservation.job_id == job.id,
                StagingObservation.dq_state == "PASSED",
            )
            .order_by(StagingObservation.processed_at.asc())
        ).scalars().all()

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
        raw_map: Dict[uuid.UUID, RawDatasetRecord] = {
            r.id: r
            for r in db.execute(
                select(RawDatasetRecord).where(RawDatasetRecord.job_id == job.id)
            )
            .scalars()
            .all()
        }

        cache_pub: Dict[Tuple[uuid.UUID, str], DatasetPublication] = {}
        cache_vintage: Dict[Tuple[uuid.UUID, str], DataVintage] = {}

        inserted_ids: List[uuid.UUID] = []
        skipped_cnt = 0
        superseded_cnt = 0
        missing_cnt = 0
        now_utc = datetime.now(timezone.utc)

        for st in passed_rows:
            if st.dq_state != "PASSED":
                raise ConnectorIntegrityError(
                    f"Blocked attempt to promote non-PASSED staging row '{st.id}'."
                )
            if st.period_start_date is None or st.period_end_date is None:
                raise ConnectorIntegrityError(
                    f"Staging row '{st.id}' lacks valid period bounds."
                )

            ind = ind_map.get(st.indicator_code)
            reg = region_map.get(st.region_code)
            freq = freq_map.get(st.freq_code)
            meth = meth_map.get(st.methodology_code)
            orig_unit = units_map.get(st.original_unit_code)
            norm_unit = units_map.get(st.normalized_unit_code) or (
                ind.canonical_unit if ind else None
            )
            if not (ind and reg and freq and meth and orig_unit and norm_unit):
                raise ConnectorIntegrityError(
                    f"Missing canonical dimension reference while transforming staging row '{st.id}'."
                )
            if meth.indicator_id is not None and meth.indicator_id != ind.id:
                raise ConnectorIntegrityError(
                    f"Methodology '{meth.methodology_code}' incompatible with indicator '{ind.indicator_code}'."
                )

            raw_rec = raw_map.get(st.raw_record_id)
            vintage = self._get_or_create_publication_and_vintage(
                db,
                dataset=dataset,
                st=st,
                source_url=raw_rec.source_url if raw_rec else dataset.source_portal_url,
                cache_pub=cache_pub,
                cache_vintage=cache_vintage,
            )

            # Check idempotency against unique constraint uq_obs_vintage_key
            existing_same = db.execute(
                select(EconomicObservation).where(
                    EconomicObservation.indicator_id == ind.id,
                    EconomicObservation.region_id == reg.id,
                    EconomicObservation.frequency_id == freq.id,
                    EconomicObservation.period_start_date == st.period_start_date,
                    EconomicObservation.period_end_date == st.period_end_date,
                    EconomicObservation.methodology_id == meth.id,
                    EconomicObservation.vintage_id == vintage.id,
                )
            ).scalar_one_or_none()
            if existing_same is not None:
                skipped_cnt += 1
                continue

            # Preserve historical vintages cleanly: update prior latest flag if newer vintage supersedes it
            prior_latest_rows = db.execute(
                select(EconomicObservation, DataVintage)
                .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
                .where(
                    EconomicObservation.indicator_id == ind.id,
                    EconomicObservation.region_id == reg.id,
                    EconomicObservation.frequency_id == freq.id,
                    EconomicObservation.period_start_date == st.period_start_date,
                    EconomicObservation.period_end_date == st.period_end_date,
                    EconomicObservation.methodology_id == meth.id,
                    EconomicObservation.is_latest_for_period.is_(True),
                )
            ).all()

            is_latest = True
            for prior_obs, prior_vin in prior_latest_rows:
                if (vintage.vintage_date, vintage.created_at) >= (
                    prior_vin.vintage_date,
                    prior_vin.created_at,
                ):
                    prior_obs.is_latest_for_period = False
                    if vintage.supersedes_vintage_id is None:
                        vintage.supersedes_vintage_id = prior_vin.id
                    superseded_cnt += 1
                else:
                    is_latest = False

            # Check shock review flags from DataValidationResult
            shock_verified = db.execute(
                select(DataValidationResult).where(
                    DataValidationResult.staging_record_id == st.id,
                    DataValidationResult.outcome == "OUTLIER_FLAGGED",
                    DataValidationResult.review_decision == "CONFIRMED_VALID_SHOCK",
                )
            ).scalar_one_or_none()

            is_outlier_flagged = shock_verified is not None
            validation_status = "PASSED_OUTLIER_VERIFIED" if shock_verified else "PASSED"

            is_missing = st.parsed_original_value is None
            if is_missing:
                missing_cnt += 1
                orig_value: Optional[Decimal] = None
                norm_value: Optional[Decimal] = None
            else:
                orig_value = st.parsed_original_value
                norm_value = self._compute_normalized_value(
                    original_value=orig_value,
                    original_unit=orig_unit,
                    normalized_unit=norm_unit,
                )

            data_status = (
                "Licensed_Market"
                if dataset.redistribution_status == "COMMERCIAL_LICENSE_REQUIRED"
                else "Official_Verified"
            )

            obs = EconomicObservation(
                indicator_id=ind.id,
                region_id=reg.id,
                frequency_id=freq.id,
                methodology_id=meth.id,
                vintage_id=vintage.id,
                staging_record_id=st.id,
                period_start_date=st.period_start_date,
                period_end_date=st.period_end_date,
                reference_period_label=st.reference_period_label,
                is_ytd_cumulative=st.is_ytd_cumulative,
                source_record_id=st.source_record_id,
                original_value=orig_value,
                original_unit_id=orig_unit.id,
                normalized_value=norm_value,
                normalized_unit_id=norm_unit.id,
                is_missing=is_missing,
                is_outlier_flagged=is_outlier_flagged,
                is_latest_for_period=is_latest,
                data_status=data_status,
                validation_status=validation_status,
                retrieved_at=raw_rec.retrieved_at if raw_rec else now_utc,
                validated_at=now_utc,
            )
            db.add(obs)
            db.flush()
            inserted_ids.append(obs.id)

        db.add(
            IngestionLog(
                job_id=job.id,
                level="INFO",
                stage="promote",
                message=(
                    f"Promoted canonical observations for {dataset.dataset_code}: "
                    f"eligible={len(passed_rows)}, inserted={len(inserted_ids)}, "
                    f"skipped_existing={skipped_cnt}, superseded={superseded_cnt}."
                ),
                context_json={
                    "eligible_passed": len(passed_rows),
                    "inserted": len(inserted_ids),
                    "skipped_existing": skipped_cnt,
                    "revisions_superseded": superseded_cnt,
                    "missing_preserved": missing_cnt,
                },
            )
        )
        db.commit()

        return TransformationReport(
            job_id=job.id,
            eligible_passed_count=len(passed_rows),
            inserted_count=len(inserted_ids),
            skipped_existing_count=skipped_cnt,
            revisions_superseded_count=superseded_cnt,
            missing_values_promoted_count=missing_cnt,
            observation_ids=tuple(inserted_ids),
        )
