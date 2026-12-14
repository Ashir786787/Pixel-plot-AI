"""Local accounts, roles, session lifecycle, and data isolation."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.application import create_app
from app.core.config import Settings
from app.services.vision import MockVisionProvider
from tests.helpers import (
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    MEMBER_EMAIL,
    MEMBER_PASSWORD,
    create_member,
    login,
    png_bytes,
    setup_admin,
)


def upload(client):
    return client.post(
        "/api/audits/upload",
        files={"file": ("screen.png", png_bytes(), "image/png")},
        data={"viewport": "1440 x 900"},
    )


def test_first_run_setup_creates_the_only_admin(client) -> None:
    status = client.get("/api/auth/status").json()
    assert status["setupRequired"] is False
    assert status["authenticated"] is True
    me = client.get("/api/auth/me").json()
    assert me["email"] == ADMIN_EMAIL
    assert me["role"] == "admin"

    # A second setup attempt must not create another admin.
    again = client.post(
        "/api/auth/setup",
        json={"email": "other@example.com", "password": "another-password"},
    )
    assert again.status_code == 409


def test_unauthenticated_requests_are_rejected(app) -> None:
    with TestClient(app) as anonymous:
        assert anonymous.get("/api/auth/me").status_code == 401
        assert anonymous.get("/api/audits").status_code == 401
        assert anonymous.get("/api/audits/summary").status_code == 401
        # Public capability flags stay visible for the login screen.
        health = anonymous.get("/api/health")
        assert health.status_code == 200
        assert "visionProvider" not in health.json()


def test_login_rejects_a_wrong_password_and_accepts_the_right_one(app, client) -> None:
    create_member(client)
    with TestClient(app) as member:
        wrong = member.post(
            "/api/auth/login",
            json={"email": MEMBER_EMAIL, "password": "not-the-password"},
        )
        assert wrong.status_code == 401
        user = login(member, email=MEMBER_EMAIL, password=MEMBER_PASSWORD)
        assert user["role"] == "member"


def test_members_cannot_see_other_users_audits_or_images(
    app, client, member_client
) -> None:
    admin_report = upload(client).json()
    member_report = upload(member_client).json()
    assert admin_report["id"] != member_report["id"]

    # The member only sees their own analysis.
    member_listing = member_client.get("/api/audits").json()
    assert [item["id"] for item in member_listing] == [member_report["id"]]
    assert member_client.get(f"/api/audits/{admin_report['id']}").status_code == 404
    assert (
        member_client.get(
            f"/api/audits/compare?base={admin_report['id']}&target={member_report['id']}"
        ).status_code
        == 404
    )
    assert member_client.get(admin_report["imageUrl"]).status_code == 404
    assert member_client.get(member_report["imageUrl"]).status_code == 200

    admin_finding = admin_report["findings"][0]
    assert (
        member_client.patch(
            f"/api/findings/{admin_finding['id']}", json={"status": "resolved"}
        ).status_code
        == 404
    )
    assert member_client.get(f"/api/audits/{admin_report['id']}/export").status_code == 404
    assert member_client.post(f"/api/audits/{admin_report['id']}/redesign").status_code == 404
    assert (
        member_client.post(
            f"/api/audits/{admin_report['id']}/findings/{admin_finding['id']}/code"
        ).status_code
        == 404
    )
    assert member_client.delete(f"/api/audits/{admin_report['id']}").status_code == 404
    assert client.get(f"/api/audits/{admin_report['id']}").status_code == 200

    # Admins see the whole workspace.
    admin_listing = client.get("/api/audits").json()
    assert {item["id"] for item in admin_listing} == {
        admin_report["id"],
        member_report["id"],
    }
    assert client.get(member_report["imageUrl"]).status_code == 200

    summary = member_client.get("/api/audits/summary").json()
    assert summary["totalAudits"] == 1


def test_created_audits_record_their_creator(app, client, member_client) -> None:
    admin = client.get("/api/auth/me").json()
    member = member_client.get("/api/auth/me").json()
    admin_report = upload(client).json()
    member_report = upload(member_client).json()
    database = app.state.database

    assert database.get_report(admin_report["id"], owner_id=admin["id"]) is not None
    assert database.get_report(admin_report["id"], owner_id=member["id"]) is None
    assert database.get_report(member_report["id"], owner_id=member["id"]) is not None
    assert database.get_report(member_report["id"], owner_id=admin["id"]) is None


def test_members_cannot_use_admin_user_management(member_client) -> None:
    assert member_client.get("/api/admin/users").status_code == 403
    assert (
        member_client.post(
            "/api/admin/users",
            json={"email": "new@example.com", "password": "new-password"},
        ).status_code
        == 403
    )


def test_health_hides_provider_details_from_members(client, member_client) -> None:
    admin_health = client.get("/api/health").json()
    assert admin_health["visionProvider"] == "mock"
    assert admin_health["visionModel"] == "deterministic-mock-v1"

    member_health = member_client.get("/api/health").json()
    assert "visionProvider" not in member_health
    assert "visionModel" not in member_health
    assert member_health["pdfReady"] is True


def test_member_can_change_their_password_and_old_session_is_revoked(
    app, client, member_client
) -> None:
    response = member_client.post(
        "/api/auth/password",
        json={
            "currentPassword": MEMBER_PASSWORD,
            "newPassword": "a-brand-new-password",
        },
    )
    assert response.status_code == 200, response.text
    assert member_client.get("/api/auth/me").status_code == 200

    member_client.post("/api/auth/logout")
    assert member_client.get("/api/auth/me").status_code == 401

    with TestClient(app) as old_password:
        assert (
            old_password.post(
                "/api/auth/login",
                json={"email": MEMBER_EMAIL, "password": MEMBER_PASSWORD},
            ).status_code
            == 401
        )
    with TestClient(app) as new_password:
        login(new_password, email=MEMBER_EMAIL, password="a-brand-new-password")


def test_member_can_delete_their_own_account(app, client, member_client) -> None:
    create_member(client, email="extra@example.com", password="extra-password")
    report = upload(member_client).json()

    wrong = member_client.request(
        "DELETE",
        "/api/auth/account",
        json={"password": "wrong-password"},
    )
    assert wrong.status_code == 400

    deleted = member_client.request(
        "DELETE",
        "/api/auth/account",
        json={"password": MEMBER_PASSWORD},
    )
    assert deleted.status_code == 204
    assert member_client.get("/api/auth/me").status_code == 401

    # Their analyses are transferred to an admin rather than silently destroyed.
    assert client.get(f"/api/audits/{report['id']}").status_code == 200


def test_admin_can_create_and_delete_members(client) -> None:
    user = create_member(client, email="designer@example.com")
    assert user["displayName"] == "Test Member"

    listing = client.get("/api/admin/users").json()
    assert {item["email"] for item in listing} == {ADMIN_EMAIL, "designer@example.com"}

    duplicate = client.post(
        "/api/admin/users",
        json={"email": "designer@example.com", "password": "another-password"},
    )
    assert duplicate.status_code == 409

    deleted = client.delete(f"/api/admin/users/{user['id']}")
    assert deleted.status_code == 204
    assert client.delete(f"/api/admin/users/{user['id']}").status_code == 404


def test_admin_cannot_delete_the_only_admin_account(client) -> None:
    me = client.get("/api/auth/me").json()
    assert client.delete(f"/api/admin/users/{me['id']}").status_code == 400
    assert (
        client.request(
            "DELETE",
            "/api/auth/account",
            json={"password": ADMIN_PASSWORD},
        ).status_code
        == 409
    )


def test_password_reset_revokes_the_members_sessions(app, client, member_client) -> None:
    member = next(
        user
        for user in client.get("/api/admin/users").json()
        if user["email"] == MEMBER_EMAIL
    )
    response = client.patch(
        f"/api/admin/users/{member['id']}",
        json={"password": "reset-by-admin-password"},
    )
    assert response.status_code == 200, response.text

    assert member_client.get("/api/auth/me").status_code == 401
    with TestClient(app) as member_login:
        login(member_login, email=MEMBER_EMAIL, password="reset-by-admin-password")


def test_signup_creates_a_member_account(app, client) -> None:
    status = client.get("/api/auth/status").json()
    assert status["signupEnabled"] is True

    with TestClient(app) as signup:
        response = signup.post(
            "/api/auth/signup",
            json={
                "email": "self@example.com",
                "password": "self-service-password",
                "displayName": "Self Service",
            },
        )
        assert response.status_code == 201, response.text
        assert response.json()["user"]["role"] == "member"
        assert signup.get("/api/auth/me").json()["email"] == "self@example.com"

    with TestClient(app) as duplicate:
        assert (
            duplicate.post(
                "/api/auth/signup",
                json={
                    "email": "self@example.com",
                    "password": "another-password",
                },
            ).status_code
            == 409
        )


def test_signup_is_disabled_before_setup_and_by_configuration(tmp_path) -> None:
    app = create_app(
        settings_override=Settings(vision_provider="mock", allow_signup=False),
        database_path=tmp_path / "signup.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
    )
    with TestClient(app) as first_run:
        status = first_run.get("/api/auth/status").json()
        assert status["setupRequired"] is True
        assert status["signupEnabled"] is False
        assert (
            first_run.post(
                "/api/auth/signup",
                json={"email": "early@example.com", "password": "early-password"},
            ).status_code
            == 409
        )

        setup_admin(first_run, email="admin@example.com", password="admin-password")
        after_setup = first_run.get("/api/auth/status").json()
        assert after_setup["setupRequired"] is False
        assert after_setup["signupEnabled"] is False
        assert (
            first_run.post(
                "/api/auth/signup",
                json={"email": "closed@example.com", "password": "closed-password"},
            ).status_code
            == 403
        )


def test_setup_claims_pre_authentication_audits(tmp_path) -> None:
    """Older databases have audits with no owner; setup assigns them to the admin."""
    from app.db.repository import Database
    from app.services.vision import MockVisionProvider

    database_path = tmp_path / "legacy.db"
    Database(database_path).initialise()
    with Database(database_path).connect() as connection:
        connection.execute(
            """
            INSERT INTO audits (
                id, name, created_at, input_type, status, score,
                finding_count, critical_count, summary, source_label,
                viewport, image_url, image_path, provider, prompt_version
            ) VALUES (
                'aud-legacy', 'Legacy', '2026-01-01T00:00:00Z', 'screenshot',
                'completed', 80, 0, 0, '', 'legacy.png', '800 x 600',
                '/api/uploads/legacy.png', 'legacy.png', 'mock', 'audit-prompt-v1'
            )
            """
        )

    app = create_app(
        settings_override=Settings(vision_provider="mock"),
        database_path=database_path,
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
    )
    with TestClient(app) as first_run:
        assert first_run.get("/api/auth/status").json()["setupRequired"] is True
        setup_admin(first_run, email="owner@example.com", password="owner-password")

        # The legacy audit is now owned by the first admin and remains readable.
        assert first_run.get("/api/audits/aud-legacy").status_code == 200
        with Database(database_path).connect() as connection:
            row = connection.execute(
                "SELECT owner_id FROM audits WHERE id = 'aud-legacy'"
            ).fetchone()
        assert row["owner_id"] is not None

        # A second setup is refused.
        assert first_run.post(
            "/api/auth/setup",
            json={"email": "second@example.com", "password": "second-password"},
        ).status_code == 409
