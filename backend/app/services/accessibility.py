"""Automated accessibility checks with axe-core.

The minified axe-core bundle is vendored so URL capture works without a network
call or an npm install at runtime. The scan runs inside the already-guarded
headless page and returns a small normalised summary rather than the full axe
payload, which keeps reports readable and storage bounded.

Automated rules cannot prove that a page is accessible. Results are presented as
supplementary evidence next to the vision-model findings.
"""

from __future__ import annotations

import asyncio
import logging
import re
from pathlib import Path
from typing import Any

from app.api.schemas.accessibility import (
    AccessibilityAudit,
    AccessibilityNode,
    AccessibilityViolation,
)

logger = logging.getLogger(__name__)

VENDOR_DIR = Path(__file__).resolve().parent / "vendor"
AXE_SCRIPT_PATH = VENDOR_DIR / "axe.min.js"
AXE_TAGS = ("wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa")
IMPACTS = ("critical", "serious", "moderate", "minor")
SCORE_PENALTY = {"critical": 18, "serious": 10, "moderate": 5, "minor": 2}

_AXE_RUN_SCRIPT = """
async (options) => {
  if (typeof axe === 'undefined') {
    return null;
  }
  return await axe.run(document, options);
}
"""

_script_cache: str | None = None


def axe_version() -> str:
    """Return the vendored axe-core version from its banner."""
    global _script_cache
    script = axe_script()
    match = re.search(r"axe v([0-9]+\.[0-9]+\.[0-9]+)", script[:200])
    return match.group(1) if match else "unknown"


def axe_script() -> str:
    global _script_cache
    if _script_cache is None:
        _script_cache = AXE_SCRIPT_PATH.read_text(encoding="utf-8")
    return _script_cache


def axe_available() -> bool:
    return AXE_SCRIPT_PATH.is_file()


def _clean(value: Any, limit: int) -> str:
    text = " ".join(str(value or "").split())
    if len(text) > limit:
        text = text[: limit - 1].rstrip() + "…"
    return text


def _impact(value: Any) -> str:
    impact = str(value or "minor").strip().lower()
    return impact if impact in IMPACTS else "minor"


def _target(value: Any) -> str:
    if isinstance(value, list):
        return " >> ".join(str(item) for item in value if item)
    return str(value or "")


def summarise_axe(
    raw: Any,
    *,
    max_rules: int = 20,
    max_nodes: int = 3,
) -> AccessibilityAudit:
    """Convert a raw axe result into the API summary shown in reports."""
    if not isinstance(raw, dict):
        return AccessibilityAudit(
            engine=f"axe-core {axe_version()}",
            status="unavailable",
            error="The accessibility engine did not return usable results.",
        )

    raw_violations = raw.get("violations")
    if not isinstance(raw_violations, list):
        return AccessibilityAudit(
            engine=f"axe-core {axe_version()}",
            status="unavailable",
            error="The accessibility engine returned an unexpected result.",
        )

    counts = {impact: 0 for impact in IMPACTS}
    total_nodes = 0
    violations: list[AccessibilityViolation] = []

    for item in raw_violations[:max_rules]:
        if not isinstance(item, dict):
            continue
        impact = _impact(item.get("impact"))
        counts[impact] += 1

        raw_nodes = item.get("nodes")
        raw_nodes = raw_nodes if isinstance(raw_nodes, list) else []
        total_nodes += len(raw_nodes)

        nodes = []
        for node in raw_nodes[:max_nodes]:
            if not isinstance(node, dict):
                continue
            nodes.append(
                AccessibilityNode(
                    target=_target(node.get("target")),
                    html=_clean(node.get("html"), 600),
                    summary=_clean(node.get("failureSummary"), 800) or None,
                )
            )

        tags = item.get("tags")
        wcag = (
            [str(tag) for tag in tags if isinstance(tag, str) and tag.startswith("wcag")]
            if isinstance(tags, list)
            else []
        )
        violations.append(
            AccessibilityViolation(
                id=_clean(item.get("id"), 120) or "unknown-rule",
                impact=impact,
                help=_clean(item.get("help"), 400),
                description=_clean(item.get("description"), 1200),
                help_url=_clean(item.get("helpUrl"), 500),
                wcag=wcag[:20],
                node_count=len(raw_nodes),
                nodes=nodes,
            )
        )

    penalty = sum(SCORE_PENALTY[impact] * count for impact, count in counts.items())
    return AccessibilityAudit(
        engine=f"axe-core {axe_version()}",
        status="complete",
        score=max(0, min(100, 100 - penalty)),
        violation_count=len(violations),
        node_count=total_nodes,
        critical_count=counts["critical"],
        serious_count=counts["serious"],
        moderate_count=counts["moderate"],
        minor_count=counts["minor"],
        violations=violations,
    )


async def collect_accessibility(
    page: Any,
    *,
    timeout_seconds: float = 15.0,
    max_rules: int = 20,
) -> AccessibilityAudit:
    """Inject axe-core into a Playwright page and return a bounded summary."""
    if not axe_available():
        return AccessibilityAudit(
            engine="axe-core",
            status="unavailable",
            error="The accessibility engine is not installed on this server.",
        )

    try:
        await asyncio.wait_for(
            page.add_script_tag(content=axe_script()),
            timeout=timeout_seconds,
        )
        raw = await asyncio.wait_for(
            page.evaluate(
                _AXE_RUN_SCRIPT,
                {
                    "runOnly": {"type": "tag", "values": list(AXE_TAGS)},
                    "resultTypes": ["violations"],
                    "reporter": "v2",
                },
            ),
            timeout=timeout_seconds,
        )
    except asyncio.TimeoutError:
        logger.info("axe-core timed out on the captured page")
        return AccessibilityAudit(
            engine=f"axe-core {axe_version()}",
            status="unavailable",
            error="Automated accessibility checks timed out on this page.",
        )
    except Exception as exc:  # Playwright and page CSP errors share no base class here.
        logger.info("axe-core could not run: %s", exc)
        return AccessibilityAudit(
            engine=f"axe-core {axe_version()}",
            status="unavailable",
            error="Automated accessibility checks could not run on this page.",
        )

    return summarise_axe(raw, max_rules=max_rules)
