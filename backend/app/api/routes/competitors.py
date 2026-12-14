"""Capture a public competitor page and compare it with an owned analysis.

Competitor pages go through exactly the same guarded capture and validated
vision pipeline as a normal URL analysis. The only additions are an explicit
authorization confirmation and a name prefix so the captured page is easy to
recognise in history.
"""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Request

from app.api.deps import (
    get_current_user,
    get_database,
    get_settings,
    get_url_capturer,
    get_vision_provider,
    owner_scope,
)
from app.api.schemas.audit import AuditComparison, AuditStatus, InputType
from app.api.schemas.auth import UserSummary
from app.api.schemas.competitor import CompetitorCaptureRequest
from app.core.config import Settings
from app.db.repository import Database
from app.services.audit_pipeline import analyse_and_persist
from app.services.comparison import build_comparison
from app.services.image_processing import ImageValidationError, process_image
from app.services.url_capture import (
    UrlCaptureError,
    UrlCaptureTimeoutError,
    UrlCaptureUnavailableError,
    UrlCapturer,
    suggested_filename,
    suggested_page_name,
)
from app.services.url_guard import UrlValidationError
from app.services.vision import VisionProvider

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/competitors", tags=["competitors"])

COMPETITOR_NAME_PREFIX = "Competitor · "


@router.post("/capture", response_model=AuditComparison, status_code=201)
async def capture_competitor(
    payload: CompetitorCaptureRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
    provider: VisionProvider = Depends(get_vision_provider),
    capturer: UrlCapturer = Depends(get_url_capturer),
    user: UserSummary = Depends(get_current_user),
) -> AuditComparison:
    """Capture one public page and return its comparison with the base audit."""
    if not payload.authorization_confirmed:
        raise HTTPException(
            status_code=400,
            detail=(
                "Confirm that the competitor page is public and that you are "
                "permitted to review it before capturing."
            ),
        )

    if not settings.url_capture_enabled:
        raise HTTPException(
            status_code=503,
            detail=(
                "URL capture is disabled on this server. Compare against a saved "
                "analysis instead."
            ),
        )

    scope = owner_scope(user)
    base = database.get_report(payload.base_audit_id, owner_id=scope)
    if base is None:
        raise HTTPException(status_code=404, detail="Your base analysis was not found.")
    if base.status is not AuditStatus.COMPLETED:
        raise HTTPException(
            status_code=400,
            detail="Complete your own analysis before comparing a competitor page.",
        )

    try:
        captured = await capturer.capture(payload.url, payload.viewport)
    except UrlValidationError as exc:
        raise HTTPException(status_code=400, detail=exc.message) from exc
    except UrlCaptureUnavailableError as exc:
        raise HTTPException(status_code=503, detail=exc.message) from exc
    except UrlCaptureTimeoutError as exc:
        raise HTTPException(status_code=504, detail=exc.message) from exc
    except UrlCaptureError as exc:
        raise HTTPException(status_code=502, detail=exc.message) from exc

    filename = suggested_filename(captured.final_url)
    try:
        image = process_image(
            captured.data,
            filename,
            max_bytes=settings.max_upload_bytes,
            max_pixels=settings.max_image_pixels,
            max_dimension=settings.max_image_dimension,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    page_name = suggested_page_name(captured.title, captured.final_url)
    competitor = await analyse_and_persist(
        image=image,
        source_filename=filename,
        source_label=captured.final_url[:500],
        input_type=InputType.URL,
        viewport=payload.viewport or f"{captured.width} x {captured.height}",
        upload_dir=request.app.state.upload_dir,
        database=database,
        provider=provider,
        owner_id=user.id,
        audit_name=(COMPETITOR_NAME_PREFIX + page_name)[:90],
        accessibility=captured.accessibility,
    )

    logger.info(
        "Competitor capture %s compared with base %s for %s",
        competitor.id,
        base.id,
        user.id,
    )
    return build_comparison(base, competitor)
