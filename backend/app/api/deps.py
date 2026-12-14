"""Shared FastAPI dependencies."""

from __future__ import annotations

from fastapi import Depends, HTTPException, Request, Response

from app.api.schemas.auth import UserRole, UserSummary
from app.core.config import Settings
from app.db.repository import Database
from app.services.auth import (
    SESSION_COOKIE,
    SESSION_TTL_SECONDS,
    hash_session_token,
    new_session_token,
    session_expiry_iso,
)
from app.services.assistant import DesignAssistant, build_design_assistant
from app.services.chat import ChatAssistant, build_chat_assistant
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


def get_chat_assistant(request: Request) -> ChatAssistant:
    override = getattr(request.app.state, "chat_assistant_override", None)
    if override is not None:
        return override
    return build_chat_assistant(request.app.state.settings)


def get_optional_user(
    request: Request,
    database: Database = Depends(get_database),
) -> UserSummary | None:
    """Resolve the signed-in user from the opaque session cookie, if any."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    return database.get_user_by_session(hash_session_token(token))


def get_current_user(
    user: UserSummary | None = Depends(get_optional_user),
) -> UserSummary:
    if user is None:
        raise HTTPException(status_code=401, detail="Sign in to continue.")
    return user


def require_admin(user: UserSummary = Depends(get_current_user)) -> UserSummary:
    if user.role != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access is required.")
    return user


def owner_scope(user: UserSummary) -> str | None:
    """Return the ownership filter for a user.

    Admins see the whole workspace (``None``); members only see their own
    analyses. Keeping this in one place prevents routes from drifting apart.
    """
    return None if user.role == UserRole.ADMIN else user.id


def issue_session(
    response: Response,
    database: Database,
    *,
    user_id: str,
    settings: Settings,
) -> str:
    """Create a session row and set the HttpOnly cookie. Returns expiry."""
    token = new_session_token()
    expires_at = session_expiry_iso()
    database.create_session(
        token_hash=hash_session_token(token),
        user_id=user_id,
        expires_at=expires_at,
    )
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        path="/",
    )
    return expires_at


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/")
