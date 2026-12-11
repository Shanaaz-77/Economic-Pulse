"""World Bank Indicators API v2 connector (CC BY 4.0)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from app.pipelines.base import (
    ConnectorConfigurationError,
    ConnectorIntegrityError,
    ConnectorMetadata,
    ConnectorRateLimiter,
    FetchRequest,
    RetrievedPage,
    compute_sha256,
    redact_sensitive_url,
)
from app.pipelines.connectors.formats import RestJsonApiConnector


class WorldBankConnector(RestJsonApiConnector):
    """Connector for https://api.worldbank.org/v2 (open REST JSON/XML API, no auth required)."""

    ALLOWED_HOSTS = ("api.worldbank.org",)

    def __init__(
        self,
        *,
        dataset_code: str = "WB_WDI_GLOBAL_BENCHMARKS",
        is_enabled: bool = True,
        rate_limit_rpm: int = 60,
        **kwargs: Any,
    ) -> None:
        metadata = ConnectorMetadata(
            institution_code="WORLDBANK",
            dataset_code=dataset_code,
            source_name="World Bank Indicators API v2",
            supported_formats=("json", "xml"),
            redistribution_status="OPEN_ATTRIBUTION",
            base_url="https://api.worldbank.org/v2",
            endpoint_verified=True,
            requires_credentials=False,
        )
        super().__init__(
            metadata=metadata,
            is_enabled=is_enabled,
            allowed_hosts=self.ALLOWED_HOSTS,
            rate_limiter=kwargs.pop("rate_limiter", ConnectorRateLimiter(rate_limit_rpm)),
            **kwargs,
        )

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        iso = str(request.endpoint_params.get("iso", "IND")).strip()
        indicator_code = str(request.endpoint_params.get("indicator_code", "")).strip()
        if not indicator_code:
            raise ConnectorConfigurationError(
                "WorldBankConnector requires endpoint_params['indicator_code'] (e.g. 'NY.GDP.MKTP.KD.ZG')."
            )

        url = f"{self.metadata.base_url}/country/{iso}/indicator/{indicator_code}"
        per_page = int(request.query_params.get("per_page", 100))
        page_num = int(request.query_params.get("page", 1))
        total_pages = 1
        collected: List[RetrievedPage] = []

        while page_num <= total_pages and len(collected) < request.max_pages:
            params: Dict[str, Any] = {"format": "json", "per_page": per_page}
            for k, v in request.query_params.items():
                if k not in {"format", "per_page", "page"}:
                    params[k] = v
            if page_num > 1:
                params["page"] = page_num

            resp = self._perform_http_request("GET", url, params=params)
            payload = resp.content
            decoded = self._parse_json_bytes(payload)

            if isinstance(decoded, list) and len(decoded) >= 1 and isinstance(decoded[0], dict):
                meta = decoded[0]
                if "message" in meta and len(decoded) == 1:
                    raise ConnectorIntegrityError(
                        f"World Bank API returned error payload: {meta.get('message')}"
                    )
                total_pages = int(meta.get("pages") or 1)
                row_count = len(decoded[1]) if len(decoded) > 1 and isinstance(decoded[1], list) else 0
            else:
                raise ConnectorIntegrityError(
                    "Unexpected World Bank JSON response structure (expected [metadata, records])."
                )

            collected.append(
                RetrievedPage(
                    page_number=page_num,
                    source_url=redact_sensitive_url(str(resp.url)),
                    http_status=resp.status_code,
                    mime_type="application/json",
                    original_filename=request.filename_hint
                    or f"{iso}_{indicator_code}_p{page_num}.json",
                    payload_bytes=payload,
                    sha256=compute_sha256(payload),
                    retrieved_at=datetime.now(timezone.utc),
                    parsed_summary={"page": page_num, "total_pages": total_pages, "row_count": row_count},
                )
            )
            page_num += 1

        return collected
