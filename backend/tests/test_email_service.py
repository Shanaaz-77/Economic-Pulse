"""Tests for Gmail SMTP email configuration, delivery, failure handling, and user/admin verification."""

import os
import smtplib
import subprocess
import sys
from unittest.mock import MagicMock, patch

from app.core.config import get_settings
from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.user import User
from app.repositories.user_repo import UserRepository
from app.services.email_service import EmailService

STRONG_PASS = "MacroPulse#2026!"


def test_smtp_config_status_redacts_password(monkeypatch):
    monkeypatch.setenv("EMAIL_MODE", "smtp")
    monkeypatch.setenv("EMAIL_FROM", "economicpulse.support@gmail.com")
    monkeypatch.setenv("EMAIL_FROM_NAME", "Economic Pulse Support")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "economicpulse.support@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "test-app-password-secret")
    monkeypatch.setenv("SMTP_USE_TLS", "true")
    monkeypatch.setenv("SMTP_USE_SSL", "false")
    get_settings.cache_clear()

    try:
        info = EmailService.get_configuration_status()
        assert info["email_mode"] == "smtp"
        assert info["email_from"] == "economicpulse.support@gmail.com"
        assert info["smtp_host"] == "smtp.gmail.com"
        assert info["smtp_port"] == 587
        assert info["smtp_username"] == "economicpulse.support@gmail.com"
        assert info["smtp_password_configured"] is True
        assert info["ready"] is True
        assert "test-app-password-secret" not in str(info)
    finally:
        get_settings.cache_clear()


def test_smtp_starttls_sends_verification_and_reset_emails_from_official_sender(monkeypatch):
    monkeypatch.setenv("EMAIL_MODE", "smtp")
    monkeypatch.setenv("EMAIL_FROM", "economicpulse.support@gmail.com")
    monkeypatch.setenv("EMAIL_FROM_NAME", "Economic Pulse Support")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "economicpulse.support@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "abcd efgh ijkl mnop")
    monkeypatch.setenv("SMTP_USE_TLS", "true")
    monkeypatch.setenv("SMTP_USE_SSL", "false")
    get_settings.cache_clear()

    sent_messages = []
    mock_server = MagicMock()
    mock_server.__enter__.return_value = mock_server
    mock_server.send_message.side_effect = lambda msg: sent_messages.append(msg)

    try:
        with patch("app.services.email_service.smtplib.SMTP", return_value=mock_server) as smtp_cls:
            EmailService.send_verification_email(
                to_email="citizen@example.org",
                full_name="Meera Nair",
                raw_token="04217",
                expires_minutes=60,
            )
            EmailService.send_password_reset_email(
                to_email="citizen@example.org",
                full_name="Meera Nair",
                raw_token="ResetToken654321",
                expires_minutes=30,
            )

        smtp_cls.assert_called_with("smtp.gmail.com", 587, timeout=15)
        assert mock_server.starttls.call_count == 2
        mock_server.login.assert_called_with("economicpulse.support@gmail.com", "abcd efgh ijkl mnop")
        assert len(sent_messages) == 2

        ver_msg, reset_msg = sent_messages
        assert "OTP" in ver_msg["Subject"]
        assert "economicpulse.support@gmail.com" in ver_msg["From"]
        assert ver_msg["Reply-To"] == "economicpulse.support@gmail.com"
        assert ver_msg["To"] == "citizen@example.org"
        ver_plain = ver_msg.get_body(preferencelist=("plain",)).get_content()
        ver_html = ver_msg.get_body(preferencelist=("html",)).get_content()
        assert "OTP: 04217" in ver_plain
        assert "Verification Code" not in ver_plain
        assert "Verification Code" not in ver_html
        assert "?auth=verify-email" not in ver_plain
        assert "?auth=verify-email" not in ver_html
        assert "5-DIGIT ONE-TIME PASSWORD (OTP)" in ver_html.upper()
        assert "04217" in ver_html

        assert "economicpulse.support@gmail.com" in reset_msg["From"]
        assert reset_msg["To"] == "citizen@example.org"
        assert "ResetToken654321" in reset_msg.get_body(preferencelist=("plain",)).get_content()
        assert "?auth=reset-password&amp;token=ResetToken654321" in reset_msg.get_body(preferencelist=("html",)).get_content()
    finally:
        get_settings.cache_clear()


def test_registration_rolls_back_and_returns_safe_error_when_smtp_fails(client, db_session, monkeypatch):
    monkeypatch.setenv("EMAIL_MODE", "smtp")
    monkeypatch.setenv("EMAIL_FROM", "economicpulse.support@gmail.com")
    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_USERNAME", "economicpulse.support@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "invalid-secret-app-pw")
    get_settings.cache_clear()

    try:
        with patch("app.services.email_service.smtplib.SMTP") as smtp_cls:
            mock_server = smtp_cls.return_value
            mock_server.login.side_effect = smtplib.SMTPAuthenticationError(535, b"Bad credentials")

            resp = client.post(
                "/api/v1/auth/register",
                json={"full_name": "Retry User", "email": "retry@example.org", "password": STRONG_PASS},
            )
            assert resp.status_code == 502
            body = resp.json()
            assert "SMTP authentication failed" in body["detail"]
            assert "invalid-secret-app-pw" not in resp.text

        # User must not be left orphaned in PostgreSQL so user can retry cleanly
        assert db_session.query(User).filter(User.email == "retry@example.org").first() is None
    finally:
        monkeypatch.setenv("EMAIL_MODE", "local_outbox")
        get_settings.cache_clear()


