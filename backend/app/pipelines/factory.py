"""Connector factory mapping dataset registry metadata to verified/guarded connector instances."""

from __future__ import annotations

from typing import Any, Callable, Optional
import httpx

from app.core.config import get_settings
from app.db.models.core_metadata import DatasetAccessConfig, DatasetRegistry
from app.pipelines.base import (
    BaseDataConnector,
    ConnectorConfigurationError,
    ConnectorMetadata,
    ConnectorRateLimiter,
    RawArchiveWriter,
)
from app.pipelines.connectors import (
    DisabledRestrictedFeedConnector,
    ManualPdfIngestionConnector,
    MospiEsankhyikiConnector,
    OecdSdmxConnector,
    OgdDataGovConnector,
    WorldBankConnector,
)


def build_connector_for_dataset(
    dataset: DatasetRegistry,
    access_config: Optional[DatasetAccessConfig],
    *,
    institution_code: str,
    archive_writer: Optional[RawArchiveWriter] = None,
    http_client: Optional[httpx.Client] = None,
    sleeper: Optional[Callable[[float], None]] = None,
    env_getter: Optional[Callable[[str], Optional[str]]] = None,
) -> BaseDataConnector:
    """
    Construct the appropriate connector for a registered dataset.

    Enforces:
      - Commercially restricted feeds (NSE, BSE) always yield DisabledRestrictedFeedConnector.
      - Inactive datasets remain disabled.
      - Unverified endpoints / missing resource IDs stay disabled at availability check time.
    """
    writer = archive_writer or RawArchiveWriter(get_settings().raw_archive_path)
    common_kwargs: dict[str, Any] = {
        "archive_writer": writer,
        "http_client": http_client,
        "env_getter": env_getter,
    }
    if sleeper is not None:
        common_kwargs["sleeper"] = sleeper

    params = dict(access_config.connector_params_json or {}) if access_config else {}
    rate_limit = (access_config.rate_limit_rpm if access_config and access_config.rate_limit_rpm else 20)
    common_kwargs["rate_limiter"] = ConnectorRateLimiter(
        rate_limit, **({"sleeper": sleeper} if sleeper is not None else {})
    )

    if (
        dataset.redistribution_status == "COMMERCIAL_LICENSE_REQUIRED"
        or institution_code in {"NSE", "BSE"}
    ):
        return DisabledRestrictedFeedConnector(
            metadata=ConnectorMetadata(
                institution_code=institution_code,
                dataset_code=dataset.dataset_code,
                source_name=dataset.official_name,
                supported_formats=("csv",),
                redistribution_status="COMMERCIAL_LICENSE_REQUIRED",
                base_url=access_config.base_url if access_config else dataset.source_portal_url,
                endpoint_verified=False,
                requires_credentials=True,
                credential_env_key=access_config.credential_env_key if access_config else None,
            ),
            is_enabled=False,
            **common_kwargs,
        )

    code = dataset.dataset_code
    if code == "WB_WDI_GLOBAL_BENCHMARKS":
        return WorldBankConnector(
            dataset_code=code,
            is_enabled=dataset.is_active,
            rate_limit_rpm=rate_limit,
            **common_kwargs,
        )

    if code == "OECD_SDMX_CLI_MACRO":
        return OecdSdmxConnector(
            dataset_code=code,
            is_enabled=dataset.is_active,
            rate_limit_rpm=rate_limit,
            **common_kwargs,
        )

    if access_config and access_config.connector_type == "OGD_API":
        resource_id = params.get("resource_id")
        return OgdDataGovConnector(
            institution_code=institution_code,
            dataset_code=code,
            resource_id=resource_id,
            is_enabled=dataset.is_active,
            rate_limit_rpm=rate_limit,
            **common_kwargs,
        )

    if institution_code in {"MOSPI", "PLFS_MOSPI"} and access_config and access_config.connector_type == "REST_JSON":
        return MospiEsankhyikiConnector(
            institution_code=institution_code,
            dataset_code=code,
            endpoint_path=access_config.endpoint_template,
            is_enabled=dataset.is_active,
            rate_limit_rpm=rate_limit,
            email_env_key=access_config.credential_env_key or "MOSPI_ESANKHYIKI_EMAIL",
            **common_kwargs,
        )

    if access_config and access_config.connector_type == "PDF_MANUAL_ASSISTED":
        is_verified_pdf = bool(
            dataset.is_active
            and dataset.redistribution_status in {"OPEN_ATTRIBUTION", "CC_BY_4_0", "GODL_INDIA", "PUBLIC_DOMAIN"}
            and params.get("verification_status") == "VERIFIED_OFFICIAL_PDF_SOURCE"
        )
        pdf_kwargs = dict(common_kwargs)
        if params.get("allowed_hosts"):
            pdf_kwargs["allowed_hosts"] = tuple(params["allowed_hosts"])
        return ManualPdfIngestionConnector(
            endpoint_template=access_config.endpoint_template if is_verified_pdf else None,
            metadata=ConnectorMetadata(
                institution_code=institution_code,
                dataset_code=code,
                source_name=dataset.official_name,
                supported_formats=("pdf",),
                redistribution_status=dataset.redistribution_status,
                base_url=access_config.base_url,
                endpoint_verified=is_verified_pdf,
                requires_credentials=False,
            ),
            is_enabled=dataset.is_active,
            **pdf_kwargs,
        )

    if access_config is None:
        raise ConnectorConfigurationError(f"No DatasetAccessConfig registered for {code}.")

    return DisabledRestrictedFeedConnector(
        metadata=ConnectorMetadata(
            institution_code=institution_code,
            dataset_code=code,
            source_name=dataset.official_name,
            supported_formats=(access_config.response_format,),
            redistribution_status=dataset.redistribution_status,
            base_url=access_config.base_url,
            endpoint_verified=False,
            requires_credentials=access_config.auth_mechanism != "none",
            credential_env_key=access_config.credential_env_key,
        ),
        is_enabled=dataset.is_active,
        **common_kwargs,
    )
