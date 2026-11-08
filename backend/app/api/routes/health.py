from fastapi import APIRouter, Depends

from app.api.deps import get_settings
from app.core.config import Settings

router = APIRouter()


@router.get("/health")
def health(settings: Settings = Depends(get_settings)) -> dict[str, str | bool]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.version,
        "environment": settings.environment,
        "visionProvider": settings.vision_provider,
        "visionModel": settings.vision_model,
        "visionReady": settings.vision_ready,
        "urlCaptureEnabled": settings.url_capture_enabled,
        "urlCaptureReady": settings.url_capture_ready,
        "accessibilityEnabled": settings.url_accessibility_enabled,
        "accessibilityReady": settings.accessibility_ready,
        "pdfReady": settings.pdf_ready,
    }
