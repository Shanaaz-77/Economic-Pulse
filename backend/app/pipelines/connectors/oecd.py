"""OECD SDMX REST API connector (CC BY 4.0)."""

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
from app.pipelines.connectors.formats import RestJsonApiConnector, XmlResponseConnector


class OecdSdmxConnector(RestJsonApiConnector):
    """Connector for https://sdmx.oecd.org/public/rest (CC BY 4.0, rate-limited)."""

    ALLOWED_HOSTS = ("sdmx.oecd.org",)

    def __init__(
        self,
        *,
        dataset_code: str = "OECD_SDMX_CLI_MACRO",
        is_enabled: bool = True,
        rate_limit_rpm: int = 20,
        **kwargs: Any,
    ) -> None:
        metadata = ConnectorMetadata(
            institution_code="OECD",
            dataset_code=dataset_code,
            source_name="OECD Data Explorer SDMX REST API",
            supported_formats=("sdmx_json", "csv", "xml"),
            redistribution_status="OPEN_ATTRIBUTION",
            base_url="https://sdmx.oecd.org/public/rest",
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
        flow_ref = str(request.endpoint_params.get("flow_ref", "")).strip()
        key = str(request.endpoint_params.get("key", "all")).strip()
        if not flow_ref:
            raise ConnectorConfigurationError(
                "OecdSdmxConnector requires endpoint_params['flow_ref'] (e.g. 'OECD.SDD.STES,DSD_STES@DF_CLI,4.0')."
            )

        response_format = str(request.endpoint_params.get("format", "sdmx_json")).lower()
        accept_map = {
            "sdmx_json": "application/vnd.sdmx.data+json;version=1.0.0",
            "json": "application/vnd.sdmx.data+json;version=1.0.0",
            "csv": "application/vnd.sdmx.data+csv;version=1.0.0",
            "xml": "application/vnd.sdmx.genericdata+xml;version=2.1",
        }
        if response_format not in accept_map:
            raise ConnectorConfigurationError(f"Unsupported OECD format '{response_format}'.")

        url = f"{self.metadata.base_url}/data/{flow_ref}/{key}"
        params: Dict[str, Any] = dict(request.query_params)
        headers = {"Accept": accept_map[response_format]}

        resp = self._perform_http_request("GET", url, params=params or None, headers=headers)
        content = resp.content
        if not content or not content.strip():
            raise ConnectorIntegrityError("Empty response received from OECD SDMX API.")

        ext = "json" if "json" in response_format else response_format
        mime = resp.headers.get("content-type", accept_map[response_format]).split(";")[0].strip()

        summary: Dict[str, Any] = {"format": response_format}
        if ext == "json":
            decoded = self._parse_json_bytes(content)
            if not isinstance(decoded, dict) or ("data" not in decoded and "dataSets" not in decoded):
                raise ConnectorIntegrityError(
                    "Unexpected OECD SDMX-JSON envelope (missing 'data' or 'dataSets')."
                )
        elif ext == "xml":
            root = XmlResponseConnector.validate_xml_bytes(content, self.dataset_code)
            summary["root_tag"] = root.tag

        safe_flow = flow_ref.replace(",", "_").replace("@", "_")
        return [
            RetrievedPage(
                page_number=1,
                source_url=redact_sensitive_url(str(resp.url)),
                http_status=resp.status_code,
                mime_type=mime,
                original_filename=request.filename_hint or f"{safe_flow}.{ext}",
                payload_bytes=content,
                sha256=compute_sha256(content),
                retrieved_at=datetime.now(timezone.utc),
                parsed_summary=summary,
            )
        ]
