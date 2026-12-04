"""Pydantic request and response schemas for authentication and account management."""

from datetime import datetime
from typing import List, Optional
import uuid

from pydantic import BaseModel, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=10, max_length=128)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned


class RegisterResponse(BaseModel):
    message: str
    email: str
    email_verified: bool = False
    email_sent: bool = True


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., min_length=5, max_length=5, pattern=r"^\d{5}$")
    email: Optional[EmailStr] = None

    @field_validator("token", mode="before")
    @classmethod
    def strip_otp_whitespace(cls, v: object) -> object:
        if isinstance(v, str):
            return v.strip()
        return v


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)
    new_password: str = Field(..., min_length=10, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=10, max_length=128)


class UserProfileResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    status: str
    email_verified: bool
    email_verified_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    created_at: datetime
    roles: List[str]
    permissions: List[str]


class AuthSessionResponse(BaseModel):
    authenticated: bool
    role: str
    user: Optional[UserProfileResponse] = None
    csrf_token: Optional[str] = None
    session_expires_at: Optional[datetime] = None


class MessageResponse(BaseModel):
    message: str


class SessionItemResponse(BaseModel):
    id: uuid.UUID
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime
    last_seen_at: datetime
    expires_at: datetime
    is_current: bool = False
