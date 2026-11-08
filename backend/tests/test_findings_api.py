from __future__ import annotations

from tests.helpers import png_bytes


def upload(client):
    return client.post(
        "/api/audits/upload",
        files={"file": ("screen.png", png_bytes(), "image/png")},
        data={"viewport": "1440 x 900"},
    ).json()


def patch(client, finding_id: str, body: dict):
    return client.patch(f"/api/findings/{finding_id}", json=body)


def test_patch_updates_review_state_and_persists(client) -> None:
    report = upload(client)
    finding = report["findings"][0]
    assert finding["reviewStatus"] == "open"

    response = patch(
        client,
        finding["id"],
        {"status": "acknowledged", "note": "Checked in design review."},
    )
    assert response.status_code == 200, response.text
    updated = response.json()
    assert updated["id"] == finding["id"]
    assert updated["reviewStatus"] == "acknowledged"
    assert updated["reviewNote"] == "Checked in design review."
    assert updated["reviewedAt"].endswith("Z")

    detail = client.get(f"/api/audits/{report['id']}").json()
    stored = next(item for item in detail["findings"] if item["id"] == finding["id"])
    assert stored["reviewStatus"] == "acknowledged"
    assert stored["reviewNote"] == "Checked in design review."


def test_status_only_patch_keeps_the_note(client) -> None:
    report = upload(client)
    finding = report["findings"][0]

    patch(client, finding["id"], {"status": "acknowledged", "note": "Keep me."})
    response = patch(client, finding["id"], {"status": "resolved"})
    assert response.status_code == 200
    assert response.json()["reviewStatus"] == "resolved"
    assert response.json()["reviewNote"] == "Keep me."

    cleared = patch(client, finding["id"], {"status": "open", "note": ""})
    assert cleared.status_code == 200
    assert cleared.json().get("reviewNote") is None


def test_resolved_and_ignored_findings_leave_the_open_counts(client) -> None:
    report = upload(client)
    assert len(report["findings"]) == 6

    summary = client.get("/api/audits/summary").json()
    assert summary["openFindings"] == 6

    first, second, third = report["findings"][:3]
    assert patch(client, first["id"], {"status": "resolved"}).status_code == 200
    assert patch(client, second["id"], {"status": "ignored"}).status_code == 200
    assert patch(client, third["id"], {"status": "acknowledged"}).status_code == 200

    summary = client.get("/api/audits/summary").json()
    assert summary["openFindings"] == 4
    assert summary["totalAudits"] == 1


def test_reopening_a_finding_restores_the_open_count(client) -> None:
    report = upload(client)
    finding = report["findings"][0]

    patch(client, finding["id"], {"status": "resolved"})
    assert client.get("/api/audits/summary").json()["openFindings"] == 5

    patch(client, finding["id"], {"status": "open"})
    assert client.get("/api/audits/summary").json()["openFindings"] == 6


def test_unknown_finding_returns_404(client) -> None:
    response = patch(client, "find-unknown", {"status": "resolved"})
    assert response.status_code == 404
    assert response.json()["detail"] == "Finding not found."


def test_invalid_review_status_is_rejected(client) -> None:
    report = upload(client)
    response = patch(client, report["findings"][0]["id"], {"status": "done"})
    assert response.status_code == 422


def test_overlong_review_note_is_rejected(client) -> None:
    report = upload(client)
    response = patch(
        client,
        report["findings"][0]["id"],
        {"status": "acknowledged", "note": "x" * 1001},
    )
    assert response.status_code == 422
