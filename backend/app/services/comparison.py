"""Transparent comparison of two stored audit reports.

The comparison is deliberately heuristic: findings are matched by normalized
title and category because IDs are unique per audit. Conditions that make a
score comparison unreliable are returned as notes for the UI to display.
"""

from __future__ import annotations

import re
from collections import Counter
from typing import Iterable

from app.api.schemas.audit import (
    AuditComparison,
    AuditReport,
    CategoryDelta,
    ComparisonEnd,
    ComparisonFinding,
)
from app.api.schemas.finding import CATEGORY_LABELS, CategoryId, Finding

_FINDING_KEY = tuple[CategoryId, str]
_VIEWPORT_PATTERN = re.compile(r"(\d{2,5})\s*[x×]\s*(\d{2,5})", re.IGNORECASE)


def _normalize_title(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def _viewports_match(base: str, target: str) -> bool:
    """Treat ``1440 x 900`` and ``1440 × 900`` as the same reference viewport."""
    base_match = _VIEWPORT_PATTERN.search(base or "")
    target_match = _VIEWPORT_PATTERN.search(target or "")
    if base_match and target_match:
        return base_match.groups() == target_match.groups()
    return (base or "").strip().casefold() == (target or "").strip().casefold()


def _finding_key(finding: Finding) -> _FINDING_KEY:
    return finding.category, _normalize_title(finding.title)


def _finding_summary(finding: Finding) -> ComparisonFinding:
    return ComparisonFinding(
        title=finding.title,
        category=finding.category,
        severity=finding.severity,
        priority=finding.priority,
        review_status=finding.review_status,
    )


def _endpoint(report: AuditReport) -> ComparisonEnd:
    return ComparisonEnd(
        id=report.id,
        name=report.name,
        created_at=report.created_at,
        status=report.status,
        score=report.score,
        finding_count=report.finding_count,
        critical_count=report.critical_count,
    )


def _unique_on_side(
    findings: Iterable[Finding], surplus: Counter[_FINDING_KEY]
) -> list[ComparisonFinding]:
    """Return findings whose key occurs more often here than on the other side."""
    remaining = Counter(surplus)
    result: list[ComparisonFinding] = []
    for finding in findings:
        key = _finding_key(finding)
        if remaining[key] > 0:
            result.append(_finding_summary(finding))
            remaining[key] -= 1
    return result


def _category_deltas(base: AuditReport, target: AuditReport) -> list[CategoryDelta]:
    base_scores = {score.category: score for score in base.category_scores}
    target_scores = {score.category: score for score in target.category_scores}
    base_counts = Counter(finding.category for finding in base.findings)
    target_counts = Counter(finding.category for finding in target.findings)

    deltas: list[CategoryDelta] = []
    for category in CategoryId:
        before = base_scores.get(category)
        after = target_scores.get(category)
        if before is None or after is None:
            continue
        deltas.append(
            CategoryDelta(
                category=category,
                label=CATEGORY_LABELS[category],
                base_score=before.score,
                target_score=after.score,
                delta=after.score - before.score,
                base_finding_count=base_counts[category],
                target_finding_count=target_counts[category],
            )
        )
    return deltas


def _notes(base: AuditReport, target: AuditReport) -> tuple[bool, list[str]]:
    notes: list[str] = []
    if base.status.value != "completed" or target.status.value != "completed":
        notes.append("Both analyses must be completed before their scores are comparable.")
    if base.input_type != target.input_type:
        notes.append("The analyses used different input types (screenshot versus public URL).")
    if base.viewport != target.viewport and not _viewports_match(base.viewport, target.viewport):
        notes.append(f"The reference viewport changed: {base.viewport} to {target.viewport}.")
    if base.prompt_version != target.prompt_version:
        notes.append(
            f"The audit prompt version changed: {base.prompt_version} to {target.prompt_version}."
        )
    if base.score == 0 and target.score == 0:
        notes.append("Both scores are zero, which may indicate missing or empty evidence.")
    notes.append(
        "Findings are matched by title and category. Scores are heuristic estimates, "
        "not measured user behavior."
    )
    return not any("must be completed" in note for note in notes), notes


def build_comparison(base: AuditReport, target: AuditReport) -> AuditComparison:
    """Build a comparison with ``base`` as the before and ``target`` as the after."""
    base_keys = Counter(_finding_key(finding) for finding in base.findings)
    target_keys = Counter(_finding_key(finding) for finding in target.findings)

    comparable, notes = _notes(base, target)

    return AuditComparison(
        base=_endpoint(base),
        target=_endpoint(target),
        score_delta=target.score - base.score,
        finding_delta=target.finding_count - base.finding_count,
        critical_delta=target.critical_count - base.critical_count,
        persistent_count=sum((base_keys & target_keys).values()),
        added_findings=_unique_on_side(target.findings, target_keys - base_keys),
        resolved_findings=_unique_on_side(base.findings, base_keys - target_keys),
        category_deltas=_category_deltas(base, target),
        comparable=comparable,
        notes=notes,
    )
