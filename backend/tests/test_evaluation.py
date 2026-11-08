from __future__ import annotations

import asyncio
import json
from dataclasses import replace

import pytest

from app.api.schemas.finding import CategoryId, Finding, Severity
from app.core.config import Settings
from app.services.vision import MockVisionProvider
from evaluation import generate_cases
from evaluation.metrics import aggregate, evaluate_case
from evaluation.run_eval import (
    DEFAULT_MANIFEST,
    evaluate_manifest,
    load_manifest,
    render_markdown,
)


def finding(
    *,
    finding_id: str = "fnd-1",
    title: str = "Helper text is too light",
    category: CategoryId = CategoryId.ACCESSIBILITY,
    severity: Severity = Severity.HIGH,
    evidence: str = "Helper copy is nearly invisible on the white card.",
    recommendation: str = "Darken the text until it reaches a 4.5:1 contrast ratio.",
) -> Finding:
    return Finding(
        id=finding_id,
        title=title,
        category=category,
        severity=severity,
        evidence=evidence,
        impact=4,
        confidence=4,
        reach=4,
        recommendation=recommendation,
        priority=64,
    )


def test_manifest_images_and_labels_are_present() -> None:
    manifest = load_manifest(DEFAULT_MANIFEST)

    assert manifest["version"] == "1.0.0"
    assert len(manifest["cases"]) == 5
    case_ids = {case["id"] for case in manifest["cases"]}
    assert case_ids == {
        "low-contrast-helper",
        "cramped-spacing",
        "inconsistent-buttons",
        "long-lines",
        "cluttered-navigation",
    }
    for case in manifest["cases"]:
        assert (DEFAULT_MANIFEST.parent / case["image"]).is_file()
        for issue in case["expected"]:
            assert CategoryId(issue["category"])
            assert Severity(issue["severity"])
            assert issue["keywords"]


def test_evaluate_case_matches_category_and_keywords_only() -> None:
    case = {
        "id": "case-1",
        "expected": [
            {
                "label": "Low contrast helper text",
                "category": "accessibility",
                "severity": "High",
                "keywords": ["contrast", "helper"],
            },
            {
                "label": "Crowded navigation",
                "category": "usability-conversion",
                "severity": "High",
                "keywords": ["navigation", "crowded"],
            },
        ],
    }
    findings = [
        finding(title="Low-contrast helper copy", severity=Severity.MEDIUM),
        finding(
            finding_id="fnd-2",
            title="Navigation is crowded",
            category=CategoryId.USABILITY_CONVERSION,
            severity=Severity.HIGH,
            evidence="The navigation row has too many equal-weight links.",
            recommendation="Group links by purpose and keep the primary action separate.",
        ),
    ]

    result = evaluate_case(case, findings)

    assert result["expectedIssues"] == 2
    assert result["matchedIssues"] == 2
    assert result["issueRecall"] == 1.0
    assert result["categoryRecall"] == 1.0
    assert result["severityAgreement"] == 0.5
    assert result["unmatchedFindings"] == 0
    assert all(item["matched"] for item in result["matches"])


def test_a_finding_cannot_satisfy_two_reference_issues() -> None:
    case = {
        "id": "case-1",
        "expected": [
            {
                "label": "First issue",
                "category": "accessibility",
                "severity": "High",
                "keywords": ["contrast"],
            },
            {
                "label": "Second issue",
                "category": "accessibility",
                "severity": "High",
                "keywords": ["contrast"],
            },
        ],
    }
    result = evaluate_case(case, [finding()])

    assert result["matchedIssues"] == 1
    assert [item["matched"] for item in result["matches"]] == [True, False]
    missed = result["matches"][1]
    assert missed["expectedCategory"] == "accessibility"


def test_evaluate_case_reports_a_wrong_category_as_a_miss() -> None:
    case = {
        "id": "case-1",
        "expected": [
            {
                "label": "Low contrast",
                "category": "accessibility",
                "severity": "High",
                "keywords": ["contrast"],
            }
        ],
    }
    wrong = finding(category=CategoryId.CONSISTENCY)
    result = evaluate_case(case, [wrong])

    assert result["matchedIssues"] == 0
    assert result["categoryRecall"] == 0.0
    assert result["unmatchedFindings"] == 1


