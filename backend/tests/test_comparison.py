from __future__ import annotations

from app.api.schemas.audit import AuditReport, AuditStatus, InputType
from app.services.comparison import build_comparison
from tests.helpers import jpeg_bytes, png_bytes


def upload(client, *, filename="screen.png", data=None, content_type="image/png"):
    return client.post(
        "/api/audits/upload",
        files={"file": (filename, data if data is not None else png_bytes(), content_type)},
        data={"viewport": "1440 x 900"},
    )


def test_compare_endpoint_returns_transparent_deltas(client) -> None:
    first = upload(client).json()
    second = upload(client, filename="second.jpg", data=jpeg_bytes(), content_type="image/jpeg").json()

    response = client.get(
        "/api/audits/compare",
        params={"base": first["id"], "target": second["id"]},
    )
    assert response.status_code == 200, response.text
    payload = response.json()

    assert payload["base"]["id"] == first["id"]
    assert payload["target"]["id"] == second["id"]
    assert payload["scoreDelta"] == 0
    assert payload["findingDelta"] == 0
    assert payload["criticalDelta"] == 0
    assert payload["persistentCount"] == first["findingCount"]
    assert payload["addedFindings"] == []
    assert payload["resolvedFindings"] == []
    assert len(payload["categoryDeltas"]) == 6
    assert all(item["delta"] == 0 for item in payload["categoryDeltas"])
    assert payload["comparable"] is True
    assert any("heuristic" in note for note in payload["notes"])


def test_compare_endpoint_rejects_same_and_unknown_ids(client) -> None:
    report = upload(client).json()

    same = client.get(
        "/api/audits/compare",
        params={"base": report["id"], "target": report["id"]},
    )
    assert same.status_code == 400

    missing = client.get(
        "/api/audits/compare",
        params={"base": report["id"], "target": "aud-missing"},
    )
    assert missing.status_code == 404


def test_comparison_matches_findings_by_title_and_category(client) -> None:
    stored = AuditReport.model_validate(upload(client).json())
    base = stored.model_copy(deep=True)

    removed = base.findings[0]
    kept = list(base.findings[1:])
    added = removed.model_copy(
        update={"id": "finding-added", "title": "A newly detected priority issue"}
    )

    target = base.model_copy(
        deep=True,
        update={
            "id": "aud-target",
            "score": base.score + 7,
            "findings": [*kept, added],
            "finding_count": len(kept) + 1,
        },
    )

    result = build_comparison(base, target)

    assert result.score_delta == 7
    assert result.finding_delta == 0
    assert result.persistent_count == len(kept)
    assert [item.title for item in result.added_findings] == [added.title]
    assert [item.title for item in result.resolved_findings] == [removed.title]
    assert result.comparable is True


def test_comparison_treats_equivalent_viewport_separators_as_same(client) -> None:
    stored = AuditReport.model_validate(upload(client).json())
    target = stored.model_copy(
        deep=True,
        update={"id": "aud-target", "viewport": "1440 × 900"},
    )

    result = build_comparison(stored, target)

    assert not any("viewport" in note for note in result.notes)


def test_comparison_reports_incompatible_conditions(client) -> None:
    stored = AuditReport.model_validate(upload(client).json())
    base = stored.model_copy(deep=True)
    target = base.model_copy(
        deep=True,
        update={
            "id": "aud-target",
            "viewport": "390 x 844",
            "input_type": InputType.URL,
            "status": AuditStatus.FAILED,
            "prompt_version": "audit-prompt-v2",
        },
    )

    result = build_comparison(base, target)

    assert result.comparable is False
    assert any("completed" in note for note in result.notes)
    assert any("input types" in note for note in result.notes)
    assert any("viewport" in note for note in result.notes)
    assert any("prompt version" in note for note in result.notes)
