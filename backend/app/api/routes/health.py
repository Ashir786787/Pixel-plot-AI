from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_optional_user, get_settings
from app.api.schemas.auth import UserRole, UserSummary
from app.core.config import Settings

router = APIRouter()


@router.get("/health")
def health(
    settings: Settings = Depends(get_settings),
    user: UserSummary | None = Depends(get_optional_user),
) -> dict[str, str | bool]:
    """Service status.

    Capability flags are public so the UI can show honest availability. The
    configured provider and model are confidential workspace details and are
    returned only to a signed-in admin.
    """
    payload: dict[str, str | bool] = {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.version,
        "environment": settings.environment,
        "urlCaptureEnabled": settings.url_capture_enabled,
        "urlCaptureReady": settings.url_capture_ready,
        "accessibilityEnabled": settings.url_accessibility_enabled,
        "accessibilityReady": settings.accessibility_ready,
        "pdfReady": settings.pdf_ready,
    }
    if user is not None and user.role == UserRole.ADMIN:
        payload.update(
            {
                "visionProvider": settings.vision_provider,
                "visionModel": settings.vision_model,
                "visionReady": settings.vision_ready,
            }
        )
    return payload
