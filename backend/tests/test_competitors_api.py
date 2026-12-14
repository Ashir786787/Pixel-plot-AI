"""Competitor capture authorization, error mapping, and owner scoping."""

from __future__ import annotations

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.core.config import Settings
from app.core.config import settings as default_settings
from app.services.url_capture import (
    CapturedPage,
    UrlCaptureError,
    UrlCaptureTimeoutError,
    UrlCaptureUnavailableError,
)
from app.services.url_guard import UrlValidationError
from app.services.vision import MockVisionProvider
from tests.helpers import (
    MEMBER_EMAIL,
    MEMBER_PASSWORD,
    authenticate,
    create_member,
    login,
    png_bytes,
)


class FakeCapturer:
    def __init__(
        self,
        *,
        data: bytes | None = None,
        final_url: str = "https://competitor.example/pricing",
        title: str = "Competitor Pricing",
        width: int = 1440,
        height: int = 900,
        error: Exception | None = None,
    ) -> None:
        self.data = data if data is not None else png_bytes()
        self.final_url = final_url
        self.title = title
        self.width = width
        self.height = height
        self.error = error
        self.calls: list[tuple[str, str]] = []

    async def capture(self, url: str, viewport: str) -> CapturedPage:
        self.calls.append((url, viewport))
        if self.error is not None:
            raise self.error
        return CapturedPage(
            data=self.data,
            final_url=self.final_url,
            title=self.title,
            width=self.width,
            height=self.height,
        )


def build_app(tmp_path: Path, capturer: FakeCapturer, settings: Settings | None = None):
    return create_app(
        settings_override=settings,
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
        url_capturer=capturer,
    )


def upload_base(client, name: str = "dashboard.png") -> dict:
    response = client.post(
        "/api/audits/upload",
        files={"file": (name, png_bytes(), "image/png")},
        data={"viewport": "1440 x 900"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def capture_payload(base_id: str, **overrides) -> dict:
    payload = {
        "baseAuditId": base_id,
        "url": "https://competitor.example/pricing",
        "viewport": "1440 x 900",
        "authorizationConfirmed": True,
    }
    payload.update(overrides)
    return payload


def test_competitor_capture_compares_and_persists(tmp_path) -> None:
    capturer = FakeCapturer()
    app = build_app(tmp_path, capturer)
    with TestClient(app) as client:
        authenticate(client)
        base = upload_base(client)

        response = client.post(
            "/api/competitors/capture", json=capture_payload(base["id"])
        )
        assert response.status_code == 201, response.text
        comparison = response.json()

        assert comparison["base"]["id"] == base["id"]
        assert comparison["base"]["name"] == base["name"]
        assert comparison["target"]["name"].startswith("Competitor")
        assert comparison["target"]["id"] != base["id"]
        assert isinstance(comparison["scoreDelta"], int)
        assert isinstance(comparison["categoryDeltas"], list)
        assert comparison["comparable"] is True
        assert any("heuristic estimates" in note for note in comparison["notes"])
        # A screenshot baseline may be compared with a URL capture; that is a
        # note for the reader, not a blocking incompatibility.
        assert any("input types" in note for note in comparison["notes"])
        assert capturer.calls == [
            ("https://competitor.example/pricing", "1440 x 900")
        ]

        listing = client.get("/api/audits").json()
        assert len(listing) == 2
        competitor = next(item for item in listing if item["id"] == comparison["target"]["id"])
        assert competitor["inputType"] == "url"
        assert competitor["name"].startswith("Competitor")

        detail = client.get(f"/api/audits/{comparison['target']['id']}").json()
        assert detail["sourceLabel"] == "https://competitor.example/pricing"
        # The response omits null fields, so an absent accessibility summary is
        # the expected result for a screenshot-only capture.
        assert "accessibility" not in detail


def test_competitor_capture_requires_authorization(tmp_path) -> None:
    capturer = FakeCapturer()
    app = build_app(tmp_path, capturer)
    with TestClient(app) as client:
        authenticate(client)
        base = upload_base(client)

        response = client.post(
            "/api/competitors/capture",
            json=capture_payload(base["id"], authorizationConfirmed=False),
        )
        assert response.status_code == 400
        assert "public" in response.json()["detail"].lower()
        assert capturer.calls == []
        assert len(client.get("/api/audits").json()) == 1


def test_competitor_capture_requires_an_owned_base(tmp_path) -> None:
    capturer = FakeCapturer()
    app = build_app(tmp_path, capturer)
    with TestClient(app) as admin:
        authenticate(admin)
        admin_base = upload_base(admin)
        create_member(admin)

        with TestClient(app) as member:
            login(member, email=MEMBER_EMAIL, password=MEMBER_PASSWORD)
            missing = member.post(
                "/api/competitors/capture", json=capture_payload("aud-missing")
            )
            assert missing.status_code == 404

            foreign = member.post(
                "/api/competitors/capture", json=capture_payload(admin_base["id"])
            )
            assert foreign.status_code == 404
            assert capturer.calls == []
            # The member's audit list does not leak the admin's analysis.
            assert member.get("/api/audits").json() == []


def test_competitor_capture_requires_authentication(tmp_path) -> None:
    app = build_app(tmp_path, FakeCapturer())
    with TestClient(app) as anonymous:
        response = anonymous.post(
            "/api/competitors/capture",
            json=capture_payload("aud-anything"),
        )
        assert response.status_code == 401


def test_competitor_capture_is_disabled_by_configuration(tmp_path) -> None:
    capturer = FakeCapturer()
    disabled = replace(default_settings, url_capture_enabled=False)
    app = build_app(tmp_path, capturer, disabled)
    with TestClient(app) as client:
        authenticate(client)
        response = client.post(
            "/api/competitors/capture", json=capture_payload("aud-anything")
        )
        assert response.status_code == 503
        assert "disabled" in response.json()["detail"].lower()
        assert capturer.calls == []


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [
        (UrlValidationError("Blocked private address."), 400),
        (UrlCaptureUnavailableError("Browser missing."), 503),
        (UrlCaptureTimeoutError("Too slow."), 504),
        (UrlCaptureError("Page failed."), 502),
    ],
)
def test_competitor_capture_maps_capture_errors(tmp_path, error, expected_status) -> None:
    capturer = FakeCapturer(error=error)
    app = build_app(tmp_path, capturer)
    with TestClient(app) as client:
        authenticate(client)
        base = upload_base(client)

        response = client.post(
            "/api/competitors/capture", json=capture_payload(base["id"])
        )
        assert response.status_code == expected_status
        assert response.json()["detail"] == error.message
        # Only the base audit remains.
        assert len(client.get("/api/audits").json()) == 1


def test_competitor_payload_validation(tmp_path) -> None:
    capturer = FakeCapturer()
    app = build_app(tmp_path, capturer)
    with TestClient(app) as client:
        authenticate(client)
        base = upload_base(client)

        assert (
            client.post(
                "/api/competitors/capture",
                json={"baseAuditId": base["id"], "url": "short"},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/competitors/capture",
                json={"baseAuditId": base["id"], "url": "https://ok.example/"},
            ).status_code
            == 400
        )
        assert capturer.calls == []
