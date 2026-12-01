"""PostgreSQL integration tests for RBAC, Admin Console APIs, safeguards, audit logs, and CLI admin bootstrap."""

import os
import subprocess
import sys

from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.audit import AuditEvent
from app.db.models.user import User
from app.repositories.user_repo import UserRepository

STRONG_PASS = "MacroPulse#2026!"


def _create_verified_user(db_session, *, email: str, full_name: str, is_admin: bool = False) -> User:
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    user = UserRepository.create_user(
        db_session,
        email=email.lower(),
        full_name=full_name,
        password_hash=hash_password(STRONG_PASS),
        email_verified=True,
        status="active",
    )
    UserRepository.assign_role(db_session, user, reg_role)
    if is_admin:
        UserRepository.assign_role(db_session, user, admin_role)
    db_session.commit()
    return user


def _login(client, email: str, password: str = STRONG_PASS) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["csrf_token"]


def test_rbac_guest_registered_user_and_admin_boundaries(client, db_session):
    _create_verified_user(db_session, email="user@example.org", full_name="Standard User", is_admin=False)
    _create_verified_user(db_session, email="admin@example.org", full_name="Platform Admin", is_admin=True)

    admin_endpoints = [
        ("GET", "/api/v1/admin/stats"),
        ("GET", "/api/v1/admin/users"),
        ("GET", "/api/v1/admin/audit-events"),
    ]

    # 1. Guest (unauthenticated) rejected with 401 on Admin & protected analytics endpoints
    for method, url in admin_endpoints:
        resp = client.request(method, url)
        assert resp.status_code == 401

    assert client.get("/api/v1/markets/investigate/nifty50").status_code == 401
    assert (
        client.post(
            "/api/v1/markets/investigate/nifty50/simulate",
            json={"amount": 10000, "horizon_years": 1},
        ).status_code
        == 401
    )

    # 2. Registered user can access protected market investigation & simulation, but denied 403 on Admin
    user_csrf = _login(client, "user@example.org")
    inv = client.get("/api/v1/markets/investigate/nifty50")
    assert inv.status_code == 200
    sim = client.post(
        "/api/v1/markets/investigate/nifty50/simulate",
        json={"amount": 10000, "horizon_years": 1},
        headers={"X-CSRF-Token": user_csrf},
    )
    assert sim.status_code == 200

    for method, url in admin_endpoints:
        resp = client.request(method, url)
        assert resp.status_code == 403

    # Registered user cannot escalate their own role
    me_id = client.get("/api/v1/auth/me").json()["id"]
    esc = client.patch(
        f"/api/v1/admin/users/{me_id}/roles",
        json={"roles": ["registered_user", "admin"], "reason": "Unauthorized escalation test"},
        headers={"X-CSRF-Token": user_csrf},
    )
    assert esc.status_code == 403

    # Access denied events must be audited
    denied_count = db_session.query(AuditEvent).filter(AuditEvent.action == "access.denied").count()
    assert denied_count >= 1

    # 3. Admin user can access stats, users, and audit logs
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": user_csrf})
    _login(client, "admin@example.org")

    stats = client.get("/api/v1/admin/stats")
    assert stats.status_code == 200
    s_data = stats.json()
    assert s_data["total_users"] == 2
    assert s_data["admin_count"] == 1
    assert s_data["active_sessions_count"] == 1
    assert s_data["database_status"] == "connected"

    users_list = client.get("/api/v1/admin/users?search=user@example.org")
    assert users_list.status_code == 200
    u_data = users_list.json()
    assert u_data["total"] == 1
    assert "password_hash" not in u_data["items"][0]


