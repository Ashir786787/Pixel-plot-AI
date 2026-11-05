from __future__ import annotations

from app.services.image_processing import safe_filename


def test_health_ok(client) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "PixelPilot AI"
    assert payload["visionProvider"] == "mock"
    assert payload["visionReady"] is True
    assert payload["urlCaptureEnabled"] is True
    assert payload["urlCaptureReady"] is True


def test_safe_filename_removes_paths() -> None:
    assert safe_filename("../../etc/passwd") == "passwd"
    assert safe_filename("C:\\temp\\screen shot.png") == "screen shot.png"
    assert safe_filename(None) == "screenshot"
    assert safe_filename("") == "screenshot"
