"""Pydantic models for audit findings and category results."""

from __future__ import annotations

import re
from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel


class ApiModel(BaseModel):
    """Base model that serializes to the camelCase contract used by the UI."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="ignore",
        str_strip_whitespace=True,
    )


class CategoryId(str, Enum):
    VISUAL_HIERARCHY = "visual-hierarchy"
    SPACING_ALIGNMENT = "spacing-alignment"
    TYPOGRAPHY_READABILITY = "typography-readability"
    CONSISTENCY = "consistency"
    ACCESSIBILITY = "accessibility"
    USABILITY_CONVERSION = "usability-conversion"


class Severity(str, Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class ReviewStatus(str, Enum):
    """Review/resolution state for a finding.

    `resolved` and `ignored` items are excluded from the dashboard's open
    finding counts; `acknowledged` is still considered open work.
    """

    OPEN = "open"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"
    IGNORED = "ignored"


CATEGORY_LABELS: dict[CategoryId, str] = {
    CategoryId.VISUAL_HIERARCHY: "Visual Hierarchy",
    CategoryId.SPACING_ALIGNMENT: "Spacing & Alignment",
    CategoryId.TYPOGRAPHY_READABILITY: "Typography & Readability",
    CategoryId.CONSISTENCY: "Consistency",
    CategoryId.ACCESSIBILITY: "Visible Accessibility",
    CategoryId.USABILITY_CONVERSION: "Usability & Conversion",
}

CATEGORY_ALIASES: dict[str, CategoryId] = {
    "visualhierarchy": CategoryId.VISUAL_HIERARCHY,
    "hierarchy": CategoryId.VISUAL_HIERARCHY,
    "spacingalignment": CategoryId.SPACING_ALIGNMENT,
    "spacing": CategoryId.SPACING_ALIGNMENT,
    "alignment": CategoryId.SPACING_ALIGNMENT,
    "typographyreadability": CategoryId.TYPOGRAPHY_READABILITY,
    "typography": CategoryId.TYPOGRAPHY_READABILITY,
    "readability": CategoryId.TYPOGRAPHY_READABILITY,
    "consistency": CategoryId.CONSISTENCY,
    "accessibility": CategoryId.ACCESSIBILITY,
    "visibleaccessibility": CategoryId.ACCESSIBILITY,
    "usabilityconversion": CategoryId.USABILITY_CONVERSION,
    "usability": CategoryId.USABILITY_CONVERSION,
    "conversion": CategoryId.USABILITY_CONVERSION,
}


def _alias_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


class Coordinates(ApiModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)

    @field_validator("x", "y", "width", "height", mode="before")
    @classmethod
    def _coerce_number(cls, value: Any) -> float:
        try:
            return float(value)
        except (TypeError, ValueError) as exc:
            raise ValueError("coordinate values must be numbers") from exc


class FindingBase(ApiModel):
    """A finding as returned by the model (without server-generated fields)."""

    title: str = Field(min_length=3, max_length=180)
    category: CategoryId
    severity: Severity
    evidence: str = Field(min_length=10, max_length=2000)
    impact: int = Field(ge=1, le=5)
    confidence: int = Field(ge=1, le=5)
    reach: int = Field(ge=1, le=5)
    recommendation: str = Field(min_length=10, max_length=2000)
    implementation: str | None = Field(default=None, max_length=2000)
    coordinates: Coordinates | None = None
    limitations: str | None = Field(default=None, max_length=2000)

    @field_validator("category", mode="before")
    @classmethod
    def _normalise_category(cls, value: Any) -> Any:
        if isinstance(value, CategoryId):
            return value
        if not isinstance(value, str):
            return value
        key = _alias_key(value)
        if key in CATEGORY_ALIASES:
            return CATEGORY_ALIASES[key]
        for category in CategoryId:
            if _alias_key(category.value) == key:
                return category
        raise ValueError(
            "category must be one of: "
            + ", ".join(category.value for category in CategoryId)
        )

    @field_validator("severity", mode="before")
    @classmethod
    def _normalise_severity(cls, value: Any) -> Any:
        if isinstance(value, Severity):
            return value
        if not isinstance(value, str):
            return value
        key = value.strip().lower()
        for severity in Severity:
            if severity.value.lower() == key:
                return severity
        raise ValueError("severity must be one of: Critical, High, Medium, Low")

    @field_validator("implementation", "limitations", mode="before")
    @classmethod
    def _join_text_lists(cls, value: Any) -> Any:
        if isinstance(value, list):
            return " ".join(str(item).strip() for item in value if str(item).strip())
        return value

    @field_validator("coordinates", mode="before")
    @classmethod
    def _drop_unreliable_coordinates(cls, value: Any) -> Any:
        """Coordinates are optional and routinely unreliable in model output.

        Invalid boxes are omitted rather than failing the entire audit.
        """
        if value is None or isinstance(value, Coordinates):
            return value
        if not isinstance(value, dict):
            return None
        try:
            box = {key: float(value[key]) for key in ("x", "y", "width", "height")}
        except (KeyError, TypeError, ValueError):
            return None
        if (
            not all(0 <= box[key] <= 1 for key in ("x", "y", "width", "height"))
            or box["width"] <= 0
            or box["height"] <= 0
            or box["x"] + box["width"] > 1.0001
            or box["y"] + box["height"] > 1.0001
        ):
            return None
        return box


class Finding(FindingBase):
    id: str
    priority: int = Field(ge=0, le=100)
    review_status: ReviewStatus = ReviewStatus.OPEN
    review_note: str | None = Field(default=None, max_length=1000)
    reviewed_at: str | None = None


class FindingReviewUpdate(ApiModel):
    """Body for `PATCH /api/findings/{finding_id}`."""

    status: ReviewStatus
    note: str | None = Field(default=None, max_length=1000)


class CategoryScore(ApiModel):
    category: CategoryId
    label: str
    score: int = Field(ge=0, le=100)
    finding_count: int = Field(ge=0)


class VisionResponse(ApiModel):
    """Validated shape of the model's JSON response."""

    summary: str = Field(default="", max_length=3000)
    findings: list[FindingBase] = Field(default_factory=list, max_length=40)
