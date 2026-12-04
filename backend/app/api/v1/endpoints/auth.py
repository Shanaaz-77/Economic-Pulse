"""Authentication, verification, session management, and password recovery routes."""

from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import (
    AuthenticatedPrincipal,
    RoleName,
    extract_client_ip,
    get_current_principal_optional,
    require_authenticated_user,
)
from app.core.rate_limit import auth_rate_limiter
from app.core.security import generate_csrf_token, normalize_email
from app.db.session import get_db
from app.schemas.auth import (
    AuthSessionResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    RegisterResponse,
    ResendVerificationRequest,
    ResetPasswordRequest,
    SessionItemResponse,
    UserProfileResponse,
    VerifyEmailRequest,
)
from app.services.auth_service import AuthService, _build_user_profile

router = APIRouter()


def _set_auth_cookies(response: Response, raw_session_token: str, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.SESSION_TTL_MINUTES * 60
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=raw_session_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=max_age,
        path="/",
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=max_age,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(key=settings.SESSION_COOKIE_NAME, path="/")
    response.delete_cookie(key=settings.CSRF_COOKIE_NAME, path="/")


@router.post(
    "/register",
    response_model=RegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
def register(
    payload: RegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"register:{ip}")
    return AuthService.register_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        ip_address=ip,
    )


@router.post(
    "/verify-email",
    response_model=UserProfileResponse,
    summary="Verify email address using 5-digit one-time OTP",
)
def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"verify:{ip}")
    if payload.email:
        auth_rate_limiter.check(f"verify_email:{normalize_email(payload.email)}", max_requests=10)
    return AuthService.verify_email(
        db,
        raw_token=payload.token,
        email=payload.email,
        ip_address=ip,
    )


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    summary="Request a new email verification OTP",
)
def resend_verification(
    payload: ResendVerificationRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"resend:{ip}:{normalize_email(payload.email)}", max_requests=5)
    msg = AuthService.resend_verification(db, email=payload.email, ip_address=ip)
    return MessageResponse(message=msg)


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    summary="Authenticate user and start secure server-side session",
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"login:{ip}")
    auth_rate_limiter.check(f"login_email:{normalize_email(payload.email)}", max_requests=10)

    session_resp, raw_session_token, csrf_token = AuthService.login_user(
        db,
        email=payload.email,
        password=payload.password,
        ip_address=ip,
        user_agent=request.headers.get("user-agent"),
    )
    _set_auth_cookies(response, raw_session_token, csrf_token)
    return session_resp


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Sign out and revoke current session",
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_authenticated_user),
):
    AuthService.logout_user(
        db,
        user=principal.user,
        session_obj=principal.session,
        ip_address=extract_client_ip(request),
    )
    _clear_auth_cookies(response)
    return MessageResponse(message="Signed out successfully.")


@router.post(
    "/logout-all",
    response_model=MessageResponse,
    summary="Revoke all active sessions for the current user",
)
def logout_all(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_authenticated_user),
):
    count = AuthService.logout_all_sessions(
        db,
        user=principal.user,
        ip_address=extract_client_ip(request),
    )
    _clear_auth_cookies(response)
    return MessageResponse(message=f"Signed out from {count} active session(s).")


@router.get(
    "/me",
    response_model=UserProfileResponse,
    summary="Get authenticated current user profile and permissions",
)
def get_me(
    principal: AuthenticatedPrincipal = Depends(require_authenticated_user),
):
    return _build_user_profile(principal.user)


@router.get(
    "/session",
    response_model=AuthSessionResponse,
    summary="Inspect current session state (returns guest context when unauthenticated)",
)
def get_session_state(
    request: Request,
    response: Response,
    principal: Optional[AuthenticatedPrincipal] = Depends(get_current_principal_optional),
):
    settings = get_settings()
    if principal is None:
        return AuthSessionResponse(
            authenticated=False,
            role=RoleName.GUEST.value,
            user=None,
            csrf_token=None,
            session_expires_at=None,
        )

    csrf_token = request.cookies.get(settings.CSRF_COOKIE_NAME)
    if not csrf_token:
        csrf_token = generate_csrf_token()
        response.set_cookie(
            key=settings.CSRF_COOKIE_NAME,
            value=csrf_token,
            httponly=False,
            secure=settings.COOKIE_SECURE,
            samesite=settings.COOKIE_SAMESITE,
            max_age=settings.SESSION_TTL_MINUTES * 60,
            path="/",
        )

    profile = _build_user_profile(principal.user)
    primary_role = RoleName.ADMIN.value if RoleName.ADMIN.value in profile.roles else RoleName.REGISTERED_USER.value
    return AuthSessionResponse(
        authenticated=True,
        role=primary_role,
        user=profile,
        csrf_token=csrf_token,
        session_expires_at=principal.session.expires_at,
    )


@router.get(
    "/sessions",
    response_model=List[SessionItemResponse],
    summary="List active sessions for the current authenticated user",
)
def list_my_sessions(
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_authenticated_user),
):
    return AuthService.list_sessions(
        db,
        user=principal.user,
        current_session_id=principal.session.id,
    )


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change current user's password and revoke other sessions",
)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_authenticated_user),
):
    revoked = AuthService.change_password(
        db,
        user=principal.user,
        current_session_id=principal.session.id,
        current_password=payload.current_password,
        new_password=payload.new_password,
        ip_address=extract_client_ip(request),
    )
    return MessageResponse(
        message=f"Password updated successfully. {revoked} other active session(s) were signed out."
    )


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request a password reset email",
)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"forgot:{ip}")
    auth_rate_limiter.check(f"forgot_email:{normalize_email(payload.email)}", max_requests=5)
    msg = AuthService.forgot_password(db, email=payload.email, ip_address=ip)
    return MessageResponse(message=msg)


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password with single-use token and revoke active sessions",
)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"reset:{ip}")
    AuthService.reset_password(
        db,
        raw_token=payload.token,
        new_password=payload.new_password,
        ip_address=ip,
    )
    _clear_auth_cookies(response)
    return MessageResponse(
        message="Password has been reset successfully. Please sign in with your new password."
    )
