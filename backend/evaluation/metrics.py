"""Metric helpers for the PixelPilot evaluation harness."""

from __future__ import annotations

from typing import Any

from app.api.schemas.finding import Finding


def _haystack(finding: Finding) -> str:
    return " ".join(
        [
            finding.title,
            finding.evidence,
            finding.recommendation,
            finding.implementation or "",
        ]
    ).lower()


def _matches(expected: dict[str, Any], finding: Finding) -> bool:
    if finding.category.value != expected.get("category"):
        return False
    keywords = [str(keyword).lower() for keyword in expected.get("keywords", [])]
    if not keywords:
        return True
    haystack = _haystack(finding)
    return any(keyword in haystack for keyword in keywords)


def evaluate_case(
    case: dict[str, Any],
    findings: list[Finding],
    *,
    latency_seconds: float | None = None,
) -> dict[str, Any]:
    """Compare one model result with human-authored reference labels.

    Matching rule: a reference issue is recalled when an unused finding has the
    same category and contains at least one reference keyword in its title,
    evidence, recommendation, or implementation hint. This is deliberately
    lenient on wording and strict on category.
    """
    expected_issues = case.get("expected", [])
    used: set[str] = set()
    matches: list[dict[str, Any]] = []

    for expected in expected_issues:
        finding = next(
            (
                candidate
                for candidate in findings
                if candidate.id not in used and _matches(expected, candidate)
            ),
            None,
        )
        if finding is None:
            matches.append(
                {
                    "label": expected.get("label", expected.get("category", "")),
                    "matched": False,
                    "expectedCategory": expected.get("category"),
                    "expectedSeverity": expected.get("severity"),
                    "severityMatch": False,
                }
            )
            continue
        used.add(finding.id)
        matches.append(
            {
                "label": expected.get("label", expected.get("category", "")),
                "matched": True,
                "findingId": finding.id,
                "findingTitle": finding.title,
                "expectedCategory": expected.get("category"),
                "actualCategory": finding.category.value,
                "expectedSeverity": expected.get("severity"),
                "actualSeverity": finding.severity.value,
                "severityMatch": finding.severity.value == expected.get("severity"),
            }
        )

    matched = [item for item in matches if item["matched"]]
    expected_categories = {issue.get("category") for issue in expected_issues}
    actual_categories = {finding.category.value for finding in findings}
    matched_categories = expected_categories & actual_categories

    return {
        "caseId": case["id"],
        "name": case.get("name", case["id"]),
        "expectedIssues": len(expected_issues),
        "matchedIssues": len(matched),
        "issueRecall": (len(matched) / len(expected_issues)) if expected_issues else None,
        "categoryRecall": (
            len(matched_categories) / len(expected_categories) if expected_categories else None
        ),
        "severityAgreement": (
            sum(1 for item in matched if item["severityMatch"]) / len(matched)
            if matched
            else None
        ),
        "findingCount": len(findings),
        "unmatchedFindings": len(findings) - len(matched),
        "latencySeconds": latency_seconds,
        "matches": matches,
    }


def _mean(values: list[float]) -> float | None:
    return round(sum(values) / len(values), 3) if values else None


def aggregate(results: list[dict[str, Any]]) -> dict[str, Any]:
    expected_total = sum(result["expectedIssues"] for result in results)
    matched_total = sum(result["matchedIssues"] for result in results)
    severity_matches = sum(
        1 for result in results for item in result["matches"] if item["severityMatch"]
    )
    latencies = [
        result["latencySeconds"]
        for result in results
        if result.get("latencySeconds") is not None
    ]
    wall_times = [
        result["wallSeconds"]
        for result in results
        if result.get("wallSeconds") is not None
    ]
    category_scores = [
        result["categoryRecall"]
        for result in results
        if result.get("categoryRecall") is not None
    ]

    return {
        "cases": len(results),
        "expectedIssues": expected_total,
        "matchedIssues": matched_total,
        "issueRecall": round(matched_total / expected_total, 3) if expected_total else None,
        "categoryRecall": _mean(category_scores),
        "severityAgreement": (
            round(severity_matches / matched_total, 3) if matched_total else None
        ),
        "meanFindings": _mean([float(result["findingCount"]) for result in results]),
        "meanLatencySeconds": _mean(latencies),
        "maxLatencySeconds": round(max(latencies), 2) if latencies else None,
        "meanWallSeconds": _mean(wall_times),
        "maxWallSeconds": round(max(wall_times), 2) if wall_times else None,
        "unmatchedFindings": sum(result["unmatchedFindings"] for result in results),
    }
