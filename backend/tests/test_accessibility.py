from __future__ import annotations

import asyncio

from app.services.accessibility import (
    axe_available,
    axe_script,
    axe_version,
    collect_accessibility,
    summarise_axe,
)


def _node(target: str = "#main", html: str = "<div>", summary: str = "") -> dict:
    return {"target": [target], "html": html, "failureSummary": summary}


def test_vendored_axe_bundle_is_available() -> None:
    assert axe_available() is True
    assert axe_version() == "4.10.2"
    assert "axe" in axe_script()[:200].lower()


def test_summarise_axe_counts_impacts_and_bounds_nodes() -> None:
    raw = {
        "violations": [
            {
                "id": "color-contrast",
                "impact": "critical",
                "help": "Elements must meet minimum color contrast",
                "description": "Text is too light.",
                "helpUrl": "https://dequeuniversity.com/rules/axe/4.10/color-contrast",
                "tags": ["wcag2aa", "wcag143", "cat.color"],
                "nodes": [_node(f"#item-{index}") for index in range(5)],
            },
            {
                "id": "html-has-lang",
                "impact": "serious",
                "help": "The html element must have a lang attribute",
                "description": "Page language is missing.",
                "tags": ["wcag2a", "wcag311"],
                "nodes": [_node("html")],
            },
            {
                "id": "label",
                "impact": "moderate",
                "help": "Form elements must have labels",
                "description": "An input has no label.",
                "tags": ["wcag2a", "wcag412"],
                "nodes": [_node("input")],
            },
            {
                "id": "landmark-one-main",
                "impact": "minor",
                "help": "Document should have one main landmark",
                "description": "No main landmark.",
                "tags": ["best-practice"],
                "nodes": [],
            },
        ]
    }

    result = summarise_axe(raw, max_rules=4, max_nodes=2)

    assert result.status == "complete"
    assert result.engine == "axe-core 4.10.2"
    assert result.violation_count == 4
    assert result.node_count == 7
    assert (result.critical_count, result.serious_count) == (1, 1)
    assert (result.moderate_count, result.minor_count) == (1, 1)
    assert result.score == max(0, 100 - 18 - 10 - 5 - 2)

    first = result.violations[0]
    assert first.id == "color-contrast"
    assert first.node_count == 5
    assert len(first.nodes) == 2
    assert first.nodes[0].target == "#item-0"
    assert first.wcag == ["wcag2aa", "wcag143"]


def test_summarise_axe_caps_the_rule_list() -> None:
    raw = {
        "violations": [
            {"id": f"rule-{index}", "impact": "critical", "nodes": []} for index in range(10)
        ]
    }
    result = summarise_axe(raw, max_rules=3)
    assert result.violation_count == 3
    assert result.critical_count == 3
    assert result.score == 46


def test_summarise_axe_handles_unusable_payloads() -> None:
    assert summarise_axe(None).status == "unavailable"
    assert summarise_axe({"violations": "nope"}).status == "unavailable"
    assert summarise_axe({"violations": []}).score == 100
    assert summarise_axe({"violations": []}).violation_count == 0


def test_collect_accessibility_reports_a_missing_engine(monkeypatch, tmp_path) -> None:
    import app.services.accessibility as accessibility

    monkeypatch.setattr(accessibility, "AXE_SCRIPT_PATH", tmp_path / "missing.js")
    result = asyncio.run(collect_accessibility(None))
    assert result.status == "unavailable"
    assert result.error
