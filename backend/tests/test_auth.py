"""PostgreSQL integration tests for registration, email verification, login, logout, sessions, recovery, and rate limits."""

from datetime import datetime, timedelta, timezone

from app.core.config import get_settings
from app.core.rate_limit import auth_rate_limiter
from app.core.security import hash_token, verify_password
from app.db.models.audit import AuditEvent
from app.db.models.user import EmailVerificationToken, PasswordResetToken, User, UserSession


STRONG_PASS = "MacroPulse#2026!"
ALT_STRONG_PASS = "FiscalPolicy$2027!"


def _register_and_verify(client, outbox, email="analyst@example.org", name="Asha Menon", password=STRONG_PASS):
    reg = client.post(
        "/api/v1/auth/register",
        json={"full_name": name, "email": email, "password": password},
    )
    assert reg.status_code == 201, reg.text
    body = reg.json()
    assert body["email"] == email.lower()
    assert body["email_verified"] is False
    assert "token" not in body  # Never expose verification token in HTTP response

    matching = [m for m in outbox if m["to"] == email.lower() and m["kind"] == "email_verification"]
    assert len(matching) >= 1
    token = matching[-1]["token"]

    ver = client.post("/api/v1/auth/verify-email", json={"token": token})
    assert ver.status_code == 200, ver.text
    assert ver.json()["email_verified"] is True
    assert ver.json()["roles"] == ["registered_user"]
    return ver.json(), token


def test_registration_password_validation_and_argon2_hashing(client, db_session, outbox):
    # Weak password rejected
    weak = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test User", "email": "weak@example.org", "password": "short"},
    )
    assert weak.status_code == 422

    # Password containing email local part rejected
    contains_email = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test User", "email": "researcher@example.org", "password": "MyResearcher#2026!"},
    )
    assert contains_email.status_code == 422

    # Valid registration
    reg = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Dr. Kavita Iyer", "email": "Kavita@Example.ORG", "password": STRONG_PASS},
    )
    assert reg.status_code == 201
    user = db_session.query(User).filter(User.email == "kavita@example.org").one()
    assert user.password_hash != STRONG_PASS
    assert user.password_hash.startswith("$argon2")
    assert verify_password(STRONG_PASS, user.password_hash)
    assert user.email_verified is False

    # Duplicate email returns 409
    dup = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Duplicate", "email": "kavita@example.org", "password": STRONG_PASS},
    )
    assert dup.status_code == 409


def test_email_verification_one_time_and_expiry(client, db_session, outbox):
    profile, token = _register_and_verify(client, outbox, email="verifytest@example.org")
    assert profile["email_verified"] is True

    # Reusing same verification token must fail
    reused = client.post("/api/v1/auth/verify-email", json={"token": token})
    assert reused.status_code == 400

    # Invalid token must fail
    invalid = client.post("/api/v1/auth/verify-email", json={"token": "not-a-real-token-123456"})
    assert invalid.status_code == 400

    # Expired token test
    reg2 = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Expired User", "email": "expired@example.org", "password": STRONG_PASS},
    )
    assert reg2.status_code == 201
    exp_token = outbox[-1]["token"]
    tok_row = db_session.query(EmailVerificationToken).filter(
        EmailVerificationToken.token_hash == hash_token(exp_token)
    ).one()
    tok_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
    db_session.commit()

    exp_resp = client.post("/api/v1/auth/verify-email", json={"token": exp_token})
    assert exp_resp.status_code == 400

    # Resend verification sends a fresh working token and returns generic response even for unknown email
    resend_unknown = client.post("/api/v1/auth/resend-verification", json={"email": "nobody@example.org"})
    assert resend_unknown.status_code == 200
    resend_known = client.post("/api/v1/auth/resend-verification", json={"email": "expired@example.org"})
    assert resend_known.status_code == 200
    assert resend_known.json()["message"] == resend_unknown.json()["message"]

    fresh_token = outbox[-1]["token"]
    ver2 = client.post("/api/v1/auth/verify-email", json={"token": fresh_token})
    assert ver2.status_code == 200


