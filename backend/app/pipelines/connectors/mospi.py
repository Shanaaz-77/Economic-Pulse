"""MoSPI e-Sankhyiki API connector (GODL-India)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.pipelines.base import (
    AvailabilityStatus,
    ConnectorConfigurationError,
    ConnectorIntegrityError,
    ConnectorMetadata,
    ConnectorRateLimiter,
    ConnectorStatus,
    FetchRequest,
    RetrievedPage,
    compute_sha256,
    redact_secret_text,
    redact_sensitive_url,
)
from app.pipelines.connectors.formats import RestJsonApiConnector

VERIFIED_MOSPI_ENDPOINTS = frozenset({"/api/getCPIIndex", "/api/getItemIndex"})


class MospiEsankhyikiConnector(RestJsonApiConnector):
    """
    Connector for https://api.mospi.gov.in (short-lived JWT authentication).

    Only explicitly verified CPI endpoints (/api/getCPIIndex, /api/getItemIndex) are marked
    verified; NAS/IIP/PLFS/ASI sub-paths remain blocked until verified against live Swagger.
    """

    ALLOWED_HOSTS = ("api.mospi.gov.in",)

    def __init__(
        self,
        *,
        institution_code: str = "MOSPI",
        dataset_code: str = "MOSPI_CPI_RETAIL",
        endpoint_path: Optional[str] = "/api/getCPIIndex",
        is_enabled: bool = True,
        rate_limit_rpm: int = 30,
        email_env_key: str = "MOSPI_ESANKHYIKI_EMAIL",
        password_env_key: str = "MOSPI_ESANKHYIKI_PASSWORD",
        **kwargs: Any,
    ) -> None:
        is_verified = (
            bool(endpoint_path)
            and "{" not in str(endpoint_path)
            and str(endpoint_path).strip() in VERIFIED_MOSPI_ENDPOINTS
        )
        self._endpoint_path = str(endpoint_path).strip() if is_verified else None
        self._password_env_key = password_env_key
        metadata = ConnectorMetadata(
            institution_code=institution_code,
            dataset_code=dataset_code,
            source_name="MoSPI e-Sankhyiki API",
            supported_formats=("json",),
            redistribution_status="OPEN_ATTRIBUTION",
            base_url="https://api.mospi.gov.in",
            endpoint_verified=is_verified,
            requires_credentials=True,
            credential_env_key=email_env_key,
        )
        super().__init__(
            metadata=metadata,
            is_enabled=is_enabled,
            allowed_hosts=self.ALLOWED_HOSTS,
            rate_limiter=kwargs.pop("rate_limiter", ConnectorRateLimiter(rate_limit_rpm)),
            **kwargs,
        )

    def check_availability(self) -> AvailabilityStatus:
        base_status = super().check_availability()
        if not base_status.available:
            return base_status
        pwd = self._get_secret_from_env(self._password_env_key)
        if not pwd:
            return AvailabilityStatus(
                available=False,
                status=ConnectorStatus.MISSING_CREDENTIALS,
                reason=f"Required environment credential '{self._password_env_key}' is not configured.",
                institution_code=self.institution_code,
                dataset_code=self.dataset_code,
                requires_credentials=True,
                credentials_configured=False,
            )
        return base_status

    def _authenticate_jwt(self) -> str:
        email = self._get_secret_from_env(self.metadata.credential_env_key)
        password = self._get_secret_from_env(self._password_env_key)
        if not email or not password:
            raise ConnectorConfigurationError(
                "MoSPI authentication requires both email and password environment variables."
            )
        login_url = f"{self.metadata.base_url}/api/login"
        resp = self._perform_http_request(
            "POST",
            login_url,
            json_body={"email": email, "password": password},
            secrets_to_mask=(email, password),
        )
        data = self._parse_json_bytes(resp.content)
        token = None
        if isinstance(data, dict):
            token = (
                data.get("token")
                or data.get("access_token")
                or (data.get("data") or {}).get("token")
                if isinstance(data.get("data"), dict)
                else data.get("token") or data.get("access_token")
            )
        if not token or not isinstance(token, str):
            raise ConnectorIntegrityError(
                redact_secret_text(
                    "MoSPI /api/login response did not include a JWT token.",
                    (email, password),
                )
            )
        return token

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        if not self._endpoint_path:
            raise ConnectorConfigurationError(
                f"MoSPI endpoint path for {self.dataset_code} is unverified."
            )
        jwt_token = self._authenticate_jwt()
        url = f"{self.metadata.base_url}{self._endpoint_path}"

        page_num = int(request.query_params.get("page", 1))
        total_pages = 1
        collected: List[RetrievedPage] = []

        while page_num <= total_pages and len(collected) < request.max_pages:
            params: Dict[str, Any] = dict(request.query_params)
            if "page" in request.query_params or page_num > 1:
                params["page"] = page_num

            resp = self._perform_http_request(
                "GET",
                url,
                params=params or None,
                headers={"Authorization": f"Bearer {jwt_token}"},
                secrets_to_mask=(jwt_token,),
            )
            payload = resp.content
            decoded = self._parse_json_bytes(payload)
            if not isinstance(decoded, (dict, list)):
                raise ConnectorIntegrityError("Unexpected MoSPI JSON response type.")

            if isinstance(decoded, dict):
                meta = decoded.get("meta") if isinstance(decoded.get("meta"), dict) else decoded
                if meta.get("total_pages"):
                    total_pages = int(meta["total_pages"])

            collected.append(
                RetrievedPage(
                    page_number=page_num,
                    source_url=redact_sensitive_url(str(resp.url)),
                    http_status=resp.status_code,
                    mime_type="application/json",
                    original_filename=request.filename_hint
                    or f"{self.dataset_code.lower()}_p{page_num}.json",
                    payload_bytes=payload,
                    sha256=compute_sha256(payload),
                    retrieved_at=datetime.now(timezone.utc),
                    parsed_summary={"page": page_num, "total_pages": total_pages},
                )
            )
            page_num += 1

        return collected
