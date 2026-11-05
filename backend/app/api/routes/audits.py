"""Audit upload, URL capture, retrieval, listing and deletion endpoints."""

from __future__ import annotations

import logging
import time
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
)

from app.api.deps import get_database, get_settings, get_url_capturer, get_vision_provider
from app.api.schemas.audit import (
    AuditReport,
    AuditSummary,
    DashboardSummary,
    InputType,
    UrlCaptureRequest,
)
from app.core.config import Settings
from app.db.repository import Database
from app.services.audit import build_report
from app.services.image_processing import (
    ALLOWED_MIME_TYPES,
    ImageValidationError,
    ProcessedImage,
    process_image,
    safe_filename,
)
from app.services.storage import delete_image, save_image
from app.services.url_capture import (
    UrlCaptureError,
    UrlCaptureTimeoutError,
    UrlCaptureUnavailableError,
    UrlCapturer,
    suggested_filename,
    suggested_page_name,
)
from app.services.url_guard import UrlValidationError
from app.services.vision import VisionError, VisionProvider

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/audits", tags=["audits"])


async def _analyse_and_persist(
    *,
    image: ProcessedImage,
    source_filename: str,
    source_label: str,
    input_type: InputType,
    viewport: str,
    request: Request,
    database: Database,
    provider: VisionProvider,
    audit_name: str | None = None,
) -> AuditReport:
    """Run the provider, store the screenshot, and persist the report."""
    started = time.perf_counter()
    try:
        analysis = await provider.analyze(image, viewport)
    except VisionError as exc:
        logger.warning(
            "Vision analysis failed for %s using %s: %s",
            source_label,
            provider.provider_name,
            exc.message,
        )
        headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
            headers=headers,
        ) from exc

    upload_dir: Path = request.app.state.upload_dir
    filename = save_image(image, upload_dir)
    try:
        report = build_report(
            analysis=analysis,
            image=image,
            source_filename=source_filename,
            viewport=viewport,
            image_url=f"/api/uploads/{filename}",
            input_type=input_type,
            display_name=audit_name,
            source_label=source_label,
        )
        database.save_report(report, filename)
    except Exception:
        delete_image(filename, upload_dir)
        logger.exception("Failed to persist audit for %s", source_label)
        raise

    logger.info(
        "Audit %s completed in %.2fs with %s findings (provider=%s, input=%s)",
        report.id,
        time.perf_counter() - started,
        report.finding_count,
        provider.provider_name,
        input_type.value,
    )
    return report


@router.post(
    "/upload",
    response_model=AuditReport,
    response_model_exclude_none=True,
    status_code=201,
)
async def upload_audit(
    request: Request,
    file: UploadFile = File(...),
    viewport: str = Form("", max_length=80),
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
    provider: VisionProvider = Depends(get_vision_provider),
) -> AuditReport:
    display_name = safe_filename(file.filename)
    content_type = (file.content_type or "").lower()
    if content_type and content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Only PNG and JPEG screenshots are supported.",
        )

    raw = await file.read(settings.max_upload_bytes + 1)
    try:
        image = process_image(
            raw,
            display_name,
            max_bytes=settings.max_upload_bytes,
            max_pixels=settings.max_image_pixels,
            max_dimension=settings.max_image_dimension,
        )
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    return await _analyse_and_persist(
        image=image,
        source_filename=display_name,
        source_label=display_name,
        input_type=InputType.SCREENSHOT,
        viewport=viewport,
        request=request,
        database=database,
        provider=provider,
    )


@router.post(
    "/url",
    response_model=AuditReport,
    response_model_exclude_none=True,
    status_code=201,
)
async def capture_audit(
    payload: UrlCaptureRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
    provider: VisionProvider = Depends(get_vision_provider),
    capturer: UrlCapturer = Depends(get_url_capturer),
) -> AuditReport:
    if not settings.url_capture_enabled:
        raise HTTPException(
            status_code=503,
            detail="URL capture is disabled on this server. Upload a screenshot instead.",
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

    return await _analyse_and_persist(
        image=image,
        source_filename=filename,
        source_label=captured.final_url[:500],
        input_type=InputType.URL,
        viewport=payload.viewport or f"{captured.width} x {captured.height}",
        request=request,
        database=database,
        provider=provider,
        audit_name=suggested_page_name(captured.title, captured.final_url),
    )


@router.get("/summary", response_model=DashboardSummary)
def audit_summary(database: Database = Depends(get_database)) -> DashboardSummary:
    return database.dashboard_summary()


@router.get("", response_model=list[AuditSummary])
def list_audits(
    limit: int = Query(100, ge=1, le=500),
    database: Database = Depends(get_database),
) -> list[AuditSummary]:
    return database.list_summaries(limit=limit)


@router.get("/{audit_id}", response_model=AuditReport, response_model_exclude_none=True)
def get_audit(
    audit_id: str,
    database: Database = Depends(get_database),
) -> AuditReport:
    report = database.get_report(audit_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Audit not found.")
    return report


@router.delete("/{audit_id}", status_code=204)
def delete_audit(
    audit_id: str,
    request: Request,
    database: Database = Depends(get_database),
) -> Response:
    image_filename = database.delete_report(audit_id)
    if image_filename is None:
        raise HTTPException(status_code=404, detail="Audit not found.")

    if image_filename:
        delete_image(image_filename, request.app.state.upload_dir)
    return Response(status_code=204)
