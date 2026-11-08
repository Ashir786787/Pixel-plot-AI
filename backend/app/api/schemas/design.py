"""Schemas for redesign specifications and per-finding code suggestions."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field, field_validator

from app.api.schemas.finding import ApiModel


class RedesignToken(ApiModel):
    name: str = Field(min_length=2, max_length=80)
    value: str = Field(min_length=1, max_length=200)
    usage: str = Field(default="", max_length=300)


class RedesignChange(ApiModel):
    area: str = Field(min_length=2, max_length=160)
    issue: str = Field(min_length=2, max_length=800)
    change: str = Field(min_length=2, max_length=1200)
    css: str | None = Field(default=None, max_length=2000)


class RedesignContent(ApiModel):
    concept: str = Field(min_length=10, max_length=1500)
    rationale: str = Field(default="", max_length=2500)
    tokens: list[RedesignToken] = Field(default_factory=list, max_length=20)
    changes: list[RedesignChange] = Field(default_factory=list, max_length=20)
    component_notes: list[str] = Field(default_factory=list, max_length=15)
    steps: list[str] = Field(default_factory=list, max_length=15)

    @field_validator("tokens", "changes", mode="before")
    @classmethod
    def _only_objects(cls, value: Any) -> Any:
        if not isinstance(value, list):
            return []
        return [
            item for item in value if isinstance(item, dict) or isinstance(item, BaseModel)
        ]

    @field_validator("component_notes", "steps", mode="before")
    @classmethod
    def _text_list(cls, value: Any) -> Any:
        if isinstance(value, str):
            return [value]
        if not isinstance(value, list):
            return []
        return [
            str(item).strip()
            for item in value
            if isinstance(item, (str, int, float)) and str(item).strip()
        ]


class RedesignSpec(RedesignContent):
    generated_at: str
    provider: str
    model: str


class CodeSuggestionContent(ApiModel):
    summary: str = Field(min_length=5, max_length=1500)
    css: str | None = Field(default=None, max_length=5000)
    react: str | None = Field(default=None, max_length=7000)
    notes: list[str] = Field(default_factory=list, max_length=15)

    @field_validator("css", "react", mode="before")
    @classmethod
    def _join_code(cls, value: Any) -> Any:
        if isinstance(value, list):
            return "\n".join(str(item).rstrip() for item in value)
        return value

    @field_validator("notes", mode="before")
    @classmethod
    def _text_list(cls, value: Any) -> Any:
        if isinstance(value, str):
            return [value]
        if not isinstance(value, list):
            return []
        return [
            str(item).strip()
            for item in value
            if isinstance(item, (str, int, float)) and str(item).strip()
        ]


class CodeSuggestion(CodeSuggestionContent):
    finding_id: str
    generated_at: str
    provider: str
    model: str