def test_missing_smtp_password_returns_safe_configuration_error(client, monkeypatch):
    monkeypatch.setenv("EMAIL_MODE", "smtp")
    monkeypatch.setenv("SMTP_PASSWORD", "")
    get_settings.cache_clear()

    try:
        resp = client.post(
            "/api/v1/auth/register",
            json={"full_name": "Config Test", "email": "cfgtest@example.org", "password": STRONG_PASS},
        )
        assert resp.status_code == 503
        assert "not configured" in resp.json()["detail"]
    finally:
        monkeypatch.setenv("EMAIL_MODE", "local_outbox")
        get_settings.cache_clear()


def test_email_verification_and_password_reset_work_for_admin_accounts(client, db_session, outbox):
    # Create an unverified admin account (or bootstrap with --verify-via-email)
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    admin_user = UserRepository.create_user(
        db_session,
        email="admin.verify@example.org",
        full_name="Admin Verify Test",
        password_hash=hash_password(STRONG_PASS),
        email_verified=False,
        status="active",
    )
    UserRepository.assign_role(db_session, admin_user, reg_role)
    UserRepository.assign_role(db_session, admin_user, admin_role)
    db_session.commit()

    # Unverified admin cannot log in yet
    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "admin.verify@example.org", "password": STRONG_PASS},
    )
    assert blocked.status_code == 403

    # Trigger verification email via resend-verification
    resend = client.post("/api/v1/auth/resend-verification", json={"email": "admin.verify@example.org"})
    assert resend.status_code == 200

    ver_emails = [m for m in outbox if m["to"] == "admin.verify@example.org" and m["kind"] == "email_verification"]
    assert len(ver_emails) == 1
    assert ver_emails[0]["from"] == "economicpulse.support@gmail.com"
    token = ver_emails[0]["token"]

    # Verify email and confirm admin roles are preserved and login succeeds
    ver = client.post("/api/v1/auth/verify-email", json={"token": token})
    assert ver.status_code == 200
    assert ver.json()["email_verified"] is True
    assert "admin" in ver.json()["roles"]

    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin.verify@example.org", "password": STRONG_PASS},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["role"] == "admin"

    # Admin password reset also uses configured official sender
    fp = client.post("/api/v1/auth/forgot-password", json={"email": "admin.verify@example.org"})
    assert fp.status_code == 200
    reset_emails = [m for m in outbox if m["to"] == "admin.verify@example.org" and m["kind"] == "password_reset"]
    assert len(reset_emails) == 1
    assert reset_emails[0]["from"] == "economicpulse.support@gmail.com"


def test_bootstrap_admin_verify_via_email_cli(db_session):
    env = os.environ.copy()
    env["BOOTSTRAP_ADMIN_EMAIL"] = "cli-verify-admin@example.org"
    env["BOOTSTRAP_ADMIN_NAME"] = "CLI Verify Admin"
    env["BOOTSTRAP_ADMIN_PASSWORD"] = "Bootstrap#Pulse2026!"
    env["EMAIL_MODE"] = "local_outbox"

    res = subprocess.run(
        [sys.executable, "-m", "scripts.bootstrap_admin", "--verify-via-email"],
        cwd=str(os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))),
        env=env,
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, res.stdout + res.stderr
    assert "Verification email dispatched" in res.stdout

    user = db_session.query(User).filter(User.email == "cli-verify-admin@example.org").one()
    assert user.email_verified is False


def test_get_settings_reloads_when_env_file_mtime_changes(tmp_path, monkeypatch):
    from app.core import config as config_mod

    fake_env = tmp_path / ".env"
    fake_env.write_text(
        "DATABASE_URL=postgresql+psycopg://economic_pulse_app:pass1234@127.0.0.1:5432/economic_pulse_test\n"
        "AUTH_SECRET_KEY=0123456789abcdef0123456789abcdef0123456789\n"
        "EMAIL_MODE=smtp\n"
        "SMTP_PASSWORD=\n",
        encoding="utf-8",
    )
    monkeypatch.setattr(config_mod, "ENV_FILE_PATH", fake_env)
    monkeypatch.delenv("SMTP_PASSWORD", raising=False)
    config_mod.get_settings.cache_clear()

    s1 = config_mod.get_settings()
    assert s1.SMTP_PASSWORD == ""

    # Simulate user updating .env while server is running (bump mtime explicitly)
    fake_env.write_text(
        "DATABASE_URL=postgresql+psycopg://economic_pulse_app:pass1234@127.0.0.1:5432/economic_pulse_test\n"
        "AUTH_SECRET_KEY=0123456789abcdef0123456789abcdef0123456789\n"
        "EMAIL_MODE=smtp\n"
        "SMTP_PASSWORD=freshapppassword\n",
        encoding="utf-8",
    )
    new_mtime = fake_env.stat().st_mtime_ns + 1_000_000_000
    os.utime(fake_env, ns=(new_mtime, new_mtime))

    s2 = config_mod.get_settings()
    assert s2.SMTP_PASSWORD == "freshapppassword"
    config_mod.get_settings.cache_clear()
