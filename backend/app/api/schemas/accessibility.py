"""Schemas for automated, browser-derived accessibility checks."""

from __future__ import annotations

from pydantic import Field

from app.api.schemas.finding import ApiModel


class AccessibilityNode(ApiModel):
    target: str = Field(default="", max_length=600)
    html: str = Field(default="", max_length=600)
    summary: str | None = Field(default=None, max_length=800)


class AccessibilityViolation(ApiModel):
    id: str = Field(min_length=1, max_length=120)
    impact: str = Field(default="minor", max_length=20)
    help: str = Field(default="", max_length=400)
    description: str = Field(default="", max_length=1200)
    help_url: str = Field(default="", max_length=500)
    wcag: list[str] = Field(default_factory=list, max_length=20)
    node_count: int = Field(default=0, ge=0)
    nodes: list[AccessibilityNode] = Field(default_factory=list, max_length=10)


class AccessibilityAudit(ApiModel):
    """Normalised axe-core result attached to a URL audit.

    `status` is `complete` when axe ran successfully and `unavailable` when the
    page blocked injection or the scan failed. Automated checks cover only a
    subset of accessibility requirements and do not replace manual testing.
    """

    engine: str = "axe-core"
    status: str = Field(default="complete", max_length=20)
    score: int | None = Field(default=None, ge=0, le=100)
    violation_count: int = Field(default=0, ge=0)
    node_count: int = Field(default=0, ge=0)
    critical_count: int = Field(default=0, ge=0)
    serious_count: int = Field(default=0, ge=0)
    moderate_count: int = Field(default=0, ge=0)
    minor_count: int = Field(default=0, ge=0)
    violations: list[AccessibilityViolation] = Field(default_factory=list, max_length=50)
    error: str | None = Field(default=None, max_length=500)
