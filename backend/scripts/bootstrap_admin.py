"""
Controlled one-time CLI script to bootstrap the initial Administrator account.

Usage (from backend/):
  Interactive (prompts safely without echoing password):
    python -m scripts.bootstrap_admin

  Non-interactive (via CLI args + environment variable for password, never hardcoded):
    $env:BOOTSTRAP_ADMIN_PASSWORD = "..."
    python -m scripts.bootstrap_admin --email admin@example.org --name "Platform Admin"
"""

import argparse
from datetime import datetime, timedelta, timezone
import getpass
import os
import sys
from pathlib import Path

from email_validator import EmailNotValidError, validate_email

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.core.permissions import RoleName  # noqa: E402
from app.core.security import (  # noqa: E402
    generate_numeric_otp,
    hash_password,
    hash_verification_otp,
    normalize_email,
    validate_password_strength,
)
from app.db.session import get_session_factory  # noqa: E402
from app.repositories.user_repo import UserRepository  # noqa: E402
from app.services.audit_service import AuditService  # noqa: E402
from app.services.email_service import EmailService  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Bootstrap the initial Economic Pulse Admin account.")
    parser.add_argument("--email", help="Administrator email address (or set BOOTSTRAP_ADMIN_EMAIL)")
    parser.add_argument("--name", help="Administrator full name (or set BOOTSTRAP_ADMIN_NAME)")
    parser.add_argument(
        "--allow-additional",
        action="store_true",
        help="Allow creating an additional admin if an active verified admin already exists.",
    )
    parser.add_argument(
        "--verify-via-email",
        action="store_true",
        help="Create the admin account unverified and send a verification email via EmailService.",
    )
    args = parser.parse_args()

    session_factory = get_session_factory()
    with session_factory() as db:
        existing_admins = UserRepository.count_active_verified_admins(db)
        if existing_admins > 0 and not args.allow_additional:
            print(
                "Error: An active verified administrator already exists. "
                "One-time bootstrap is disabled. Manage roles via the Admin Console or pass --allow-additional from server CLI."
            )
            return 1

        raw_email = args.email or os.environ.get("BOOTSTRAP_ADMIN_EMAIL")
        if not raw_email:
            raw_email = input("Admin email address: ").strip()

        try:
            validated = validate_email(raw_email, check_deliverability=False)
            email = normalize_email(validated.normalized)
        except EmailNotValidError as exc:
            print(f"Error: Invalid email address: {exc}")
            return 1

        raw_name = args.name or os.environ.get("BOOTSTRAP_ADMIN_NAME")
        if not raw_name:
            raw_name = input("Admin full name: ").strip()
        full_name = " ".join(raw_name.strip().split())
        if len(full_name) < 2:
            print("Error: Full name must be at least 2 characters.")
            return 1

        password = os.environ.get("BOOTSTRAP_ADMIN_PASSWORD")
        if not password:
            password = getpass.getpass("Admin password (min 10 chars, upper/lower/digit/symbol): ")
            confirm = getpass.getpass("Confirm admin password: ")
            if password != confirm:
                print("Error: Passwords do not match.")
                return 1

        policy_errors = validate_password_strength(password, email)
        if policy_errors:
            print("Error: Password does not meet security policy:")
            for err in policy_errors:
                print(f"  - {err}")
            return 1

        if UserRepository.get_by_email(db, email) is not None:
            print(f"Error: A user with email '{email}' already exists.")
            return 1

        reg_role = UserRepository.ensure_role(
            db,
            RoleName.REGISTERED_USER.value,
            "Standard authenticated user with access to analytical tools and own account.",
        )
        admin_role = UserRepository.ensure_role(
            db,
            RoleName.ADMIN.value,
            "Platform administrator with user, role, status, and audit management access.",
        )

        settings = get_settings()
        require_email_verify = bool(args.verify_via_email)

        admin_user = UserRepository.create_user(
            db,
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            email_verified=not require_email_verify,
            status="active",
        )
        UserRepository.assign_role(db, admin_user, reg_role, assigned_by=admin_user.id)
        UserRepository.assign_role(db, admin_user, admin_role, assigned_by=admin_user.id)

        if require_email_verify:
            raw_otp = generate_numeric_otp(5)
            expires_at = datetime.now(timezone.utc) + timedelta(
                minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES
            )
            UserRepository.create_verification_token(
                db,
                user_id=admin_user.id,
                token_hash=hash_verification_otp(raw_otp, str(admin_user.id)),
                expires_at=expires_at,
            )

        AuditService.record(
            db,
            action="admin.bootstrap_created",
            outcome="success",
            target_type="user",
            target_id=str(admin_user.id),
            actor_id=admin_user.id,
            actor_email=admin_user.email,
            metadata={
                "roles": [RoleName.REGISTERED_USER.value, RoleName.ADMIN.value],
                "email_verified": not require_email_verify,
            },
        )

        if require_email_verify:
            EmailService.send_verification_email(
                to_email=admin_user.email,
                full_name=admin_user.full_name,
                raw_token=raw_otp,
                expires_minutes=settings.EMAIL_VERIFICATION_TTL_MINUTES,
            )

        db.commit()
        print(f"Success: Initial administrator account created for {admin_user.email} (id={admin_user.id}).")
        if require_email_verify:
            print(f"Verification email dispatched to {admin_user.email}.")
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
