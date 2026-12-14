"""Request contracts for competitor-page comparisons."""

from __future__ import annotations

from pydantic import Field

from app.api.schemas.finding import ApiModel


class CompetitorCaptureRequest(ApiModel):
    """Capture a public competitor page and compare it with an owned analysis.

    ``authorization_confirmed`` is an explicit acknowledgement that the target
    page is public and that the user is permitted to review it. The server
    refuses the request without it.
    """

    base_audit_id: str = Field(min_length=1, max_length=200)
    url: str = Field(min_length=8, max_length=2048)
    viewport: str = Field(default="", max_length=80)
    authorization_confirmed: bool = False
