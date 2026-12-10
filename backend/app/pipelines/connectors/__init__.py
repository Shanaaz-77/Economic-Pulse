"""Official data source connector adapters."""

from app.pipelines.connectors.formats import (
    CsvDownloadConnector,
    DisabledRestrictedFeedConnector,
    ManualPdfIngestionConnector,
    RestJsonApiConnector,
    XlsxDownloadConnector,
    XmlResponseConnector,
)
from app.pipelines.connectors.mospi import MospiEsankhyikiConnector
from app.pipelines.connectors.oecd import OecdSdmxConnector
from app.pipelines.connectors.ogd_datagov import OgdDataGovConnector
from app.pipelines.connectors.worldbank import WorldBankConnector

__all__ = [
    "CsvDownloadConnector",
    "DisabledRestrictedFeedConnector",
    "ManualPdfIngestionConnector",
    "MospiEsankhyikiConnector",
    "OecdSdmxConnector",
    "OgdDataGovConnector",
    "RestJsonApiConnector",
    "WorldBankConnector",
    "XlsxDownloadConnector",
    "XmlResponseConnector",
]
