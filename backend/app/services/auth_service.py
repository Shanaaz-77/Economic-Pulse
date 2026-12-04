"""Authentication, email verification, session lifecycle, and password recovery service."""

from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.permissions import RoleName, get_effective_permissions
from app.core.security import (
    generate_csrf_token,
    generate_numeric_otp,
    generate_opaque_token,
    hash_password,
    hash_token,
    hash_verification_otp,
    needs_password_rehash,
    normalize_email,
    validate_password_strength,
    verify_password,
    verify_verification_otp_hash,
)
from app.db.models.user import User, UserSession
from app.repositories.user_repo import UserRepository
from app.schemas.auth import (
    AuthSessionResponse,
    RegisterResponse,
    SessionItemResponse,
    UserProfileResponse,
)
from app.services.audit_service import AuditService
from app.services.email_service import EmailService

# Pre-computed dummy hash for timing-safe login rejection when email does not exist
_DUMMY_PASSWORD_HASH = hash_password("Dummy!TimingSafe#Password99")


def _build_user_profile(user: User) -> UserProfileResponse:
    roles = sorted({ur.role.name for ur in user.user_roles if ur.role is not None})
    if not roles:
        roles = [RoleName.REGISTERED_USER.value]
    permissions = sorted(p.value for p in get_effective_permissions(roles))
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        status=user.status,
        email_verified=user.email_verified,
        email_verified_at=user.email_verified_at,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        roles=roles,
        permissions=permissions,
    )


