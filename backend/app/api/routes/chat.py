"""Per-account AI assistant conversation endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.api.deps import (
    get_chat_assistant,
    get_current_user,
    get_database,
    owner_scope,
)
from app.api.schemas.auth import UserSummary
from app.api.schemas.chat import ChatMessage, ChatRole, ChatSendRequest, ChatTurn
from app.db.repository import Database
from app.services.chat import ChatAssistant, report_context
from app.services.llm import VisionError

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["chat"])


def _provider_error(exc: VisionError) -> HTTPException:
    headers = {"Retry-After": str(exc.retry_after)} if exc.retry_after else None
    return HTTPException(
        status_code=exc.status_code,
        detail=exc.message,
        headers=headers,
    )


@router.get("/messages", response_model=list[ChatMessage])
def list_messages(
    limit: int = Query(200, ge=1, le=500),
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> list[ChatMessage]:
    return database.list_chat_messages(user.id, limit=limit)


@router.post("/messages", response_model=ChatTurn, status_code=201)
async def send_message(
    payload: ChatSendRequest,
    database: Database = Depends(get_database),
    assistant: ChatAssistant = Depends(get_chat_assistant),
    user: UserSummary = Depends(get_current_user),
) -> ChatTurn:
    report = None
    if payload.audit_id:
        # Members can only attach their own analyses; admins may use the
        # workspace. An unknown or foreign id is treated as not found.
        report = database.get_report(payload.audit_id, owner_id=owner_scope(user))
        if report is None:
            raise HTTPException(status_code=404, detail="Audit not found.")

    history = database.list_chat_messages(user.id, limit=50)
    try:
        reply_text = await assistant.reply(
            history=history,
            message=payload.message,
            context=report_context(report),
        )
    except VisionError as exc:
        logger.warning(
            "Chat reply failed for %s using %s: %s",
            user.id,
            assistant.provider_name,
            exc.message,
        )
        raise _provider_error(exc) from exc

    reply_text = reply_text.strip()
    if not reply_text:
        raise HTTPException(
            status_code=502,
            detail="The assistant returned an empty reply. Try again.",
        )

    # Persist only after a successful reply so a failed request can be retried
    # without leaving a duplicate user turn in the transcript.
    message = database.append_chat_message(
        user_id=user.id,
        role=ChatRole.USER,
        content=payload.message,
        audit_id=payload.audit_id,
    )
    reply = database.append_chat_message(
        user_id=user.id,
        role=ChatRole.ASSISTANT,
        content=reply_text,
        audit_id=payload.audit_id,
    )
    return ChatTurn(message=message, reply=reply)


@router.delete("/messages", status_code=204)
def clear_messages(
    database: Database = Depends(get_database),
    user: UserSummary = Depends(get_current_user),
) -> Response:
    database.clear_chat_messages(user.id)
    return Response(status_code=204)
