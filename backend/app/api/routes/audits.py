"""Audit upload, URL capture, retrieval, listing and deletion endpoints."""

from __future__ import annotations

import logging
import re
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

from app.api.deps import (
    get_current_user,
    get_database,
    get_design_assistant,
    get_settings,
    get_url_capturer,
    get_vision_provider,
    owner_scope,
)
from app.api.schemas.audit import (
    AuditComparison,
    AuditReport,
    AuditSummary,
    DashboardSummary,
    InputType,
    UrlCaptureRequest,
)
from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.auth import UserSummary
from app.api.schemas.design import CodeSuggestion, RedesignSpec
from app.core.config import Settings
from app.db.repository import Database
from app.services.assistant import DesignAssistant
from app.services.audit_pipeline import analyse_and_persist
from app.services.comparison import build_comparison
from app.services.image_processing import (
    ALLOWED_MIME_TYPES,
    ImageValidationError,
    process_image,
    safe_filename,
)
from app.services.llm import ImagePayload, VisionError
from app.services.report_export import build_report_pdf
from app.services.storage import delete_image, read_image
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
router = APIRouter(prefix="/audits", tags=["audits"])


def _require_audit(
    database: Database, audit_id: str, owner_id: str | None = None
) -> AuditReport:
    report = database.get_report(audit_id, owner_id=owner_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Audit not found.")
    return report


def _load_image_payload(
    request: Request,
    database: Database,
    audit_id: str,
) -> ImagePayload:
    filename = database.get_image_filename(audit_id)
    stored = read_image(filename, request.app.state.upload_dir) if filename else None
    if stored is None:
        raise HTTPException(
            status_code=409,
            detail=(
                "The stored screenshot for this audit is missing, so the "
                "image-based request cannot run. Re-run the audit."
            ),
        )
    data, mime_type = stored
    return ImagePayload(data=data, mime_type=mime_type)


def _provider_error(exc: VisionError) -> HTTPException:
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    return HTTPException(
        status_code=exc.status_code,
        detail=exc.message,
        headers=headers,
    )


def _download_name(report: AuditReport) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", report.name.lower()).strip("-")
    return (slug or "pixelpilot-report")[:60] + ".pdf"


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
    user: UserSummary = Depends(get_current_user),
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

    return await analyse_and_persist(
        image=image,
        source_filename=display_name,
        source_label=display_name,
        input_type=InputType.SCREENSHOT,
        viewport=viewport,
        upload_dir=request.app.state.upload_dir,
        database=database,
        provider=provider,
        owner_id=user.id,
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
    user: UserSummary = Depends(get_current_user),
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

    return await analyse_and_persist(
        image=image,
        source_filename=filename,
        source_label=captured.final_url[:500],
        input_type=InputType.URL,
        viewport=payload.viewport or f"{captured.width} x {captured.height}",
        upload_dir=request.app.state.upload_dir,
        database=database,
        provider=provider,
        owner_id=user.id,
        audit_name=suggested_page_name(captured.title, captured.final_url),
        accessibility=captured.accessibility,
    )


@router.get("/summary", response_model=DashboardSummary)
def audit_summary(
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> DashboardSummary:
    return database.dashboard_summary(owner_id=owner_scope(user))


@router.get("/compare", response_model=AuditComparison)
def compare_audits(
    base: str = Query(..., min_length=1, max_length=200),
    target: str = Query(..., min_length=1, max_length=200),
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> AuditComparison:
    """Compare two stored audits without changing either report."""
    if base == target:
        raise HTTPException(status_code=400, detail="Choose two different analyses to compare.")
    scope = owner_scope(user)
    base_report = _require_audit(database, base, scope)
    target_report = _require_audit(database, target, scope)
    return build_comparison(base_report, target_report)


@router.get("", response_model=list[AuditSummary])
def list_audits(
    limit: int = Query(100, ge=1, le=500),
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> list[AuditSummary]:
    return database.list_summaries(limit=limit, owner_id=owner_scope(user))


@router.get("/{audit_id}", response_model=AuditReport, response_model_exclude_none=True)
def get_audit(
    audit_id: str,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> AuditReport:
    return _require_audit(database, audit_id, owner_scope(user))


@router.post(
    "/{audit_id}/redesign",
    response_model=RedesignSpec,
    response_model_exclude_none=True,
)
async def generate_redesign(
    audit_id: str,
    request: Request,
    database: Database = Depends(get_database),
    assistant: DesignAssistant = Depends(get_design_assistant),
    user: UserSummary = Depends(get_current_user),
) -> RedesignSpec:
    report = _require_audit(database, audit_id, owner_scope(user))
    image = _load_image_payload(request, database, audit_id)
    try:
        redesign = await assistant.generate_redesign(image, report)
    except VisionError as exc:
        logger.warning(
            "Redesign generation failed for %s using %s: %s",
            audit_id,
            assistant.provider_name,
            exc.message,
        )
        raise _provider_error(exc) from exc

    if not database.save_redesign(audit_id, redesign):
        raise HTTPException(status_code=404, detail="Audit not found.")
    return redesign


@router.post(
    "/{audit_id}/findings/{finding_id}/code",
    response_model=CodeSuggestion,
    response_model_exclude_none=True,
)
async def generate_code_suggestion(
    audit_id: str,
    finding_id: str,
    request: Request,
    database: Database = Depends(get_database),
    assistant: DesignAssistant = Depends(get_design_assistant),
    user: UserSummary = Depends(get_current_user),
) -> CodeSuggestion:
    report = _require_audit(database, audit_id, owner_scope(user))
    finding = next((item for item in report.findings if item.id == finding_id), None)
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found for this audit.")

    image = _load_image_payload(request, database, audit_id)
    try:
        suggestion = await assistant.generate_code_fix(image, report, finding)
    except VisionError as exc:
        logger.warning(
            "Code suggestion failed for %s/%s using %s: %s",
            audit_id,
            finding_id,
            assistant.provider_name,
            exc.message,
        )
        raise _provider_error(exc) from exc

    if not database.save_code_suggestion(audit_id, suggestion):
        raise HTTPException(status_code=404, detail="Audit not found.")
    return suggestion


@router.get("/{audit_id}/export")
def export_report(
    audit_id: str,
    request: Request,
    settings: Settings = Depends(get_settings),
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> Response:
    if not settings.pdf_ready:
        raise HTTPException(
            status_code=503,
            detail="PDF export is not available because ReportLab is not installed.",
        )

    report = _require_audit(database, audit_id, owner_scope(user))
    filename = database.get_image_filename(audit_id)
    image = read_image(filename, request.app.state.upload_dir) if filename else None

    try:
        payload = build_report_pdf(report, image=image)
    except Exception as exc:
        logger.exception("PDF export failed for %s", audit_id)
        raise HTTPException(
            status_code=502,
            detail="The PDF report could not be generated. Try again.",
        ) from exc

    return Response(
        content=payload,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{_download_name(report)}"',
        },
    )


@router.delete("/{audit_id}", status_code=204)
def delete_audit(
    audit_id: str,
    request: Request,
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> Response:
    image_filename = database.delete_report(audit_id, owner_scope(user))
    if image_filename is None:
        raise HTTPException(status_code=404, detail="Audit not found.")

    if image_filename:
        delete_image(image_filename, request.app.state.upload_dir)
    return Response(status_code=204)
