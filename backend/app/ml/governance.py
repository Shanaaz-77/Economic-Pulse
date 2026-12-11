"""Phase 7.1 ML Infrastructure, Lifecycle Governance & Reproducible Artifact Serialization."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.models.core_metadata import EconomicIndicator
from app.db.models.ml_layer import ModelEvaluation, ModelRegistry, TrainingDatasetSnapshot
from app.db.models.user import User
from app.pipelines.base import sanitize_archive_segment
from app.services.audit_service import AuditService

logger = logging.getLogger("economic_pulse.ml.governance")

LIFECYCLE_TO_DB_STATUS: Dict[str, str] = {
    "REGISTERED": "candidate",
    "TRAINING": "candidate",
    "EVALUATED": "candidate",
    "APPROVED": "candidate",
    "DEPLOYED": "production",
    "RETIRED": "archived",
}

ALLOWED_TRANSITIONS: Dict[str, frozenset[str]] = {
    "REGISTERED": frozenset({"TRAINING", "RETIRED"}),
    "TRAINING": frozenset({"EVALUATED", "RETIRED"}),
    "EVALUATED": frozenset({"APPROVED", "RETIRED"}),
    "APPROVED": frozenset({"DEPLOYED", "RETIRED"}),
    "DEPLOYED": frozenset({"RETIRED"}),
    "RETIRED": frozenset(),
}


class ModelArtifactStore:
    """Safely persists and verifies serialized JSON model artifacts outside Git."""

    def __init__(self, artifacts_root: Optional[Path] = None) -> None:
        self._root = (artifacts_root or get_settings().model_artifacts_path).resolve()

    @property
    def root(self) -> Path:
        return self._root

    def save_artifact(
        self,
        *,
        model_code: str,
        version_tag: str,
        payload: Dict[str, Any],
    ) -> tuple[str, str]:
        safe_code = sanitize_archive_segment(model_code.upper())
        safe_ver = sanitize_archive_segment(version_tag)
        serialized = json.dumps(payload, sort_keys=True, indent=2).encode("utf-8")
        digest = hashlib.sha256(serialized).hexdigest()

        target_dir = (self._root / safe_code / safe_ver).resolve()
        target_dir.relative_to(self._root)
        target_dir.mkdir(parents=True, exist_ok=True)

        file_path = (target_dir / f"{digest[:12]}_model.json").resolve()
        file_path.relative_to(self._root)
        if not file_path.exists():
            file_path.write_bytes(serialized)
        return file_path.relative_to(self._root).as_posix(), digest

    def load_verified_artifact(self, *, artifact_uri: str, expected_sha256: Optional[str] = None) -> Dict[str, Any]:
        target = (self._root / artifact_uri).resolve()
        target.relative_to(self._root)
        if not target.exists() or not target.is_file():
            raise AppError(
                code="MODEL_ARTIFACT_MISSING",
                message=f"Model artifact '{artifact_uri}' was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        raw = target.read_bytes()
        actual_sha = hashlib.sha256(raw).hexdigest()
        if expected_sha256 and actual_sha != expected_sha256:
            raise AppError(
                code="MODEL_ARTIFACT_CORRUPT",
                message="Model artifact SHA-256 verification failed.",
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        return json.loads(raw.decode("utf-8"))


@dataclass(frozen=True)
class ModelGovernanceSummary:
    model_id: uuid.UUID
    model_code: str
    version_tag: str
    model_family: str
    db_status: str
    lifecycle_state: str
    artifact_uri: Optional[str]


class MlGovernanceService:
    """Manages ML model registration, lifecycle transitions, approvals, deployments, and retirement."""

    @staticmethod
    def get_governance_meta(model: ModelRegistry) -> Dict[str, Any]:
        hp = dict(model.hyperparameters_json or {})
        return dict(hp.get("_governance") or {})

    @staticmethod
    def _set_governance_meta(model: ModelRegistry, gov: Dict[str, Any]) -> None:
        hp = dict(model.hyperparameters_json or {})
        hp["_governance"] = gov
        model.hyperparameters_json = hp

    @classmethod
    def register_model(
        cls,
        db: Session,
        *,
        model_code: str,
        version_tag: str,
        model_family: str,
        model_name: str,
        target_indicator_id: uuid.UUID,
        training_snapshot_id: uuid.UUID,
        hyperparameters: Optional[Dict[str, Any]] = None,
        feature_list: Optional[List[str]] = None,
        training_period_start: Optional[str] = None,
        training_period_end: Optional[str] = None,
        training_data_vintage: Optional[str] = None,
        limitations: Optional[List[str]] = None,
    ) -> ModelRegistry:
        existing = db.execute(
            select(ModelRegistry).where(
                ModelRegistry.model_code == model_code,
                ModelRegistry.version_tag == version_tag,
            )
        ).scalar_one_or_none()
        if existing is not None:
            raise AppError(
                code="MODEL_VERSION_EXISTS",
                message=f"Model '{model_code}' version '{version_tag}' is already registered.",
                status_code=status.HTTP_409_CONFLICT,
            )

        gov = {
            "lifecycle_state": "REGISTERED",
            "model_name": model_name,
            "feature_list": list(feature_list or []),
            "training_period_start": training_period_start,
            "training_period_end": training_period_end,
            "training_data_vintage": training_data_vintage,
            "limitations": list(limitations or []),
            "evaluation_summary": None,
            "baseline_comparison": None,
            "approved_by_email": None,
            "approved_at": None,
            "approval_notes": None,
            "deployed_by_email": None,
            "deployed_at": None,
            "retired_at": None,
            "retirement_reason": None,
            "artifact_sha256": None,
        }
        hp = dict(hyperparameters or {})
        hp["_governance"] = gov

        model = ModelRegistry(
            model_code=model_code,
            version_tag=version_tag,
            model_family=model_family,
            target_indicator_id=target_indicator_id,
            training_snapshot_id=training_snapshot_id,
            hyperparameters_json=hp,
            status=LIFECYCLE_TO_DB_STATUS["REGISTERED"],
        )
        db.add(model)
        db.flush()
        return model

    @classmethod
    def transition_state(
        cls,
        db: Session,
        *,
        model: ModelRegistry,
        next_state: str,
        updates: Optional[Dict[str, Any]] = None,
    ) -> ModelRegistry:
        gov = cls.get_governance_meta(model)
        curr_state = gov.get("lifecycle_state", "REGISTERED")
        if next_state not in ALLOWED_TRANSITIONS.get(curr_state, frozenset()):
            raise AppError(
                code="INVALID_MODEL_LIFECYCLE_TRANSITION",
                message=f"Cannot transition model {model.model_code}:{model.version_tag} from '{curr_state}' to '{next_state}'.",
                status_code=status.HTTP_409_CONFLICT,
            )
        gov["lifecycle_state"] = next_state
        if updates:
            gov.update(updates)
        cls._set_governance_meta(model, gov)
        model.status = LIFECYCLE_TO_DB_STATUS[next_state]
        db.flush()
        return model

    @classmethod
    def approve_model(
        cls,
        db: Session,
        *,
        model_id: uuid.UUID,
        actor: User,
        notes: str,
        ip_address: str = "127.0.0.1",
        allow_below_baseline_override: bool = False,
    ) -> ModelRegistry:
        model = db.execute(select(ModelRegistry).where(ModelRegistry.id == model_id)).scalar_one_or_none()
        if model is None:
            raise AppError(
                code="MODEL_NOT_FOUND",
                message=f"Model '{model_id}' not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        evals = db.execute(
            select(ModelEvaluation).where(ModelEvaluation.model_id == model.id)
        ).scalars().all()
        if not evals:
            raise AppError(
                code="MODEL_NOT_EVALUATED",
                message="A model cannot be approved without recorded walk-forward evaluation metrics.",
                status_code=status.HTTP_409_CONFLICT,
            )

        gov = cls.get_governance_meta(model)
        baseline_cmp = gov.get("baseline_comparison") or {}
        if (
            baseline_cmp.get("beats_or_matches_baseline") is False
            and not allow_below_baseline_override
        ):
            raise AppError(
                code="MODEL_BELOW_BASELINE",
                message=(
                    "Model failed to beat or match baseline MAE/RMSE in walk-forward evaluation; "
                    "cannot approve without explicit override justification."
                ),
                status_code=status.HTTP_409_CONFLICT,
            )

        cls.transition_state(
            db,
            model=model,
            next_state="APPROVED",
            updates={
                "approved_by_email": actor.email,
                "approved_at": datetime.now(timezone.utc).isoformat(),
                "approval_notes": notes.strip(),
            },
        )
        AuditService.record(
            db,
            action="ml.model.approve",
            outcome="success",
            target_type="ml_model",
            target_id=str(model.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "model_code": model.model_code,
                "version_tag": model.version_tag,
                "notes": notes.strip(),
            },
        )
        db.commit()
        return model

    @classmethod
    def deploy_model(
        cls,
        db: Session,
        *,
        model_id: uuid.UUID,
        actor: User,
        ip_address: str = "127.0.0.1",
    ) -> ModelRegistry:
        model = db.execute(select(ModelRegistry).where(ModelRegistry.id == model_id)).scalar_one_or_none()
        if model is None:
            raise AppError(
                code="MODEL_NOT_FOUND",
                message=f"Model '{model_id}' not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        gov = cls.get_governance_meta(model)
        if gov.get("lifecycle_state") != "APPROVED":
            raise AppError(
                code="MODEL_APPROVAL_REQUIRED",
                message=(
                    f"Model must be in APPROVED state before deployment "
                    f"(current state: '{gov.get('lifecycle_state')}')."
                ),
                status_code=status.HTTP_409_CONFLICT,
            )

        # Retire any prior deployed model for the same (model_code) or same target indicator + family without overwriting history
        prior_prod = db.execute(
            select(ModelRegistry).where(
                ModelRegistry.model_code == model.model_code,
                ModelRegistry.status == "production",
                ModelRegistry.id != model.id,
            )
        ).scalars().all()
        now_iso = datetime.now(timezone.utc).isoformat()
        for prev in prior_prod:
            cls.transition_state(
                db,
                model=prev,
                next_state="RETIRED",
                updates={
                    "retired_at": now_iso,
                    "retirement_reason": f"Superseded by {model.model_code}:{model.version_tag}",
                },
            )

        cls.transition_state(
            db,
            model=model,
            next_state="DEPLOYED",
            updates={
                "deployed_by_email": actor.email,
                "deployed_at": now_iso,
            },
        )
        AuditService.record(
            db,
            action="ml.model.deploy",
            outcome="success",
            target_type="ml_model",
            target_id=str(model.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "model_code": model.model_code,
                "version_tag": model.version_tag,
                "retired_prior_count": len(prior_prod),
            },
        )
        db.commit()
        return model

    @classmethod
    def retire_model(
        cls,
        db: Session,
        *,
        model_id: uuid.UUID,
        actor: User,
        reason: str,
        ip_address: str = "127.0.0.1",
    ) -> ModelRegistry:
        model = db.execute(select(ModelRegistry).where(ModelRegistry.id == model_id)).scalar_one_or_none()
        if model is None:
            raise AppError(
                code="MODEL_NOT_FOUND",
                message=f"Model '{model_id}' not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        cls.transition_state(
            db,
            model=model,
            next_state="RETIRED",
            updates={
                "retired_at": datetime.now(timezone.utc).isoformat(),
                "retirement_reason": reason.strip(),
            },
        )
        AuditService.record(
            db,
            action="ml.model.retire",
            outcome="success",
            target_type="ml_model",
            target_id=str(model.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={"model_code": model.model_code, "version_tag": model.version_tag, "reason": reason.strip()},
        )
        db.commit()
        return model