class AuthService:
    @staticmethod
    def register_user(
        db: Session,
        *,
        full_name: str,
        email: str,
        password: str,
        ip_address: Optional[str] = None,
    ) -> RegisterResponse:
        settings = get_settings()
        normalized_email = normalize_email(email)

        password_errors = validate_password_strength(password, normalized_email)
        if password_errors:
            raise AppError(
                code="WEAK_PASSWORD",
                message=" ".join(password_errors),
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=password_errors,
            )

        existing = UserRepository.get_by_email(db, normalized_email)
        if existing is not None:
            AuditService.record(
                db,
                action="auth.register_conflict",
                outcome="failure",
                target_type="user",
                target_id=str(existing.id),
                actor_email=normalized_email,
                ip_address=ip_address,
                metadata={"reason": "duplicate_email"},
            )
            db.commit()
            raise AppError(
                code="REGISTRATION_CONFLICT",
                message="Unable to register with that email address. If you already have an account, please sign in or reset your password.",
                status_code=status.HTTP_409_CONFLICT,
            )

        default_role = UserRepository.ensure_role(
            db,
            RoleName.REGISTERED_USER.value,
            "Standard authenticated user with access to analytical tools and own account.",
        )

        # Least privilege: new accounts NEVER receive admin via public registration
        user = UserRepository.create_user(
            db,
            email=normalized_email,
            full_name=full_name,
            password_hash=hash_password(password),
            email_verified=False,
            status="active",
        )
        UserRepository.assign_role(db, user, default_role)

        raw_otp = generate_numeric_otp(5)
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES
        )
        UserRepository.create_verification_token(
            db,
            user_id=user.id,
            token_hash=hash_verification_otp(raw_otp, str(user.id)),
            expires_at=expires_at,
        )

        AuditService.record(
            db,
            action="auth.register",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
            metadata={"assigned_roles": [default_role.name]},
        )
        try:
            EmailService.send_verification_email(
                to_email=user.email,
                full_name=user.full_name,
                raw_token=raw_otp,
                expires_minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES,
            )
        except AppError:
            db.rollback()
            raise

        db.commit()

        return RegisterResponse(
            message=(
                f"Registration successful. A 5-digit OTP has been sent to {user.email}. "
                "Please enter the 5-digit OTP to verify your account before signing in."
            ),
            email=user.email,
            email_verified=False,
            email_sent=True,
        )

    @staticmethod
    def verify_email(
        db: Session,
        *,
        raw_token: str,
        email: Optional[str] = None,
        ip_address: Optional[str] = None,
    ) -> UserProfileResponse:
        cleaned_otp = raw_token.strip()
        now = datetime.now(timezone.utc)

        scoped_user_id = None
        if email:
            scoped_user = UserRepository.get_by_email(db, normalize_email(email))
            if scoped_user is not None:
                scoped_user_id = scoped_user.id

        candidate_rows = (
            UserRepository.get_unused_verification_tokens(db, user_id=scoped_user_id)
            if (not email or scoped_user_id is not None)
            else []
        )
        token_row = None
        expired_match = None
        for row in candidate_rows:
            if verify_verification_otp_hash(cleaned_otp, row.token_hash, str(row.user_id)):
                if row.expires_at > now:
                    token_row = row
                    break
                if expired_match is None:
                    expired_match = row

        if token_row is None:
            token_row = expired_match

        if token_row is None or token_row.used_at is not None or token_row.expires_at <= now:
            AuditService.record(
                db,
                action="auth.email_verification_failed",
                outcome="failure",
                target_type="verification_token",
                ip_address=ip_address,
                metadata={"reason": "invalid_expired_or_reused"},
            )
            db.commit()
            raise AppError(
                code="INVALID_VERIFICATION_TOKEN",
                message="This OTP is invalid or has expired. Please request a new OTP.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        user = UserRepository.get_by_id(db, token_row.user_id)
        if user is None:
            raise AppError(
                code="INVALID_VERIFICATION_TOKEN",
                message="This OTP is no longer valid.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        token_row.used_at = now
        user.email_verified = True
        if user.email_verified_at is None:
            user.email_verified_at = now
        UserRepository.invalidate_unused_verification_tokens(db, user.id)

        AuditService.record(
            db,
            action="auth.email_verified",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
        )
        db.commit()
        db.expire_all()
        user = UserRepository.get_by_id(db, user.id)
        return _build_user_profile(user)

    @staticmethod
    def resend_verification(
        db: Session,
        *,
        email: str,
        ip_address: Optional[str] = None,
    ) -> str:
        settings = get_settings()
        normalized_email = normalize_email(email)
        user = UserRepository.get_by_email(db, normalized_email)

        # Generic response prevents email enumeration
        generic_msg = "If an unverified active account exists for that email, a new OTP has been sent."

        if user is None or user.email_verified or user.status != "active":
            return generic_msg

        UserRepository.invalidate_unused_verification_tokens(db, user.id)
        raw_otp = generate_numeric_otp(5)
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES
        )
        UserRepository.create_verification_token(
            db,
            user_id=user.id,
            token_hash=hash_verification_otp(raw_otp, str(user.id)),
            expires_at=expires_at,
        )
        AuditService.record(
            db,
            action="auth.verification_resent",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
        )
        try:
            EmailService.send_verification_email(
                to_email=user.email,
                full_name=user.full_name,
                raw_token=raw_otp,
                expires_minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES,
            )
        except AppError:
            db.rollback()
            raise

        db.commit()
        return generic_msg

    @staticmethod
    def login_user(
        db: Session,
        *,
        email: str,
        password: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Tuple[AuthSessionResponse, str, str]:
        settings = get_settings()
        normalized_email = normalize_email(email)
        now = datetime.now(timezone.utc)

        user = UserRepository.get_by_email(db, normalized_email)
        if user is None:
            # Constant-time dummy check
            verify_password(password, _DUMMY_PASSWORD_HASH)
            AuditService.record(
                db,
                action="auth.login_failed",
                outcome="failure",
                target_type="user",
                actor_email=normalized_email,
                ip_address=ip_address,
                metadata={"reason": "invalid_credentials"},
            )
            db.commit()
            raise AppError(
                code="INVALID_CREDENTIALS",
                message="Invalid email or password.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        if user.locked_until is not None and user.locked_until > now:
            AuditService.record(
                db,
                action="auth.login_locked",
                outcome="denied",
                target_type="user",
                target_id=str(user.id),
                actor_id=user.id,
                actor_email=user.email,
                ip_address=ip_address,
            )
            db.commit()
            raise AppError(
                code="ACCOUNT_TEMPORARILY_LOCKED",
                message="Too many failed sign-in attempts. Please wait a few minutes or reset your password.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if not verify_password(password, user.password_hash):
            user.failed_login_attempts += 1
            if user.failed_login_attempts >= settings.MAX_FAILED_LOGIN_ATTEMPTS:
                user.locked_until = now + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
            AuditService.record(
                db,
                action="auth.login_failed",
                outcome="failure",
                target_type="user",
                target_id=str(user.id),
                actor_id=user.id,
                actor_email=user.email,
                ip_address=ip_address,
                metadata={"failed_attempts": user.failed_login_attempts},
            )
            db.commit()
            raise AppError(
                code="INVALID_CREDENTIALS",
                message="Invalid email or password.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        if user.status != "active":
            AuditService.record(
                db,
                action="auth.login_blocked_status",
                outcome="denied",
                target_type="user",
                target_id=str(user.id),
                actor_id=user.id,
                actor_email=user.email,
                ip_address=ip_address,
                metadata={"status": user.status},
            )
            db.commit()
            raise AppError(
                code="ACCOUNT_INACTIVE",
                message=f"This account is {user.status} and cannot sign in. Contact an administrator.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        if not user.email_verified:
            AuditService.record(
                db,
                action="auth.login_unverified",
                outcome="denied",
                target_type="user",
                target_id=str(user.id),
                actor_id=user.id,
                actor_email=user.email,
                ip_address=ip_address,
            )
            db.commit()
            raise AppError(
                code="EMAIL_NOT_VERIFIED",
                message="Please verify your email address using the OTP sent to your email before signing in.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        # Successful login
        user.failed_login_attempts = 0
        user.locked_until = None
        user.last_login_at = now
        if needs_password_rehash(user.password_hash):
            user.password_hash = hash_password(password)

        raw_session_token = generate_opaque_token(32)
        csrf_token = generate_csrf_token()
        expires_at = now + timedelta(minutes=settings.SESSION_TTL_MINUTES)

        UserRepository.create_session(
            db,
            user_id=user.id,
            token_hash=hash_token(raw_session_token),
            expires_at=expires_at,
            ip_address=ip_address,
            user_agent=user_agent,
        )

        AuditService.record(
            db,
            action="auth.login_succeeded",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
        )
        db.commit()

        profile = _build_user_profile(user)
        primary_role = RoleName.ADMIN.value if RoleName.ADMIN.value in profile.roles else RoleName.REGISTERED_USER.value
        session_response = AuthSessionResponse(
            authenticated=True,
            role=primary_role,
            user=profile,
            csrf_token=csrf_token,
            session_expires_at=expires_at,
        )
        return session_response, raw_session_token, csrf_token

    @staticmethod
    def logout_user(
        db: Session,
        *,
        user: User,
        session_obj: UserSession,
        ip_address: Optional[str] = None,
    ) -> None:
        UserRepository.revoke_session(db, session_obj)
        AuditService.record(
            db,
            action="auth.logout",
            outcome="success",
            target_type="session",
            target_id=str(session_obj.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
        )
        db.commit()

    @staticmethod
    def logout_all_sessions(
        db: Session,
        *,
        user: User,
        ip_address: Optional[str] = None,
    ) -> int:
        count = UserRepository.revoke_all_user_sessions(db, user.id)
        AuditService.record(
            db,
            action="auth.logout_all_sessions",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
            metadata={"revoked_sessions": count},
        )
        db.commit()
        return count

    @staticmethod
    def list_sessions(
        db: Session,
        *,
        user: User,
        current_session_id: uuid.UUID,
    ) -> List[SessionItemResponse]:
        sessions = UserRepository.list_active_sessions_for_user(db, user.id)
        return [
            SessionItemResponse(
                id=s.id,
                ip_address=s.ip_address,
                user_agent=s.user_agent,
                created_at=s.created_at,
                last_seen_at=s.last_seen_at,
                expires_at=s.expires_at,
                is_current=(s.id == current_session_id),
            )
            for s in sessions
        ]

    @staticmethod
    def forgot_password(
        db: Session,
        *,
        email: str,
        ip_address: Optional[str] = None,
    ) -> str:
        settings = get_settings()
        normalized_email = normalize_email(email)
        user = UserRepository.get_by_email(db, normalized_email)

        generic_msg = "If an account with that email exists, password reset instructions have been sent."

        if user is None or user.status != "active":
            AuditService.record(
                db,
                action="auth.password_reset_requested",
                outcome="ignored",
                target_type="user",
                actor_email=normalized_email,
                ip_address=ip_address,
            )
            db.commit()
            return generic_msg

        UserRepository.invalidate_unused_reset_tokens(db, user.id)
        raw_token = generate_opaque_token(32)
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=settings.PASSWORD_RESET_TTL_MINUTES
        )
        UserRepository.create_reset_token(
            db,
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
        AuditService.record(
            db,
            action="auth.password_reset_requested",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
        )
        try:
            EmailService.send_password_reset_email(
                to_email=user.email,
                full_name=user.full_name,
                raw_token=raw_token,
                expires_minutes=settings.PASSWORD_RESET_TTL_MINUTES,
            )
        except AppError:
            db.rollback()
            raise

        db.commit()
        return generic_msg

    @staticmethod
    def reset_password(
        db: Session,
        *,
        raw_token: str,
        new_password: str,
        ip_address: Optional[str] = None,
    ) -> None:
        token_digest = hash_token(raw_token.strip())
        token_row = UserRepository.get_reset_token_by_hash(db, token_digest)
        now = datetime.now(timezone.utc)

        if token_row is None or token_row.used_at is not None or token_row.expires_at <= now:
            AuditService.record(
                db,
                action="auth.password_reset_failed",
                outcome="failure",
                target_type="password_reset_token",
                ip_address=ip_address,
                metadata={"reason": "invalid_expired_or_reused"},
            )
            db.commit()
            raise AppError(
                code="INVALID_RESET_TOKEN",
                message="This password reset link is invalid or has expired. Please request a new reset.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        user = UserRepository.get_by_id(db, token_row.user_id)
        if user is None or user.status != "active":
            raise AppError(
                code="INVALID_RESET_TOKEN",
                message="This password reset request cannot be completed.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        password_errors = validate_password_strength(new_password, user.email)
        if password_errors:
            raise AppError(
                code="WEAK_PASSWORD",
                message=" ".join(password_errors),
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=password_errors,
            )

        token_row.used_at = now
        user.password_hash = hash_password(new_password)
        user.failed_login_attempts = 0
        user.locked_until = None
        UserRepository.invalidate_unused_reset_tokens(db, user.id)
        revoked_count = UserRepository.revoke_all_user_sessions(db, user.id)

        AuditService.record(
            db,
            action="auth.password_reset_completed",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
            metadata={"revoked_sessions": revoked_count},
        )
        db.commit()

    @staticmethod
    def change_password(
        db: Session,
        *,
        user: User,
        current_session_id: uuid.UUID,
        current_password: str,
        new_password: str,
        ip_address: Optional[str] = None,
    ) -> int:
        if not verify_password(current_password, user.password_hash):
            AuditService.record(
                db,
                action="auth.password_change_failed",
                outcome="failure",
                target_type="user",
                target_id=str(user.id),
                actor_id=user.id,
                actor_email=user.email,
                ip_address=ip_address,
            )
            db.commit()
            raise AppError(
                code="INVALID_CURRENT_PASSWORD",
                message="Current password is incorrect.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        if current_password == new_password:
            raise AppError(
                code="PASSWORD_UNCHANGED",
                message="New password must be different from your current password.",
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            )

        password_errors = validate_password_strength(new_password, user.email)
        if password_errors:
            raise AppError(
                code="WEAK_PASSWORD",
                message=" ".join(password_errors),
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details=password_errors,
            )

        user.password_hash = hash_password(new_password)
        revoked_other_sessions = UserRepository.revoke_all_user_sessions(
            db, user.id, except_session_id=current_session_id
        )

        AuditService.record(
            db,
            action="auth.password_changed",
            outcome="success",
            target_type="user",
            target_id=str(user.id),
            actor_id=user.id,
            actor_email=user.email,
            ip_address=ip_address,
            metadata={"revoked_other_sessions": revoked_other_sessions},
        )
        db.commit()
        return revoked_other_sessions
