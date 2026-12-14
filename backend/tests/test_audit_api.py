from __future__ import annotations

from dataclasses import replace

from app.core.config import settings as default_settings
from app.application import create_app
from app.services.image_processing import ProcessedImage
from app.services.vision import MockVisionProvider, VisionProviderError
from tests.helpers import authenticate, jpeg_bytes, png_bytes


def upload(client, data: bytes | None = None, *, filename="screen.png", content_type="image/png"):
    return client.post(
        "/api/audits/upload",
        files={"file": (filename, data if data is not None else png_bytes(), content_type)},
        data={"viewport": "1440 x 900"},
    )


def test_upload_creates_persisted_report(client) -> None:
    response = upload(client)
    assert response.status_code == 201, response.text
    report = response.json()

    assert report["id"].startswith("aud-")
    assert report["status"] == "completed"
    assert report["inputType"] == "screenshot"
    assert report["viewport"] == "1440 x 900"
    assert report["sourceLabel"] == "screen.png"
    assert report["name"] == "Screen"
    assert report["provider"].startswith("Mock vision")
    assert report["promptVersion"] == "audit-prompt-v1"
    assert report["imageUrl"].startswith("/api/uploads/")
    assert report["findingCount"] == len(report["findings"]) == 6
    assert report["criticalCount"] == 0
    assert 0 <= report["score"] <= 100
    assert len(report["categoryScores"]) == 6
    assert all(item["label"] for item in report["categoryScores"])

    priorities = [finding["priority"] for finding in report["findings"]]
    assert priorities == sorted(priorities, reverse=True)
    assert all(0 <= priority <= 100 for priority in priorities)
    assert report["summary"]


def test_uploaded_image_is_served_and_report_is_retrievable(client) -> None:
    report = upload(client).json()

    image_response = client.get(report["imageUrl"])
    assert image_response.status_code == 200
    assert image_response.headers["content-type"].startswith("image/")

    detail = client.get(f"/api/audits/{report['id']}")
    assert detail.status_code == 200
    detail_payload = detail.json()
    assert detail_payload["id"] == report["id"]
    assert detail_payload["findings"] == report["findings"]


def test_list_and_dashboard_summary(client) -> None:
    first = upload(client).json()
    second = upload(client, jpeg_bytes(), filename="second.jpg", content_type="image/jpeg").json()

    listing = client.get("/api/audits")
    assert listing.status_code == 200
    ids = {item["id"] for item in listing.json()}
    assert ids == {first["id"], second["id"]}
    assert "categoryScores" not in listing.json()[0]

    summary = client.get("/api/audits/summary")
    assert summary.status_code == 200
    payload = summary.json()
    assert payload["totalAudits"] == 2
    assert payload["openFindings"] == 12
    assert payload["criticalFindings"] == 0
    assert 0 <= payload["averageScore"] <= 100

    limited = client.get("/api/audits?limit=1")
    assert limited.status_code == 200
    assert len(limited.json()) == 1


def test_delete_removes_report_and_image(client) -> None:
    report = upload(client).json()
    image_url = report["imageUrl"]

    deleted = client.delete(f"/api/audits/{report['id']}")
    assert deleted.status_code == 204
    assert deleted.content == b""

    assert client.get(f"/api/audits/{report['id']}").status_code == 404
    assert client.get(image_url).status_code == 404
    assert client.get("/api/audits").json() == []
    assert client.delete(f"/api/audits/{report['id']}").status_code == 404


def test_missing_file_is_rejected(client) -> None:
    response = client.post("/api/audits/upload", data={"viewport": "1440 x 900"})
    assert response.status_code == 422


def test_invalid_content_type_is_rejected(client) -> None:
    response = upload(client, png_bytes(), content_type="text/plain")
    assert response.status_code == 415
    assert "PNG and JPEG" in response.json()["detail"]


def test_non_image_bytes_are_rejected(client) -> None:
    response = upload(client, b"not an image", filename="fake.png")
    assert response.status_code == 415


def test_tiny_image_is_rejected(client) -> None:
    response = upload(client, png_bytes(32, 32))
    assert response.status_code == 400
    assert "too small" in response.json()["detail"]


def test_upload_size_limit(tmp_path) -> None:
    from fastapi.testclient import TestClient

    limited = create_app(
        settings_override=replace(default_settings, max_upload_mb=1),
        database_path=tmp_path / "limited.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
    )
    with TestClient(limited) as client:
        authenticate(client)
        response = upload(client, b"x" * (1024 * 1024 + 1))
    assert response.status_code == 413


def test_invalid_audit_id_returns_404(client) -> None:
    assert client.get("/api/audits/aud-missing").status_code == 404


class FailingProvider:
    provider_name = "Failing provider"
    model = "none"

    async def analyze(self, image: ProcessedImage, viewport: str):
        raise VisionProviderError("Provider exploded safely.")


def test_provider_failure_does_not_persist_an_audit(tmp_path) -> None:
    from fastapi.testclient import TestClient

    app = create_app(
        database_path=tmp_path / "failed.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=FailingProvider(),
    )
    with TestClient(app) as client:
        authenticate(client)
        response = upload(client)
        assert response.status_code == 502
        assert response.json()["detail"] == "Provider exploded safely."
        assert client.get("/api/audits").json() == []

    assert list((tmp_path / "uploads").iterdir()) == []
