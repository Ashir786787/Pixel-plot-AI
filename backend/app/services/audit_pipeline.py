"""Shared analysis pipeline for screenshot uploads and URL captures.

Both the normal URL-capture route and competitor capture run the same steps:
call the vision provider, store the screenshot, build the validated report and
persist it. Keeping this in one service avoids two copies of the error mapping
and cleanup behaviour.
"""

from __future__ import annotations

import logging
import time
from pathlib import Path

from fastapi import HTTPException

from app.api.schemas.accessibility import AccessibilityAudit
from app.api.schemas.audit import AuditReport, InputType
from app.db.repository import Database
from app.services.audit import build_report
from app.services.image_processing import ProcessedImage
from app.services.llm import VisionError
from app.services.storage import delete_image, save_image
from app.services.vision import VisionProvider

logger = logging.getLogger(__name__)


async def analyse_and_persist(
    *,
    image: ProcessedImage,
    source_filename: str,
    source_label: str,
    input_type: InputType,
    viewport: str,
    upload_dir: Path,
    database: Database,
    provider: VisionProvider,
    owner_id: str | None = None,
    audit_name: str | None = None,
    accessibility: AccessibilityAudit | None = None,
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
            accessibility=accessibility,
        )
        database.save_report(report, filename, owner_id=owner_id)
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
