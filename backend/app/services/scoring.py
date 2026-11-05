"""Transparent heuristic scoring and finding normalisation.

The overall audit score is deliberately labelled "heuristic" in the UI. It is
not an objective measure of usability and must not be presented as one.

Priority (0-100) = (impact x confidence x reach / 125) x 100

Category scores start at 100 and subtract a severity-weighted penalty for each
finding. The penalty is scaled by the finding's priority so low-confidence
issues have less effect. All six categories always contribute equally to the
overall score (weights sum to 1); a category with no findings scores 100.
"""

from __future__ import annotations

import re

from app.api.schemas.finding import (
    CATEGORY_LABELS,
    CategoryId,
    CategoryScore,
    Finding,
    FindingBase,
    Severity,
)

# Maximum penalty (in score points) at priority 100.
SEVERITY_PENALTY: dict[Severity, float] = {
    Severity.CRITICAL: 25.0,
    Severity.HIGH: 15.0,
    Severity.MEDIUM: 8.0,
    Severity.LOW: 4.0,
}


def priority_score(impact: int, confidence: int, reach: int) -> int:
    """Return the documented 0-100 priority score."""
    raw = (impact * confidence * reach) / 125 * 100
    return max(0, min(100, int(round(raw))))


def finding_priority(finding: FindingBase) -> int:
    return priority_score(finding.impact, finding.confidence, finding.reach)


def _category_penalty(finding: FindingBase) -> float:
    base = SEVERITY_PENALTY[finding.severity]
    priority_factor = 0.5 + 0.5 * (finding_priority(finding) / 100)
    return base * priority_factor


def category_scores(findings: list[FindingBase]) -> dict[CategoryId, int]:
    """Compute one 0-100 score for every category, including empty ones."""
    penalties: dict[CategoryId, float] = {category: 0.0 for category in CategoryId}
    for finding in findings:
        penalties[finding.category] += _category_penalty(finding)

    return {
        category: max(0, min(100, int(round(100 - penalties[category]))))
        for category in CategoryId
    }


def build_category_scores(findings: list[FindingBase]) -> list[CategoryScore]:
    scores = category_scores(findings)
    counts = {category: 0 for category in CategoryId}
    for finding in findings:
        counts[finding.category] += 1

    return [
        CategoryScore(
            category=category,
            label=CATEGORY_LABELS[category],
            score=scores[category],
            finding_count=counts[category],
        )
        for category in CategoryId
    ]


def overall_score(scores: dict[CategoryId, int]) -> int:
    """Equal-weight average across all six categories."""
    values = [scores[category] for category in CategoryId]
    return max(0, min(100, int(round(sum(values) / len(values)))))


def _title_key(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def deduplicate_findings(findings: list[FindingBase]) -> list[FindingBase]:
    """Drop obvious duplicates (same category + normalised title).

    The higher-priority version of a duplicate is kept. Model output often
    repeats the same observation with different punctuation or casing.
    """
    best: dict[tuple[CategoryId, str], FindingBase] = {}
    for finding in findings:
        key = (finding.category, _title_key(finding.title))
        existing = best.get(key)
        if existing is None or finding_priority(finding) > finding_priority(existing):
            best[key] = finding
    return list(best.values())


def rank_findings(findings: list[Finding]) -> list[Finding]:
    return sorted(
        findings,
        key=lambda finding: (
            finding.priority,
            finding.impact,
            finding.confidence,
            finding.reach,
        ),
        reverse=True,
    )
