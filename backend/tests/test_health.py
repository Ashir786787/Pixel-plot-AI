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


def test_health_probe_alias(client) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["service"] == "PixelPilot AI"


def test_cors_allows_local_dev_origin_on_any_port(client) -> None:
    # Vite falls back to another port when the default is busy, so local origins on
    # any port must be allowed during development.
    response = client.get("/api/health", headers={"Origin": "http://localhost:5174"})
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5174"


def test_cors_rejects_remote_origin(client) -> None:
    response = client.get("/api/health", headers={"Origin": "https://example.com"})
    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_cors_preflight_for_patch(client) -> None:
    response = client.options(
        "/api/findings/fnd-test",
        headers={
            "Origin": "http://127.0.0.1:5199",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:5199"
    assert "PATCH" in response.headers["access-control-allow-methods"]



def test_safe_filename_removes_paths() -> None:
    assert safe_filename("../../etc/passwd") == "passwd"
    assert safe_filename("C:\\temp\\screen shot.png") == "screen shot.png"
    assert safe_filename(None) == "screenshot"
    assert safe_filename("") == "screenshot"
