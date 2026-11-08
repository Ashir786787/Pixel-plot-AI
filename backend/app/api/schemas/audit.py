"""Audit-level API schemas."""

from __future__ import annotations

from enum import Enum

from pydantic import Field

from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.design import CodeSuggestion, RedesignSpec
from app.api.schemas.finding import ApiModel, CategoryScore, Finding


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
