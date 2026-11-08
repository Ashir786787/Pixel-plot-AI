"""Provider-agnostic JSON chat clients for Groq and Google Gemini.

Vision analysis, redesign specifications, and code suggestions all need the same
basic capability: send a system prompt, a user prompt, and optionally an image,
then receive a single JSON object. Keeping that transport here means each
feature uses identical timeout, rate-limit, and malformed-output handling.
"""

from __future__ import annotations

import base64
import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Protocol

import httpx

from app.core.config import Settings

logger = logging.getLogger(__name__)

GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)


class VisionError(Exception):
    status_code = 502

    def __init__(self, message: str, *, retry_after: int | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.retry_after = retry_after


class VisionConfigurationError(VisionError):
    status_code = 503


class VisionTimeoutError(VisionError):
    status_code = 504


class VisionRateLimitError(VisionError):
    status_code = 503


class VisionProviderError(VisionError):
    status_code = 502


class VisionParseError(VisionError):
    status_code = 502


@dataclass(frozen=True)
class ImagePayload:
    data: bytes
    mime_type: str


class JsonChatClient(Protocol):
    provider_name: str
    model: str

    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_text: str,
        image: ImagePayload | None = None,
    ) -> dict[str, Any]: ...


def _extract_json_object(content: str) -> dict[str, Any]:
    """Extract the JSON object from a model response, tolerating fences."""
    text = content.strip()
    if not text:
        raise VisionParseError("The model returned an empty response.")

    fenced = re.search(r"```(?:json)?\s*(.*?)\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise VisionParseError(
            "The model did not return a JSON object. Try the request again."
        )

    try:
        parsed = json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise VisionParseError(
            f"The model returned malformed JSON (line {exc.lineno}). Try again."
        ) from exc

    if not isinstance(parsed, dict):
        raise VisionParseError("The model returned JSON that is not an object.")
    return parsed


