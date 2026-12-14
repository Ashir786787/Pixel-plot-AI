"""Audit-level API schemas."""

from __future__ import annotations

from enum import Enum

from pydantic import Field

from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.design import CodeSuggestion, RedesignSpec
from app.api.schemas.finding import (
    ApiModel,
    CategoryId,
    CategoryScore,
    Finding,
    ReviewStatus,
    Severity,
)


class AuditStatus(str, Enum):
    COMPLETED = "completed"
    PROCESSING = "processing"
    FAILED = "failed"


class InputType(str, Enum):
    SCREENSHOT = "screenshot"
    URL = "url"


class AuditSummary(ApiModel):
    id: str
    name: str
    created_at: str
    input_type: InputType
    status: AuditStatus
    score: int = Field(ge=0, le=100)
    finding_count: int = Field(ge=0)
    critical_count: int = Field(ge=0)


class AuditReport(AuditSummary):
    summary: str = ""
    source_label: str
    viewport: str
    image_url: str
    provider: str
    prompt_version: str
    category_scores: list[CategoryScore]
    findings: list[Finding]
    accessibility: AccessibilityAudit | None = None
    redesign: RedesignSpec | None = None
    code_suggestions: list[CodeSuggestion] = Field(default_factory=list)


class UrlCaptureRequest(ApiModel):
    url: str = Field(min_length=8, max_length=2048)
    viewport: str = Field(default="", max_length=80)


class DashboardSummary(ApiModel):
    total_audits: int = Field(ge=0)
    average_score: int = Field(ge=0, le=100)
    open_findings: int = Field(ge=0)
    critical_findings: int = Field(ge=0)


class ComparisonEnd(ApiModel):
    """The stable summary shown for either side of a comparison."""

    id: str
    name: str
    created_at: str
    status: AuditStatus
    score: int
    finding_count: int
    critical_count: int


class CategoryDelta(ApiModel):
    category: CategoryId
    label: str
    base_score: int
    target_score: int
    delta: int
    base_finding_count: int
    target_finding_count: int


class ComparisonFinding(ApiModel):
    """A finding present on only one side of a comparison."""

    title: str
    category: CategoryId
    severity: Severity
    priority: int
    review_status: ReviewStatus = ReviewStatus.OPEN


class AuditComparison(ApiModel):
    """A transparent, heuristic comparison of two stored audits.

    Findings are matched by normalized title and category because audit and
    finding IDs are unique per run. Differences in analyzer conditions are
    reported in ``notes`` rather than hidden.
    """

    base: ComparisonEnd
    target: ComparisonEnd
    score_delta: int
    finding_delta: int
    critical_delta: int
    persistent_count: int
    added_findings: list[ComparisonFinding] = Field(default_factory=list)
    resolved_findings: list[ComparisonFinding] = Field(default_factory=list)
    category_deltas: list[CategoryDelta] = Field(default_factory=list)
    comparable: bool
    notes: list[str] = Field(default_factory=list)
