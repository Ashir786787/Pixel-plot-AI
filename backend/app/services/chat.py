"""Per-account AI assistant replies.

The assistant answers questions about the user's own analyses. It reuses the
shared JSON chat transport for remote providers and ships a deterministic mock
implementation so the feature works fully offline. The mock is explicitly
labelled as offline output rather than imitating a live model.
"""

from __future__ import annotations

import json
from typing import Protocol

from pydantic import ValidationError

from app.api.schemas.audit import AuditReport
from app.api.schemas.chat import ChatMessage, ChatReplyContent
from app.core.config import Settings
from app.services.llm import JsonChatClient, VisionParseError, build_json_client
from app.services.prompts import CHAT_SYSTEM_PROMPT, build_chat_prompt

CONTEXT_FINDING_LIMIT = 8
CONTEXT_CHAR_LIMIT = 12_000
HISTORY_MESSAGE_LIMIT = 16


def report_context(report: AuditReport | None) -> dict | None:
    """Build the bounded, non-confidential context sent to the assistant."""
    if report is None:
        return None
    return {
        "id": report.id,
        "name": report.name,
        "source": report.source_label,
        "viewport": report.viewport,
        "score": report.score,
        "summary": report.summary,
        "findings": [
            {
                "title": finding.title,
                "category": finding.category.value,
                "severity": finding.severity.value,
                "evidence": finding.evidence,
                "recommendation": finding.recommendation,
                "priority": finding.priority,
            }
            for finding in report.findings[:CONTEXT_FINDING_LIMIT]
        ],
    }


def _history_text(history: list[ChatMessage]) -> str:
    lines = [
        f"{message.role.value}: {message.content.strip()}"
        for message in history[-HISTORY_MESSAGE_LIMIT:]
        if message.content.strip()
    ]
    return "\n".join(lines)[:CONTEXT_CHAR_LIMIT]


def _context_text(context: dict | None) -> str:
    if not context:
        return "none"
    return json.dumps(context, indent=2, ensure_ascii=True)[:CONTEXT_CHAR_LIMIT]


class ChatAssistant(Protocol):
    provider_name: str
    model: str

    async def reply(
        self,
        *,
        history: list[ChatMessage],
        message: str,
        context: dict | None,
    ) -> str: ...


class LLMChatAssistant:
    def __init__(self, client: JsonChatClient) -> None:
        self._client = client
        self.provider_name = f"{client.provider_name} assistant"
        self.model = client.model

    async def reply(
        self,
        *,
        history: list[ChatMessage],
        message: str,
        context: dict | None,
    ) -> str:
        payload = await self._client.complete_json(
            system_prompt=CHAT_SYSTEM_PROMPT,
            user_text=build_chat_prompt(
                _history_text(history),
                _context_text(context),
                message,
            ),
        )
        try:
            content = ChatReplyContent.model_validate(payload)
        except ValidationError as exc:
            details = "; ".join(
                f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
                for error in exc.errors()[:4]
            )
            raise VisionParseError(
                f"The model returned a chat reply that failed validation: {details}"
            ) from exc
        return content.reply.strip()


def _first_finding(context: dict) -> dict | None:
    findings = context.get("findings")
    if isinstance(findings, list) and findings and isinstance(findings[0], dict):
        return findings[0]
    return None


class MockChatAssistant:
    """Deterministic offline assistant used for development and tests."""

    provider_name = "Mock assistant (offline)"
    model = "deterministic-mock-v1"

    async def reply(
        self,
        *,
        history: list[ChatMessage],
        message: str,
        context: dict | None,
    ) -> str:
        del history
        lower = message.lower()
        parts = ["Offline assistant:"]

        if context:
            name = str(context.get("name") or "the open analysis")
            score = context.get("score")
            findings = context.get("findings")
            count = len(findings) if isinstance(findings, list) else 0
            parts.append(
                f'I can see “{name}”'
                + (f" (heuristic score {score}/100)" if isinstance(score, int) else "")
                + f" with {count} prioritised finding{'s' if count != 1 else ''} in context."
            )
            top = _first_finding(context)
            if top:
                parts.append(
                    f'The highest-priority item is “{top.get("title", "an issue")}” '
                    f'({top.get("severity", "unknown")}, {top.get("category", "uncategorised")}). '
                    f'Recommended next step: {top.get("recommendation", "review the finding in the report.")}'
                )
        else:
            parts.append(
                "Open an analysis report and use the assistant button there to include "
                "that report's findings as context."
            )

        if "access" in lower or "contrast" in lower or "wcag" in lower:
            parts.append(
                "Accessibility notes from a screenshot are visual concerns only. "
                "Verify contrast, focus order, and accessible names in a browser; "
                "nothing here proves WCAG compliance."
            )
        elif "code" in lower or "css" in lower or "react" in lower:
            parts.append(
                "Use the per-finding code suggestion on the report and adapt the class "
                "names to your components. Generated code is shown for review and is "
                "never executed automatically."
            )
        elif "priorit" in lower or "first" in lower or "start" in lower:
            parts.append(
                "Work through findings by heuristic priority, then re-run the audit to "
                "confirm the change. Priority is advisory, not a measured impact result."
            )
        else:
            parts.append(
                "Ask about a specific finding, the next fix to try, or how to verify a "
                "change. Guidance is based on the stored audit context, not measured "
                "user behaviour."
            )

        return " ".join(parts)


def build_chat_assistant(settings: Settings) -> ChatAssistant:
    if settings.vision_provider == "mock":
        return MockChatAssistant()
    return LLMChatAssistant(build_json_client(settings))
