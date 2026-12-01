"""Cryptographic helpers, password policy validation, and token hashing."""

import hashlib
import hmac
import re
import secrets
from typing import List

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import get_settings

_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
    hash_len=32,
    salt_len=16,
)

_COMMON_WEAK_PASSWORDS = {
    "password123!",
    "admin12345!",
    "welcome123!",
    "qwerty1234!",
    "letmein123!",
    "changeme123!",
    "economicpulse123!",
}


def normalize_email(email: str) -> str:
    return email.strip().lower()


def validate_password_strength(password: str, email: str | None = None) -> List[str]:
    """Return a list of password policy violations (empty list means valid)."""
    errors: List[str] = []
    if len(password) < 10:
        errors.append("Password must be at least 10 characters long.")
    if len(password) > 128:
        errors.append("Password must not exceed 128 characters.")
    if not re.search(r"[A-Z]", password):
        errors.append("Password must include at least one uppercase letter.")
    if not re.search(r"[a-z]", password):
        errors.append("Password must include at least one lowercase letter.")
    if not re.search(r"[0-9]", password):
        errors.append("Password must include at least one digit.")
    if not re.search(r"[^A-Za-z0-9\s]", password):
        errors.append("Password must include at least one special character.")
    if password.lower() in _COMMON_WEAK_PASSWORDS:
        errors.append("Password is too common. Choose a stronger password.")
    if email:
        local_part = normalize_email(email).split("@")[0]
        if len(local_part) >= 4 and local_part in password.lower():
            errors.append("Password must not contain your email address.")
    return errors


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_password_rehash(password_hash: str) -> bool:
    try:
        return _password_hasher.check_needs_rehash(password_hash)
    except Exception:
        return False


def generate_opaque_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(24)


def hash_token(raw_token: str) -> str:
    """Compute keyed HMAC-SHA256 hex digest of a session/verification/reset token."""
    secret = get_settings().AUTH_SECRET_KEY.encode("utf-8")
    return hmac.new(secret, raw_token.encode("utf-8"), hashlib.sha256).hexdigest()


def constant_time_equals(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))
