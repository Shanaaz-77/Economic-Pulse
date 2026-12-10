"""Format-specific base connectors (API JSON, CSV, XLSX, XML, Manual PDF) and restricted guards."""

from __future__ import annotations

import csv
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import xml.etree.ElementTree as ET

from app.pipelines.base import (
    BaseDataConnector,
    ConnectorConfigurationError,
    ConnectorDisabledError,
    ConnectorIntegrityError,
    ConnectorSecurityError,
    FetchRequest,
    RetrievedPage,
    compute_sha256,
    redact_sensitive_url,
)


class DisabledRestrictedFeedConnector(BaseDataConnector):
    """Explicit guard connector for commercially restricted feeds (e.g., NSE, BSE)."""

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        raise ConnectorDisabledError(
            f"Connector '{self.dataset_code}' is disabled due to licensing restrictions."
        )


class RestJsonApiConnector(BaseDataConnector):
    """Base connector for REST JSON APIs with payload parsing validation."""

    def _parse_json_bytes(self, raw: bytes) -> Any:
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ConnectorIntegrityError(
                f"Invalid JSON payload received from {self.dataset_code}: {exc}"
            ) from exc


class CsvDownloadConnector(BaseDataConnector):
    """Connector for official bulk CSV downloads without transforming values."""

    def __init__(self, *, download_path: str = "", default_filename: str = "dataset.csv", **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._download_path = download_path
        self._default_filename = default_filename

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        url = f"{self.metadata.base_url.rstrip('/')}/{self._download_path.lstrip('/')}".rstrip("/")
        resp = self._perform_http_request("GET", url, params=request.query_params or None)
        content = resp.content
        if not content or not content.strip():
            raise ConnectorIntegrityError(f"Empty CSV payload received from {self.dataset_code}.")
        try:
            text_body = content.decode("utf-8-sig")
            reader = csv.reader(io.StringIO(text_body))
            header = next(reader, None)
            if not header:
                raise ConnectorIntegrityError(f"CSV payload from {self.dataset_code} has no header row.")
        except (UnicodeDecodeError, csv.Error) as exc:
            raise ConnectorIntegrityError(f"Malformed CSV payload from {self.dataset_code}: {exc}") from exc

        return [
            RetrievedPage(
                page_number=1,
                source_url=redact_sensitive_url(str(resp.url)),
                http_status=resp.status_code,
                mime_type=resp.headers.get("content-type", "text/csv").split(";")[0].strip(),
                original_filename=request.filename_hint or self._default_filename,
                payload_bytes=content,
                sha256=compute_sha256(content),
                retrieved_at=datetime.now(timezone.utc),
                parsed_summary={"header_columns": len(header)},
            )
        ]


class XlsxDownloadConnector(BaseDataConnector):
    """Connector for official XLSX workbook downloads validating OOXML ZIP signature."""

    OOXML_MAGIC = b"PK\x03\x04"

    def __init__(self, *, download_path: str = "", default_filename: str = "dataset.xlsx", **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._download_path = download_path
        self._default_filename = default_filename

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        url = f"{self.metadata.base_url.rstrip('/')}/{self._download_path.lstrip('/')}".rstrip("/")
        resp = self._perform_http_request("GET", url, params=request.query_params or None)
        content = resp.content
        if not content.startswith(self.OOXML_MAGIC):
            raise ConnectorIntegrityError(
                f"Downloaded payload from {self.dataset_code} is not a valid XLSX/ZIP archive."
            )
        return [
            RetrievedPage(
                page_number=1,
                source_url=redact_sensitive_url(str(resp.url)),
                http_status=resp.status_code,
                mime_type=resp.headers.get(
                    "content-type",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
                .split(";")[0]
                .strip(),
                original_filename=request.filename_hint or self._default_filename,
                payload_bytes=content,
                sha256=compute_sha256(content),
                retrieved_at=datetime.now(timezone.utc),
            )
        ]


class XmlResponseConnector(BaseDataConnector):
    """Connector for XML / SDMX-XML responses enforcing XXE/DOCTYPE blocking."""

    def __init__(self, *, download_path: str = "", default_filename: str = "dataset.xml", **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._download_path = download_path
        self._default_filename = default_filename

    @staticmethod
    def validate_xml_bytes(raw: bytes, dataset_code: str) -> ET.Element:
        if not raw or not raw.strip():
            raise ConnectorIntegrityError(f"Empty XML payload received from {dataset_code}.")
        upper_head = raw[:4096].upper()
        if b"<!DOCTYPE" in upper_head or b"<!ENTITY" in upper_head:
            raise ConnectorSecurityError(
                f"Rejected XML payload containing DOCTYPE/ENTITY declarations from {dataset_code}."
            )
        try:
            return ET.fromstring(raw)
        except ET.ParseError as exc:
            raise ConnectorIntegrityError(
                f"Malformed XML payload received from {dataset_code}: {exc}"
            ) from exc

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        url = f"{self.metadata.base_url.rstrip('/')}/{self._download_path.lstrip('/')}".rstrip("/")
        resp = self._perform_http_request("GET", url, params=request.query_params or None)
        content = resp.content
        root = self.validate_xml_bytes(content, self.dataset_code)
        return [
            RetrievedPage(
                page_number=1,
                source_url=redact_sensitive_url(str(resp.url)),
                http_status=resp.status_code,
                mime_type=resp.headers.get("content-type", "application/xml").split(";")[0].strip(),
                original_filename=request.filename_hint or self._default_filename,
                payload_bytes=content,
                sha256=compute_sha256(content),
                retrieved_at=datetime.now(timezone.utc),
                parsed_summary={"root_tag": root.tag},
            )
        ]


class ManualPdfIngestionConnector(BaseDataConnector):
    """Connector for approved manual and verified official HTTP PDF workflows."""

    PDF_MAGIC = b"%PDF-"
    _SAFE_TABLE_FILE_RE = re.compile(r"^[A-Za-z0-9._-]+$")

    def __init__(
        self,
        *,
        staged_root: Optional[Path] = None,
        endpoint_template: Optional[str] = None,
        **kwargs: Any,
    ) -> None:
        super().__init__(**kwargs)
        self._staged_root = staged_root.resolve() if staged_root is not None else None
        self._endpoint_template = endpoint_template

    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        if request.staged_local_path is None:
            table_file = str(request.endpoint_params.get("table_file") or "").strip()
            if (
                self.metadata.endpoint_verified
                and self._endpoint_template
                and table_file
                and self._SAFE_TABLE_FILE_RE.match(table_file)
                and ".." not in table_file
            ):
                rel_path = self._endpoint_template.format(table_file=table_file)
                url = f"{self.metadata.base_url.rstrip('/')}/{rel_path.lstrip('/')}"
                resp = self._perform_http_request("GET", url, params=request.query_params or None)
                content = resp.content
                if not content.lstrip().startswith(self.PDF_MAGIC):
                    raise ConnectorIntegrityError(
                        f"Downloaded PDF '{table_file}' from {self.dataset_code} lacks %PDF- header."
                    )
                return [
                    RetrievedPage(
                        page_number=1,
                        source_url=redact_sensitive_url(str(resp.url)),
                        http_status=resp.status_code,
                        mime_type="application/pdf",
                        original_filename=request.filename_hint or table_file,
                        payload_bytes=content,
                        sha256=compute_sha256(content),
                        retrieved_at=datetime.now(timezone.utc),
                        parsed_summary={"table_file": table_file},
                    )
                ]
            raise ConnectorConfigurationError(
                f"Manual PDF workflow for {self.dataset_code} requires staged_local_path."
            )
        candidate = request.staged_local_path.resolve()
        if self._staged_root is not None:
            try:
                candidate.relative_to(self._staged_root)
            except ValueError as exc:
                raise ConnectorSecurityError(
                    "Staged PDF path must reside inside the configured staged_root directory."
                ) from exc
        if not candidate.exists() or not candidate.is_file():
            raise ConnectorConfigurationError(
                f"Staged PDF file not found for {self.dataset_code}."
            )

        content = candidate.read_bytes()
        if not content.startswith(self.PDF_MAGIC):
            raise ConnectorIntegrityError(
                f"Staged file '{candidate.name}' does not start with valid %PDF- signature."
            )

        return [
            RetrievedPage(
                page_number=1,
                source_url=self.metadata.base_url,
                http_status=None,
                mime_type="application/pdf",
                original_filename=request.filename_hint or candidate.name,
                payload_bytes=content,
                sha256=compute_sha256(content),
                retrieved_at=datetime.now(timezone.utc),
                parsed_summary={"manual_ingestion": True},
            )
        ]