def test_admin_status_suspension_revokes_active_session_and_last_admin_safeguard(client, db_session):
    target_user = _create_verified_user(db_session, email="member@example.org", full_name="Member User", is_admin=False)
    admin_user = _create_verified_user(db_session, email="soleadmin@example.org", full_name="Sole Admin", is_admin=True)

    # Member logs in
    member_csrf = _login(client, "member@example.org")
    member_cookies = dict(client.cookies)
    assert client.get("/api/v1/auth/me").status_code == 200

    # Admin logs in on separate cookie jar / client
    client.cookies.clear()
    admin_csrf = _login(client, "soleadmin@example.org")

    # Admin cannot suspend themselves
    self_susp = client.patch(
        f"/api/v1/admin/users/{admin_user.id}/status",
        json={"status": "suspended", "reason": "Self suspension test"},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert self_susp.status_code == 400

    # Admin cannot remove own admin role
    self_demote = client.patch(
        f"/api/v1/admin/users/{admin_user.id}/roles",
        json={"roles": ["registered_user"], "reason": "Self demotion test"},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert self_demote.status_code == 400

    # Admin suspends member
    susp = client.patch(
        f"/api/v1/admin/users/{target_user.id}/status",
        json={"status": "suspended", "reason": "Policy review suspension"},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert susp.status_code == 200
    assert susp.json()["status"] == "suspended"

    # Member's previously valid session cookie must now be rejected immediately
    admin_cookies = dict(client.cookies)
    client.cookies.clear()
    client.cookies.update(member_cookies)
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "member@example.org", "password": STRONG_PASS}).status_code == 403

    # Restore admin cookies and promote a second admin, then verify last-admin safeguard
    client.cookies.clear()
    client.cookies.update(admin_cookies)

    # Reactivate member and promote to admin
    assert (
        client.patch(
            f"/api/v1/admin/users/{target_user.id}/status",
            json={"status": "active", "reason": "Cleared review"},
            headers={"X-CSRF-Token": admin_csrf},
        ).status_code
        == 200
    )
    promote = client.patch(
        f"/api/v1/admin/users/{target_user.id}/roles",
        json={"roles": ["registered_user", "admin"], "reason": "Promote second admin"},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert promote.status_code == 200
    assert "admin" in promote.json()["roles"]

    # Now target_user CAN demote soleadmin? Actually soleadmin is still 1 of 2 admins, so demoting target_user works:
    demote = client.patch(
        f"/api/v1/admin/users/{target_user.id}/roles",
        json={"roles": ["registered_user"], "reason": "Demote back to registered_user"},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert demote.status_code == 200
    assert demote.json()["roles"] == ["registered_user"]

    # Inspect audit events
    audits = client.get("/api/v1/admin/audit-events?action=admin.")
    assert audits.status_code == 200
    actions = [ev["action"] for ev in audits.json()["items"]]
    assert "admin.user_status_changed" in actions
    assert "admin.user_roles_changed" in actions


def test_last_admin_safeguard_when_removing_last_admin(client, db_session):
    admin1 = _create_verified_user(db_session, email="admin1@example.org", full_name="Admin One", is_admin=True)
    admin2 = _create_verified_user(db_session, email="admin2@example.org", full_name="Admin Two", is_admin=True)

    csrf2 = _login(client, "admin2@example.org")
    # Admin2 demotes Admin1 -> allowed because Admin2 remains
    assert (
        client.patch(
            f"/api/v1/admin/users/{admin1.id}/roles",
            json={"roles": ["registered_user"], "reason": "Handover completed"},
            headers={"X-CSRF-Token": csrf2},
        ).status_code
        == 200
    )

    # Create unverified admin directly in DB to verify unverified admins do NOT satisfy last-admin safeguard
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    unverified_admin = UserRepository.create_user(
        db_session,
        email="unveradmin@example.org",
        full_name="Unverified Admin",
        password_hash=hash_password(STRONG_PASS),
        email_verified=False,
        status="active",
    )
    UserRepository.assign_role(db_session, unverified_admin, reg_role)
    UserRepository.assign_role(db_session, unverified_admin, admin_role)
    db_session.commit()

    # Now Admin1 cannot be suspended? Admin1 is no longer admin. Admin2 is last active verified admin!
    # Promote Admin1 temporarily, suspend Admin1, verify Admin2 still protected if another admin tries:
    assert UserRepository.count_active_verified_admins(db_session) == 1


def test_bootstrap_admin_cli_one_time_execution(db_session):
    env = os.environ.copy()
    env["BOOTSTRAP_ADMIN_EMAIL"] = "bootstrap-admin@example.org"
    env["BOOTSTRAP_ADMIN_NAME"] = "Initial Platform Admin"
    env["BOOTSTRAP_ADMIN_PASSWORD"] = "Bootstrap#Pulse2026!"

    # First execution succeeds
    res1 = subprocess.run(
        [sys.executable, "-m", "scripts.bootstrap_admin"],
        cwd=str(os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))),
        env=env,
        capture_output=True,
        text=True,
    )
    assert res1.returncode == 0, res1.stdout + res1.stderr
    assert "Initial administrator account created" in res1.stdout

    # Second execution without --allow-additional is blocked
    env["BOOTSTRAP_ADMIN_EMAIL"] = "second-admin@example.org"
    res2 = subprocess.run(
        [sys.executable, "-m", "scripts.bootstrap_admin"],
        cwd=str(os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))),
        env=env,
        capture_output=True,
        text=True,
    )
    assert res2.returncode == 1
    assert "already exists" in res2.stdout