def test_aggregate_combines_case_metrics() -> None:
    results = [
        {
            "expectedIssues": 2,
            "matchedIssues": 2,
            "categoryRecall": 1.0,
            "findingCount": 3,
            "unmatchedFindings": 1,
            "latencySeconds": 2.0,
            "matches": [{"severityMatch": True}, {"severityMatch": False}],
        },
        {
            "expectedIssues": 2,
            "matchedIssues": 1,
            "categoryRecall": 0.5,
            "findingCount": 2,
            "unmatchedFindings": 1,
            "latencySeconds": 4.0,
            "matches": [{"severityMatch": True}, {"severityMatch": False}],
        },
    ]

    summary = aggregate(results)

    assert summary["cases"] == 2
    assert summary["issueRecall"] == 0.75
    assert summary["categoryRecall"] == 0.75
    assert summary["severityAgreement"] == 0.667
    assert summary["meanFindings"] == 2.5
    assert summary["meanLatencySeconds"] == 3.0
    assert summary["maxLatencySeconds"] == 4.0
    assert summary["unmatchedFindings"] == 2


def test_mock_provider_runs_the_whole_harness() -> None:
    manifest = load_manifest(DEFAULT_MANIFEST)
    settings = Settings(vision_provider="mock")

    run = asyncio.run(
        evaluate_manifest(
            MockVisionProvider(),
            settings,
            manifest,
            manifest_path=DEFAULT_MANIFEST,
            provider_id="mock",
        )
    )

    assert run["provider"] == "Mock vision (offline)"
    assert run["model"] == "deterministic-mock-v1"
    assert run["promptVersion"].startswith("audit-prompt-")
    assert len(run["cases"]) == 5
    assert run["aggregate"]["cases"] == 5
    assert run["aggregate"]["failedCases"] == 0
    assert run["aggregate"]["schemaValidity"] == 1.0
    assert run["aggregate"]["expectedIssues"] == 9
    assert run["aggregate"]["issueRecall"] is not None
    assert run["aggregate"]["meanLatencySeconds"] is not None


def test_markdown_report_states_metrics_and_limitations() -> None:
    manifest = load_manifest(DEFAULT_MANIFEST)
    settings = Settings(vision_provider="mock")
    run = asyncio.run(
        evaluate_manifest(
            MockVisionProvider(),
            settings,
            manifest,
            manifest_path=DEFAULT_MANIFEST,
            provider_id="mock",
        )
    )

    report = render_markdown(run, manifest)

    assert "# PixelPilot AI evaluation results" in report
    assert "Issue recall" in report
    assert "Schema validity" in report
    assert "not" in report and "objective UX accuracy" in report
    assert "low-contrast-helper" not in report  # the friendly name is used instead
    assert "Low-contrast helper copy" in report


def test_manifest_rejects_a_missing_image(tmp_path) -> None:
    manifest = {
        "version": "1.0.0",
        "cases": [
            {
                "id": "broken",
                "image": "missing.png",
                "expected": [{"category": "accessibility"}],
            }
        ],
    }
    path = tmp_path / "manifest.json"
    path.write_text(json.dumps(manifest), encoding="utf-8")

    with pytest.raises(ValueError, match="missing image"):
        load_manifest(path)


def test_generate_cases_is_deterministic(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(generate_cases, "CASES_DIR", tmp_path)
    generate_cases.main()

    written = sorted(path.name for path in tmp_path.glob("*.png"))
    assert written == sorted(generate_cases.GENERATORS)
    for name in written:
        assert (tmp_path / name).stat().st_size > 1000


def test_real_capture_manifest_is_complete() -> None:
    real_manifest_path = DEFAULT_MANIFEST.parent / "real" / "manifest.json"
    manifest = load_manifest(real_manifest_path)

    assert len(manifest["cases"]) == 11
    case_ids = {case["id"] for case in manifest["cases"]}
    assert len(case_ids) == 11
    assert {
        "real-hacker-news",
        "real-python-org",
        "real-wikipedia-mobile",
        "real-govuk-home",
    } <= case_ids
    for case in manifest["cases"]:
        assert (real_manifest_path.parent / case["image"]).is_file()
        assert case["viewport"]
        assert case["source"].startswith("https://")
        for issue in case["expected"]:
            assert CategoryId(issue["category"])
            assert Severity(issue["severity"])
            assert issue["keywords"]


def test_tuning_a_provider_does_not_mutate_defaults() -> None:
    base = Settings(vision_provider="mock")
    tuned = replace(base, max_completion_tokens=2048)
    assert base.max_completion_tokens == 4096
    assert tuned.max_completion_tokens == 2048
