from __future__ import annotations

from app.api.schemas.finding import CategoryId, Finding, FindingBase, Severity
from app.services.scoring import (
    build_category_scores,
    category_scores,
    deduplicate_findings,
    overall_score,
    priority_score,
    rank_findings,
)


def make_finding(
    *,
    title: str = "A visible issue",
    category: CategoryId = CategoryId.VISUAL_HIERARCHY,
    severity: Severity = Severity.MEDIUM,
    impact: int = 3,
    confidence: int = 3,
    reach: int = 3,
) -> FindingBase:
    return FindingBase(
        title=title,
        category=category,
        severity=severity,
        evidence="A problem visible in the uploaded interface screenshot.",
        impact=impact,
        confidence=confidence,
        reach=reach,
        recommendation="Adjust the layout so the issue is resolved.",
    )


def test_priority_formula() -> None:
    assert priority_score(5, 5, 5) == 100
    assert priority_score(3, 4, 4) == 38
    assert priority_score(1, 1, 1) == 1
    assert priority_score(5, 1, 1) == 4


def test_empty_categories_score_100() -> None:
    scores = category_scores([])
    assert set(scores) == set(CategoryId)
    assert all(score == 100 for score in scores.values())
    assert overall_score(scores) == 100


def test_critical_finding_reduces_its_category_and_overall_score() -> None:
    finding = make_finding(severity=Severity.CRITICAL, impact=5, confidence=5, reach=5)
    scores = category_scores([finding])
    assert scores[CategoryId.VISUAL_HIERARCHY] == 75
    assert scores[CategoryId.ACCESSIBILITY] == 100
    assert overall_score(scores) == 96


def test_low_priority_finding_has_small_penalty() -> None:
    finding = make_finding(severity=Severity.LOW, impact=2, confidence=3, reach=3)
    scores = category_scores([finding])
    assert scores[CategoryId.VISUAL_HIERARCHY] == 98


def test_category_scores_include_counts_and_labels() -> None:
    findings = [
        make_finding(category=CategoryId.ACCESSIBILITY, severity=Severity.HIGH),
        make_finding(title="Another issue", category=CategoryId.ACCESSIBILITY),
    ]
    scores = build_category_scores(findings)
    accessibility = next(
        item for item in scores if item.category is CategoryId.ACCESSIBILITY
    )
    assert accessibility.finding_count == 2
    assert accessibility.label == "Visible Accessibility"
    assert len(scores) == len(CategoryId)


def test_duplicate_titles_keep_highest_priority_version() -> None:
    low = make_finding(title="Spacing is inconsistent", impact=2, confidence=2, reach=2)
    high = make_finding(title="Spacing is inconsistent!", impact=5, confidence=5, reach=5)
    unique = deduplicate_findings([low, high])
    assert len(unique) == 1
    assert unique[0].impact == 5


def test_same_title_in_different_categories_is_not_deduplicated() -> None:
    first = make_finding(title="Text is hard to read", category=CategoryId.ACCESSIBILITY)
    second = make_finding(
        title="Text is hard to read", category=CategoryId.TYPOGRAPHY_READABILITY
    )
    assert len(deduplicate_findings([first, second])) == 2


def test_rank_findings_uses_priority_descending() -> None:
    low = Finding(**make_finding(impact=1, confidence=1, reach=1).model_dump(), id="a", priority=1)
    high = Finding(**make_finding(impact=5, confidence=5, reach=5).model_dump(), id="b", priority=100)
    ranked = rank_findings([low, high])
    assert [finding.id for finding in ranked] == ["b", "a"]
