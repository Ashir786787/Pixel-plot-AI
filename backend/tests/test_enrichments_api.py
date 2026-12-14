from __future__ import annotations

import base64
import re
import sqlite3
import zlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.core.config import Settings
from app.db.repository import Database
from app.services.llm import (
    VisionConfigurationError,
    VisionProviderError,
    VisionRateLimitError,
    VisionTimeoutError,
)
from app.services.vision import MockVisionProvider
from tests.helpers import authenticate, png_bytes


def upload(client: TestClient):
    return client.post(
        "/api/audits/upload",
        files={"file": ("screen.png", png_bytes(), "image/png")},
        data={"viewport": "1440 x 900"},
    )


def build_client(tmp_path: Path, assistant=None) -> TestClient:
    app = create_app(
        settings_override=Settings(vision_provider="mock"),
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
        design_assistant=assistant,
    )
    client = TestClient(app)
    authenticate(client)
    return client


def test_redesign_is_generated_persisted_and_retrievable(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()

        response = client.post(f"/api/audits/{report['id']}/redesign")
        assert response.status_code == 200, response.text
        redesign = response.json()
        assert redesign["concept"]
        assert len(redesign["tokens"]) >= 3
        assert len(redesign["changes"]) >= 1
        assert redesign["provider"].startswith("Mock design assistant")
        assert redesign["generatedAt"].endswith("Z")

        detail = client.get(f"/api/audits/{report['id']}").json()
        assert detail["redesign"] == redesign

        listing = client.get("/api/audits").json()
        assert "redesign" not in listing[0]


def test_redesign_unknown_audit_returns_404(tmp_path) -> None:
    with build_client(tmp_path) as client:
        assert client.post("/api/audits/aud-missing/redesign").status_code == 404


def test_code_suggestion_is_generated_and_replaced(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()
        finding = report["findings"][0]

        first = client.post(
            f"/api/audits/{report['id']}/findings/{finding['id']}/code"
        )
        assert first.status_code == 200, first.text
        suggestion = first.json()
        assert suggestion["findingId"] == finding["id"]
        assert suggestion["summary"]
        assert suggestion["css"]
        assert suggestion["react"]

        second = client.post(
            f"/api/audits/{report['id']}/findings/{finding['id']}/code"
        )
        assert second.status_code == 200

        detail = client.get(f"/api/audits/{report['id']}").json()
        suggestions = detail["codeSuggestions"]
        assert [item["findingId"] for item in suggestions] == [finding["id"]]


def test_code_suggestion_rejects_unknown_finding(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()
        response = client.post(
            f"/api/audits/{report['id']}/findings/fnd-missing/code"
        )
        assert response.status_code == 404
        assert "Finding" in response.json()["detail"]


def test_enrichment_requires_the_stored_screenshot(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()
        (client.app.state.upload_dir / Path(report["imageUrl"]).name).unlink()

        redesign = client.post(f"/api/audits/{report['id']}/redesign")
        assert redesign.status_code == 409
        assert "missing" in redesign.json()["detail"]

        code = client.post(
            f"/api/audits/{report['id']}/findings/{report['findings'][0]['id']}/code"
        )
        assert code.status_code == 409


class FailingAssistant:
    provider_name = "Failing assistant"
    model = "none"

    def __init__(self, error: Exception) -> None:
        self.error = error

    async def generate_redesign(self, image, report):
        raise self.error

    async def generate_code_fix(self, image, report, finding):
        raise self.error


@pytest.mark.parametrize(
    ("error", "status"),
    [
        (VisionConfigurationError("No key."), 503),
        (VisionRateLimitError("Slow down.", retry_after=17), 503),
        (VisionTimeoutError("Too slow."), 504),
        (VisionProviderError("Provider failed."), 502),
    ],
)
def test_assistant_errors_map_to_http_statuses(tmp_path, error, status) -> None:
    with build_client(tmp_path, FailingAssistant(error)) as client:
        report = upload(client).json()
        response = client.post(f"/api/audits/{report['id']}/redesign")
        assert response.status_code == status
        assert response.json()["detail"] == error.message
        if isinstance(error, VisionRateLimitError):
            assert response.headers["retry-after"] == "17"


def test_pdf_export_returns_an_attachment(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()
        response = client.get(f"/api/audits/{report['id']}/export")

        assert response.status_code == 200, response.text
        assert response.headers["content-type"] == "application/pdf"
        assert "attachment; filename=" in response.headers["content-disposition"]
        assert response.content.startswith(b"%PDF")
        assert len(response.content) > 1000


def test_pdf_export_includes_generated_enrichments(tmp_path) -> None:
    with build_client(tmp_path) as client:
        report = upload(client).json()
        client.post(f"/api/audits/{report['id']}/redesign")
        response = client.get(f"/api/audits/{report['id']}/export")
        assert response.status_code == 200
        assert b"Redesign specification" in pdf_stream_text(response.content)


def pdf_stream_text(payload: bytes) -> bytes:
    """Decode ReportLab's ASCII85 + Flate content streams for assertions."""
    chunks: list[bytes] = []
    for match in re.finditer(rb"stream\n(.*?)endstream", payload, re.DOTALL):
        raw = match.group(1).strip()
        if not raw.startswith(b"<~"):
            raw = b"<~" + raw
        if not raw.endswith(b"~>"):
            raw = raw + b"~>"
        try:
            chunks.append(zlib.decompress(base64.a85decode(raw, adobe=True)))
        except (ValueError, zlib.error):
            chunks.append(raw)
    return b"\n".join(chunks)


def test_pdf_export_unknown_audit_returns_404(tmp_path) -> None:
    with build_client(tmp_path) as client:
        assert client.get("/api/audits/aud-missing/export").status_code == 404


def test_health_reports_the_new_capabilities(tmp_path) -> None:
    with build_client(tmp_path) as client:
        payload = client.get("/api/health").json()
        assert payload["accessibilityEnabled"] is True
        assert payload["accessibilityReady"] is True
        assert payload["pdfReady"] is True


def test_database_migrates_an_older_schema(tmp_path) -> None:
    path = tmp_path / "old.db"
    connection = sqlite3.connect(path)
    connection.executescript(
        """
        CREATE TABLE audits (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            input_type TEXT NOT NULL,
            status TEXT NOT NULL,
            score INTEGER NOT NULL,
            finding_count INTEGER NOT NULL,
            critical_count INTEGER NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            source_label TEXT NOT NULL,
            viewport TEXT NOT NULL,
            image_url TEXT NOT NULL,
            image_path TEXT NOT NULL,
            provider TEXT NOT NULL,
            prompt_version TEXT NOT NULL
        );
        INSERT INTO audits (
            id, name, created_at, input_type, status, score, finding_count,
            critical_count, source_label, viewport, image_url, image_path,
            provider, prompt_version
        ) VALUES (
            'aud-old', 'Old audit', '2026-01-01T00:00:00Z', 'screenshot',
            'completed', 80, 0, 0, 'old.png', '800 x 600',
            '/api/uploads/old.png', 'old.png', 'mock', 'audit-prompt-v1'
        );
        """
    )
    connection.commit()
    connection.close()

    Database(path).initialise()

    connection = sqlite3.connect(path)
    columns = {row[1] for row in connection.execute("PRAGMA table_info(audits)")}
    tables = {
        row[0]
        for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
    }
    connection.close()

    assert {"accessibility", "redesign"} <= columns
    assert "code_suggestions" in tables

    report = Database(path).get_report("aud-old")
    assert report is not None
    assert report.accessibility is None
    assert report.redesign is None
    assert report.code_suggestions == []
