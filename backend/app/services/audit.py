"""Build a validated audit report from a provider response."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from app.api.schemas.audit import AuditReport, AuditStatus, InputType
from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.finding import Finding, Severity
from app.services.image_processing import ProcessedImage
from app.services.scoring import (
    build_category_scores,
    deduplicate_findings,
    finding_priority,
    overall_score,
    rank_findings,
)
from app.services.vision import VisionAnalysis


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _audit_name(source_filename: str) -> str:
    stem = Path(source_filename).stem
    cleaned = re.sub(r"[_-]+", " ", stem).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    if not cleaned:
        return "Screenshot audit"
    if len(cleaned) > 80:
        cleaned = cleaned[:80].rsplit(" ", 1)[0]
    return cleaned[0].upper() + cleaned[1:]


def _viewport_label(viewport: str, image: ProcessedImage) -> str:
    cleaned = " ".join(viewport.strip().split())[:40]
    if cleaned:
        return cleaned
    return f"{image.original_width} x {image.original_height}"


def build_report(
    *,
    analysis: VisionAnalysis,
    image: ProcessedImage,
    source_filename: str,
    viewport: str,
    image_url: str,
    input_type: InputType = InputType.SCREENSHOT,
    display_name: str | None = None,
    source_label: str | None = None,
    accessibility: AccessibilityAudit | None = None,
    audit_id: str | None = None,
    created_at: str | None = None,
) -> AuditReport:
    report_id = audit_id or f"aud-{uuid4().hex[:12]}"

    unique_findings = deduplicate_findings(analysis.findings)
    findings = rank_findings(
        [
            Finding(
                **finding.model_dump(),
                id=f"fnd-{uuid4().hex[:10]}",
                priority=finding_priority(finding),
            )
            for finding in unique_findings
        ]
    )

    scores = build_category_scores(unique_findings)
    score_lookup = {item.category: item.score for item in scores}

    return AuditReport(
        id=report_id,
        name=display_name or _audit_name(source_filename),
        created_at=created_at or _now_iso(),
        input_type=input_type,
        status=AuditStatus.COMPLETED,
        score=overall_score(score_lookup),
        finding_count=len(findings),
        critical_count=sum(1 for finding in findings if finding.severity is Severity.CRITICAL),
        summary=analysis.summary,
        source_label=source_label or source_filename,
        viewport=_viewport_label(viewport, image),
        image_url=image_url,
        provider=f"{analysis.provider_name} ({analysis.model})",
        prompt_version=analysis.prompt_version,
        category_scores=scores,
        findings=findings,
        accessibility=accessibility,
    )
