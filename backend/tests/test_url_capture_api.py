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
    parse_viewport,
    suggested_filename,
    suggested_page_name,
)
from app.services.url_guard import UrlValidationError
from app.services.vision import MockVisionProvider
from tests.helpers import authenticate, png_bytes


class FakeCapturer:
    def __init__(
        self,
        *,
        data: bytes | None = None,
        final_url: str = "https://example.com/pricing",
        title: str = "Pricing - Example",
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


def build_client(
    tmp_path: Path,
    capturer: FakeCapturer,
    settings: Settings | None = None,
) -> TestClient:
    app = create_app(
        settings_override=settings,
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
        url_capturer=capturer,
    )
    client = TestClient(app)
    authenticate(client)
    return client


def test_url_capture_creates_a_persisted_url_report(tmp_path) -> None:
    capturer = FakeCapturer()
    with build_client(tmp_path, capturer) as client:
        response = client.post(
            "/api/audits/url",
            json={"url": "https://example.com/pricing", "viewport": "1440 x 900"},
        )
        assert response.status_code == 201, response.text
        report = response.json()

        assert report["inputType"] == "url"
        assert report["name"] == "Pricing - Example"
        assert report["sourceLabel"] == "https://example.com/pricing"
        assert report["viewport"] == "1440 x 900"
        assert report["imageUrl"].startswith("/api/uploads/")
        assert report["findingCount"] == 6
        assert report["promptVersion"] == "audit-prompt-v1"
        assert capturer.calls == [("https://example.com/pricing", "1440 x 900")]

        image = client.get(report["imageUrl"])
        assert image.status_code == 200
        assert image.headers["content-type"].startswith("image/")

        detail = client.get(f"/api/audits/{report['id']}").json()
        assert detail["inputType"] == "url"
        assert detail["sourceLabel"] == "https://example.com/pricing"

        listing = client.get("/api/audits").json()
        assert listing[0]["inputType"] == "url"
        assert client.get("/api/audits/summary").json()["totalAudits"] == 1


def test_url_capture_falls_back_to_the_hostname_for_the_audit_name(tmp_path) -> None:
    capturer = FakeCapturer(title="", final_url="https://docs.example.org/guide")
    with build_client(tmp_path, capturer) as client:
        response = client.post(
            "/api/audits/url",
            json={"url": "https://docs.example.org/guide", "viewport": "390 x 844"},
        )
        assert response.status_code == 201
        assert response.json()["name"] == "docs.example.org"


def test_url_capture_uses_captured_dimensions_when_viewport_is_omitted(tmp_path) -> None:
    capturer = FakeCapturer(width=1280, height=720)
    with build_client(tmp_path, capturer) as client:
        response = client.post(
            "/api/audits/url", json={"url": "https://example.com/app"}
        )
        assert response.status_code == 201
        assert response.json()["viewport"] == "1280 x 720"


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [
        (UrlValidationError("Blocked private address."), 400),
        (UrlCaptureUnavailableError("Browser missing."), 503),
        (UrlCaptureTimeoutError("Too slow."), 504),
        (UrlCaptureError("Page failed."), 502),
    ],
)
def test_capture_errors_map_to_http_statuses(tmp_path, error, expected_status) -> None:
    capturer = FakeCapturer(error=error)
    with build_client(tmp_path, capturer) as client:
        response = client.post(
            "/api/audits/url", json={"url": "https://example.com/"}
        )
        assert response.status_code == expected_status
        assert response.json()["detail"] == error.message
        assert client.get("/api/audits").json() == []
        assert list((tmp_path / "uploads").iterdir()) == []


def test_disabled_url_capture_returns_503_without_calling_the_capturer(tmp_path) -> None:
    capturer = FakeCapturer()
    disabled = replace(default_settings, url_capture_enabled=False)
    with build_client(tmp_path, capturer, disabled) as client:
        response = client.post(
            "/api/audits/url", json={"url": "https://example.com/"}
        )
        assert response.status_code == 503
        assert "disabled" in response.json()["detail"]
        assert capturer.calls == []


def test_url_payload_validation_rejects_short_or_missing_values(tmp_path) -> None:
    capturer = FakeCapturer()
    with build_client(tmp_path, capturer) as client:
        assert client.post("/api/audits/url", json={}).status_code == 422
        assert client.post("/api/audits/url", json={"url": "short"}).status_code == 422
        assert capturer.calls == []


def test_url_capture_provider_failure_leaves_no_files(tmp_path) -> None:
    class FailingProvider:
        provider_name = "Failing provider"
        model = "none"

        async def analyze(self, image, viewport):
            from app.services.vision import VisionProviderError

            raise VisionProviderError("Provider exploded safely.")

    capturer = FakeCapturer()
    app = create_app(
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=FailingProvider(),
        url_capturer=capturer,
    )
    with TestClient(app) as client:
        authenticate(client)
        response = client.post(
            "/api/audits/url", json={"url": "https://example.com/"}
        )
        assert response.status_code == 502
        assert response.json()["detail"] == "Provider exploded safely."
        assert client.get("/api/audits").json() == []
    assert list((tmp_path / "uploads").iterdir()) == []


@pytest.mark.parametrize(
    ("viewport", "expected"),
    [
        ("1440 x 900", (1440, 900)),
        ("390×844", (390, 844)),
        ("834 X 1112", (834, 1112)),
        ("", (1440, 900)),
        ("nonsense", (1440, 900)),
        ("10 x 10", (320, 320)),
        ("9999 x 9999", (3840, 3840)),
    ],
)
def test_viewport_parsing(viewport: str, expected: tuple[int, int]) -> None:
    assert parse_viewport(viewport) == expected


def test_audit_naming_helpers() -> None:
    assert suggested_page_name("  Pricing  -  Example  ", "https://example.com/") == (
        "Pricing - Example"
    )
    assert suggested_page_name("", "https://docs.example.org/guide") == "docs.example.org"
    assert suggested_filename("https://docs.example.org/guide") == "docs.example.org.png"
    assert suggested_filename("http://127.0.0.1:8000/") == "127.0.0.1.png"
