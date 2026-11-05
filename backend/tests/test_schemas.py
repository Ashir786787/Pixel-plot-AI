from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.api.schemas.finding import (
    CategoryId,
    CategoryScore,
    FindingBase,
    Severity,
    VisionResponse,
)


def finding_payload(**overrides):
    payload = {
        "title": "Primary action lacks emphasis",
        "category": "visual-hierarchy",
        "severity": "High",
        "evidence": "The primary button uses the same styling as secondary links.",
        "impact": 4,
        "confidence": 4,
        "reach": 4,
        "recommendation": "Use a filled brand button and demote secondary actions.",
    }
    payload.update(overrides)
    return payload


def test_category_labels_and_severity_case_are_normalised() -> None:
    finding = FindingBase.model_validate(
        finding_payload(category="Visual Hierarchy", severity="critical")
    )
    assert finding.category is CategoryId.VISUAL_HIERARCHY
    assert finding.severity is Severity.CRITICAL


def test_unknown_category_is_rejected() -> None:
    with pytest.raises(ValidationError):
        FindingBase.model_validate(finding_payload(category="colour theory"))


def test_metric_bounds_are_enforced() -> None:
    with pytest.raises(ValidationError):
        FindingBase.model_validate(finding_payload(impact=6))
    with pytest.raises(ValidationError):
        FindingBase.model_validate(finding_payload(confidence=0))


def test_invalid_coordinates_are_dropped_not_fatal() -> None:
    out_of_bounds = FindingBase.model_validate(
        finding_payload(coordinates={"x": 0.9, "y": 0.2, "width": 0.4, "height": 0.2})
    )
    assert out_of_bounds.coordinates is None

    malformed = FindingBase.model_validate(finding_payload(coordinates="top left"))
    assert malformed.coordinates is None

    valid = FindingBase.model_validate(
        finding_payload(coordinates={"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.1})
    )
    assert valid.coordinates is not None
    assert valid.coordinates.width == pytest.approx(0.3)


def test_list_limitations_are_joined() -> None:
    finding = FindingBase.model_validate(
        finding_payload(limitations=["Hover states are not visible.", "Needs browser testing."])
    )
    assert finding.limitations == "Hover states are not visible. Needs browser testing."


def test_api_contract_uses_camel_case() -> None:
    payload = {
        "summary": "Overall summary.",
        "findings": [finding_payload()],
    }
    response = VisionResponse.model_validate(payload)
    dumped = response.findings[0].model_dump(by_alias=True, exclude_none=True)
    assert "implementation" not in dumped
    assert dumped["category"] == "visual-hierarchy"
    assert dumped["severity"] == "High"

    score = CategoryScore(
        category=CategoryId.ACCESSIBILITY,
        label="Visible Accessibility",
        score=88,
        finding_count=2,
    )
    score_payload = score.model_dump(by_alias=True)
    assert score_payload["findingCount"] == 2
    assert "finding_count" not in score_payload