def test_login_logout_csrf_and_session_lifecycle(client, db_session, outbox):
    # Unverified user cannot log in
    client.post(
        "/api/v1/auth/register",
        json={"full_name": "Unverified", "email": "unverified@example.org", "password": STRONG_PASS},
    )
    unver_login = client.post(
        "/api/v1/auth/login",
        json={"email": "unverified@example.org", "password": STRONG_PASS},
    )
    assert unver_login.status_code == 403

    # Verify email
    token = outbox[-1]["token"]
    assert client.post("/api/v1/auth/verify-email", json={"token": token}).status_code == 200

    # Wrong password returns 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "unverified@example.org", "password": "WrongPassword#123"},
    )
    assert bad_login.status_code == 401

    # Valid login sets cookies & creates DB session
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "unverified@example.org", "password": STRONG_PASS},
    )
    assert login_resp.status_code == 200
    data = login_resp.json()
    assert data["authenticated"] is True
    assert data["role"] == "registered_user"
    csrf_token = data["csrf_token"]
    assert csrf_token

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "unverified@example.org"

    # Logout without CSRF header must fail with 403
    no_csrf_logout = client.post("/api/v1/auth/logout")
    assert no_csrf_logout.status_code == 403

    # Logout with CSRF succeeds and revokes session
    ok_logout = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf_token})
    assert ok_logout.status_code == 200

    me_after = client.get("/api/v1/auth/me")
    assert me_after.status_code == 401

    guest_session = client.get("/api/v1/auth/session")
    assert guest_session.status_code == 200
    assert guest_session.json()["authenticated"] is False
    assert guest_session.json()["role"] == "guest"


def test_forgot_and_reset_password_revokes_active_sessions(client, db_session, outbox):
    _register_and_verify(client, outbox, email="recovery@example.org")
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "recovery@example.org", "password": STRONG_PASS},
    )
    assert login_resp.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 200

    # Generic response for non-existent vs existing email (prevents enumeration)
    fp_missing = client.post("/api/v1/auth/forgot-password", json={"email": "doesnotexist@example.org"})
    fp_real = client.post("/api/v1/auth/forgot-password", json={"email": "recovery@example.org"})
    assert fp_missing.status_code == 200
    assert fp_real.status_code == 200
    assert fp_missing.json()["message"] == fp_real.json()["message"]

    reset_msgs = [m for m in outbox if m["kind"] == "password_reset" and m["to"] == "recovery@example.org"]
    assert len(reset_msgs) == 1
    reset_token = reset_msgs[0]["token"]

    # Reset password succeeds and invalidates active session
    rp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": ALT_STRONG_PASS},
    )
    assert rp.status_code == 200

    # Old session must no longer be accepted
    assert client.get("/api/v1/auth/me").status_code == 401
    active_sessions = db_session.query(UserSession).filter(UserSession.revoked_at.is_(None)).count()
    assert active_sessions == 0

    # Reusing reset token must fail
    rp_reuse = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token, "new_password": STRONG_PASS},
    )
    assert rp_reuse.status_code == 400

    # Old password fails, new password works
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "recovery@example.org", "password": STRONG_PASS},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "recovery@example.org", "password": ALT_STRONG_PASS},
        ).status_code
        == 200
    )


def test_account_lockout_and_rate_limiting(client, db_session, outbox):
    _register_and_verify(client, outbox, email="lockout@example.org")
    settings = get_settings()

    for _ in range(settings.MAX_FAILED_LOGIN_ATTEMPTS):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "lockout@example.org", "password": "WrongPassword#123"},
        )
        assert resp.status_code == 401

    # Next attempt is temporarily locked even with right password
    locked = client.post(
        "/api/v1/auth/login",
        json={"email": "lockout@example.org", "password": STRONG_PASS},
    )
    assert locked.status_code == 429

    # Audit trail captured failed and locked events without storing passwords
    events = db_session.query(AuditEvent).filter(AuditEvent.actor_email == "lockout@example.org").all()
    actions = {e.action for e in events}
    assert "auth.login_failed" in actions
    assert "auth.login_locked" in actions
    for ev in events:
        meta_str = str(ev.metadata_json or "")
        assert "WrongPassword" not in meta_str
        assert STRONG_PASS not in meta_str

    # Rate limiter test on forgot-password
    auth_rate_limiter.reset()
    for _ in range(5):
        r = client.post("/api/v1/auth/forgot-password", json={"email": "ratelimit@example.org"})
        assert r.status_code == 200
    throttled = client.post("/api/v1/auth/forgot-password", json={"email": "ratelimit@example.org"})
    assert throttled.status_code == 429
    assert "Retry-After" in throttled.headers
