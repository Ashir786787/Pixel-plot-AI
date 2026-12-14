"""Application factory.

Kept separate from `main.py` so tests can create isolated apps with temporary
databases and upload directories without touching the development database.
"""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import audits, auth, chat, competitors, findings, health, uploads, users
from app.core.config import Settings, settings as default_settings
from app.db.repository import Database
from app.services.assistant import DesignAssistant
from app.services.chat import ChatAssistant
from app.services.url_capture import UrlCapturer
from app.services.vision import VisionProvider

logger = logging.getLogger(__name__)


def create_app(
    *,
    settings_override: Settings | None = None,
    database_path: Path | None = None,
    upload_dir: Path | None = None,
    vision_provider: VisionProvider | None = None,
    url_capturer: UrlCapturer | None = None,
    design_assistant: DesignAssistant | None = None,
    chat_assistant: ChatAssistant | None = None,
) -> FastAPI:
    app_settings = settings_override or default_settings
    app = FastAPI(
        title=app_settings.app_name,
        version=app_settings.version,
        description="AI-powered UI/UX intelligence auditor API.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_origin_regex=app_settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    resolved_upload_dir = Path(upload_dir or app_settings.upload_dir)
    resolved_upload_dir.mkdir(parents=True, exist_ok=True)

    database = Database(Path(database_path or app_settings.database_file))
    database.initialise()

    app.state.settings = app_settings
    app.state.database = database
    app.state.upload_dir = resolved_upload_dir
    app.state.vision_provider_override = vision_provider
    app.state.url_capturer_override = url_capturer
    app.state.design_assistant_override = design_assistant
    app.state.chat_assistant_override = chat_assistant

    app.include_router(health.router, prefix="/api", tags=["health"])
    # Conventional probe path for hosts and uptime checks. Kept out of the
    # OpenAPI schema because /api/health is the documented endpoint.
    app.add_api_route(
        "/health",
        health.health,
        methods=["GET"],
        include_in_schema=False,
        tags=["health"],
    )
    app.include_router(auth.router, prefix="/api", tags=["auth"])
    app.include_router(users.router, prefix="/api", tags=["users"])
    app.include_router(uploads.router, prefix="/api", tags=["uploads"])
    app.include_router(audits.router, prefix="/api", tags=["audits"])
    app.include_router(competitors.router, prefix="/api", tags=["competitors"])
    app.include_router(findings.router, prefix="/api", tags=["findings"])
    app.include_router(chat.router, prefix="/api", tags=["chat"])

    logger.info(
        "PixelPilot API ready (provider=%s, model=%s, database=%s)",
        app_settings.vision_provider,
        app_settings.vision_model,
        database.path,
    )
    return app
