"""Shared FastAPI dependencies."""

from __future__ import annotations

from fastapi import Request

from app.core.config import Settings
from app.db.repository import Database
from app.services.assistant import DesignAssistant, build_design_assistant
from app.services.url_capture import UrlCapturer, build_url_capturer
from app.services.vision import VisionProvider, build_vision_provider


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_database(request: Request) -> Database:
    return request.app.state.database


def get_vision_provider(request: Request) -> VisionProvider:
    override = getattr(request.app.state, "vision_provider_override", None)
    if override is not None:
        return override
    return build_vision_provider(request.app.state.settings)


def get_url_capturer(request: Request) -> UrlCapturer:
    override = getattr(request.app.state, "url_capturer_override", None)
    if override is not None:
        return override
    return build_url_capturer(request.app.state.settings)


def get_design_assistant(request: Request) -> DesignAssistant:
    override = getattr(request.app.state, "design_assistant_override", None)
    if override is not None:
        return override
    return build_design_assistant(request.app.state.settings)
