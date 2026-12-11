"""ORM model registration for Alembic metadata discovery."""

from app.db.base_class import Base  # noqa: F401
from app.db.models.user import (  # noqa: F401
    User,
    Role,
    UserRole,
    UserSession,
    EmailVerificationToken,
    PasswordResetToken,
)
from app.db.models.audit import AuditEvent  # noqa: F401
from app.db.models.core_metadata import (  # noqa: F401
    DataSourceInstitution,
    DatasetRegistry,
    DatasetAccessConfig,
    DatasetPublication,
    UnitAndCurrency,
    FrequencyDefinition,
    GeographicRegion,
    EconomicIndicator,
    MethodologyVersion,
    DataVintage,
)
from app.db.models.core_observations import EconomicObservation  # noqa: F401
from app.db.models.raw_ingestion import (  # noqa: F401
    IngestionJob,
    IngestionLog,
    RawDatasetRecord,
)
from app.db.models.staging_dq import (  # noqa: F401
    StagingObservation,
    DataValidationResult,
)
from app.db.models.analytics_layer import (  # noqa: F401
    AnalyticsIndicatorSnapshot,
    AnalyticsTransmissionMetric,
    EvidenceClaim,
)
from app.db.models.ml_layer import (  # noqa: F401
    TrainingDatasetSnapshot,
    ModelRegistry,
    ModelEvaluation,
    ForecastRecord,
    ForecastUncertaintyInterval,
    XaiExplanation,
    PolicySimulation,
)
