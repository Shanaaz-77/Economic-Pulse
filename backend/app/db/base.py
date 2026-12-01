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
