"""Contracts for the per-account AI assistant conversation."""

from __future__ import annotations

from enum import Enum

from pydantic import Field

from app.api.schemas.finding import ApiModel


class ChatRole(str, Enum):
    USER = "user"
    ASSISTANT = "assistant"


class ChatMessage(ApiModel):
    id: str
    role: ChatRole
    content: str
    created_at: str
    audit_id: str | None = None


class ChatSendRequest(ApiModel):
    message: str = Field(min_length=1, max_length=4000)
    audit_id: str | None = Field(default=None, max_length=200)


class ChatTurn(ApiModel):
    """The stored user message plus the assistant reply it produced."""

    message: ChatMessage
    reply: ChatMessage


class ChatReplyContent(ApiModel):
    """Validated shape requested from a remote chat provider."""

    reply: str = Field(min_length=1, max_length=8000)
