"""Open Government Data (OGD) India / data.gov.in API connector (GODL-India)."""

from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import Any, Dict, List, Optional

from app.pipelines.base import (
    ConnectorConfigurationError,
    ConnectorIntegrityError,
    ConnectorMetadata,
    ConnectorRateLimiter,
    FetchRequest,
    RetrievedPage,
    compute_sha256,
    redact_secret_text,
    redact_sensitive_url,
)
from app.pipelines.connectors.formats import RestJsonApiConnector, XmlResponseConnector

_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)
# Verified in Phase 2 catalog for CPCB National Air Quality (CAAQM)
VERIFIED_CPCB_AQI_RESOURCE_ID = "3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"


class OgdDataGovConnector(RestJsonApiConnector):
    """Connector for https://api.data.gov.in/resource/{resource_id} (requires OGD API key)."""

    ALLOWED_HOSTS = ("api.data.gov.in",)

    def __init__(
        self,
        *,
        institution_code: str = "CPCB",
        dataset_code: str = "CPCB_CAAQM_AIR_QUALITY",
        resource_id: Optional[str] = VERIFIED_CPCB_AQI_RESOURCE_ID,
        is_enabled: bool = True,
        rate_limit_rpm: int = 30,
        **kwargs: Any,
    ) -> None:
        valid_res_id = (
            bool(resource_id)
            and "{" not in str(resource_id)
            and bool(_UUID_RE.match(str(resource_id).strip()))
        )
        self._resource_id = str(resource_id).strip() if valid_res_id else None
        metadata = ConnectorMetadata(
            institution_code=institution_code,
            dataset_code=dataset_code,
            source_name="Open Government Data (OGD) Platform India",
            supported_formats=("json", "csv", "xml"),
            redistribution_status="OPEN_ATTRIBUTION",
            base_url="https://api.data.gov.in",
            endpoint_verified=valid_res_id,
            requires_credentials=True,
            credential_env_key="OGD_DATA_GOV_API_KEY",
        )
        super().__init__(
            metadata=metadata,
            is_enabled=is_enabled,
            allowed_hosts=self.ALLOWED_HOSTS,
            rate_limiter=kwargs.pop("rate_limiter", ConnectorRateLimiter(rate_limit_rpm)),
            **kwargs,
        )

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        if not self._resource_id:
            raise ConnectorConfigurationError(
                f"OgdDataGovConnector for {self.dataset_code} has no verified resource_id."
            )
        api_key = self._get_secret_from_env(self.metadata.credential_env_key)
        if not api_key:
            raise ConnectorConfigurationError(
                f"Missing environment key '{self.metadata.credential_env_key}'."
            )

        fmt = str(request.query_params.get("format", "json")).lower()
        if fmt not in {"json", "csv", "xml"}:
            raise ConnectorConfigurationError(f"Unsupported OGD format '{fmt}'.")

        url = f"{self.metadata.base_url}/resource/{self._resource_id}"
        limit = int(request.query_params.get("limit", 100))
        offset = int(request.query_params.get("offset", 0))
        page_num = 1
        collected: List[RetrievedPage] = []

        while len(collected) < request.max_pages:
            params: Dict[str, Any] = dict(request.query_params)
            params["api-key"] = api_key
            params["format"] = fmt
            params["limit"] = limit
            params["offset"] = offset

            resp = self._perform_http_request(
                "GET", url, params=params, secrets_to_mask=(api_key,)
            )
            content = resp.content
            if not content or not content.strip():
                raise ConnectorIntegrityError("Empty payload returned from data.gov.in OGD API.")

            summary: Dict[str, Any] = {"format": fmt, "offset": offset, "limit": limit}
            total_records: Optional[int] = None
            count_returned = 0

            if fmt == "json":
                try:
                    decoded = self._parse_json_bytes(content)
                except ConnectorIntegrityError as exc:
                    raise ConnectorIntegrityError(
                        redact_secret_text(str(exc), (api_key,))
                    ) from exc
                if not isinstance(decoded, dict) or "records" not in decoded:
                    raise ConnectorIntegrityError(
                        "Unexpected data.gov.in JSON structure (missing 'records')."
                    )
                records = decoded.get("records")
                if not isinstance(records, list):
                    raise ConnectorIntegrityError("data.gov.in 'records' field is not a list.")
                count_returned = len(records)
                total_raw = decoded.get("total")
                total_records = int(total_raw) if total_raw is not None else None
                summary["count"] = count_returned
                summary["total"] = total_records
            elif fmt == "xml":
                root = XmlResponseConnector.validate_xml_bytes(content, self.dataset_code)
                summary["root_tag"] = root.tag

            collected.append(
                RetrievedPage(
                    page_number=page_num,
                    source_url=redact_sensitive_url(str(resp.url)),
                    http_status=resp.status_code,
                    mime_type=resp.headers.get("content-type", f"application/{fmt}").split(";")[0].strip(),
                    original_filename=request.filename_hint
                    or f"ogd_{self._resource_id}_p{page_num}.{fmt}",
                    payload_bytes=content,
                    sha256=compute_sha256(content),
                    retrieved_at=datetime.now(timezone.utc),
                    parsed_summary=summary,
                )
            )

            if fmt != "json":
                break
            offset += count_returned
            if count_returned == 0 or count_returned < limit:
                break
            if total_records is not None and offset >= total_records:
                break
            page_num += 1

        return collected