def _error_detail(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        return response.text[:300]
    if isinstance(body, dict):
        error = body.get("error")
        if isinstance(error, dict):
            message = error.get("message")
            if isinstance(message, str):
                return message[:300]
        if isinstance(error, str):
            return error[:300]
    return response.text[:300]


def _raise_for_provider_status(response: httpx.Response, *, label: str) -> None:
    if response.status_code < 400:
        return

    detail = _error_detail(response)
    if response.status_code in {401, 403}:
        raise VisionConfigurationError(
            f"The {label} rejected the API key. Check the provider key in backend/.env."
        )
    if response.status_code == 400 and "api key" in detail.lower():
        raise VisionConfigurationError(
            f"The {label} rejected the API key. Check the provider key in backend/.env."
        )
    if response.status_code == 429:
        retry_after = response.headers.get("retry-after")
        raise VisionRateLimitError(
            f"The {label} rate limit was reached. Wait a moment and retry.",
            retry_after=int(retry_after) if retry_after and retry_after.isdigit() else 30,
        )
    if response.status_code >= 500:
        raise VisionProviderError(
            f"The {label} is temporarily unavailable. Try again shortly."
        )

    message = f"The {label} rejected the request (HTTP {response.status_code})."
    if detail:
        message = f"{message} {detail}"
    raise VisionProviderError(message)


class GroqJsonClient:
    provider_name = "Groq"

    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        timeout_seconds: float = 75.0,
        max_completion_tokens: int = 4096,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not api_key:
            raise VisionConfigurationError(
                "GROQ_API_KEY is not configured. Set it in backend/.env or use "
                "VISION_PROVIDER=mock for offline development."
            )
        self._api_key = api_key
        self.model = model
        self._timeout = timeout_seconds
        self._max_tokens = max_completion_tokens
        self._client = client

    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_text: str,
        image: ImagePayload | None = None,
    ) -> dict[str, Any]:
        content: list[dict[str, Any]] = [{"type": "text", "text": user_text}]
        if image is not None:
            encoded = base64.b64encode(image.data).decode("ascii")
            content.append(
                {
                    "type": "image_url",
                    "image_url": {
                        "url": f"data:{image.mime_type};base64,{encoded}",
                    },
                }
            )

        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": content},
            ],
            "temperature": 0.2,
            "max_completion_tokens": self._max_tokens,
            "top_p": 1,
            "stream": False,
            "response_format": {"type": "json_object"},
        }
        headers = {
            "Authorization": f"Bearer {self._api_key}",
            "Content-Type": "application/json",
        }

        try:
            if self._client is not None:
                response = await self._client.post(GROQ_ENDPOINT, json=payload, headers=headers)
            else:
                async with httpx.AsyncClient(timeout=httpx.Timeout(self._timeout)) as client:
                    response = await client.post(GROQ_ENDPOINT, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise VisionTimeoutError(
                "The model took too long to respond. Try again with a smaller screenshot."
            ) from exc
        except httpx.HTTPError as exc:
            logger.warning("Groq request failed: %s", exc)
            raise VisionProviderError(
                "Could not reach the vision provider. Check the backend network connection."
            ) from exc

        _raise_for_provider_status(response, label="Groq")

        try:
            body = response.json()
            raw = body["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise VisionParseError(
                "The vision provider returned an unexpected response shape."
            ) from exc
        if not isinstance(raw, str) or not raw.strip():
            raise VisionParseError("The vision provider returned empty content.")
        return _extract_json_object(raw)


class GeminiJsonClient:
    provider_name = "Google Gemini"

    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        timeout_seconds: float = 75.0,
        max_completion_tokens: int = 4096,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        if not api_key:
            raise VisionConfigurationError(
                "GEMINI_API_KEY is not configured. Set it in backend/.env or use "
                "VISION_PROVIDER=mock for offline development."
            )
        self._api_key = api_key
        self.model = model
        self._timeout = timeout_seconds
        self._max_tokens = max_completion_tokens
        self._client = client

    async def complete_json(
        self,
        *,
        system_prompt: str,
        user_text: str,
        image: ImagePayload | None = None,
    ) -> dict[str, Any]:
        parts: list[dict[str, Any]] = [{"text": user_text}]
        if image is not None:
            parts.append(
                {
                    "inlineData": {
                        "mimeType": image.mime_type,
                        "data": base64.b64encode(image.data).decode("ascii"),
                    }
                }
            )

        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": self._max_tokens,
                "responseMimeType": "application/json",
            },
        }
        headers = {
            "x-goog-api-key": self._api_key,
            "Content-Type": "application/json",
        }
        url = GEMINI_ENDPOINT.format(model=self.model)

        try:
            if self._client is not None:
                response = await self._client.post(url, json=payload, headers=headers)
            else:
                async with httpx.AsyncClient(timeout=httpx.Timeout(self._timeout)) as client:
                    response = await client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise VisionTimeoutError(
                "The Gemini model took too long to respond. Try again with a smaller screenshot."
            ) from exc
        except httpx.HTTPError as exc:
            logger.warning("Gemini request failed: %s", exc)
            raise VisionProviderError(
                "Could not reach the Gemini API. Check the backend network connection."
            ) from exc

        _raise_for_provider_status(response, label="Gemini")

        try:
            body = response.json()
            candidates = body["candidates"]
            response_parts = candidates[0]["content"]["parts"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise VisionParseError(
                "The Gemini API returned an unexpected response shape."
            ) from exc

        raw = "".join(
            part.get("text", "")
            for part in response_parts
            if isinstance(part, dict) and isinstance(part.get("text"), str)
        )
        if not raw.strip():
            raise VisionParseError("The Gemini API returned empty content.")
        return _extract_json_object(raw)


def build_json_client(settings: Settings) -> JsonChatClient:
    provider = settings.vision_provider
    if provider == "groq":
        return GroqJsonClient(
            settings.groq_api_key,
            settings.groq_vision_model,
            timeout_seconds=settings.vision_timeout_seconds,
            max_completion_tokens=settings.max_completion_tokens,
        )
    if provider == "gemini":
        return GeminiJsonClient(
            settings.gemini_api_key,
            settings.gemini_vision_model,
            timeout_seconds=settings.vision_timeout_seconds,
            max_completion_tokens=settings.max_completion_tokens,
        )
    if provider == "mock":
        raise VisionConfigurationError(
            "The mock provider does not use a remote JSON client. "
            "Use MockDesignAssistant for offline requests."
        )
    raise VisionConfigurationError(
        f"Unknown VISION_PROVIDER {provider!r}. Use 'mock', 'groq', or 'gemini'."
    )
