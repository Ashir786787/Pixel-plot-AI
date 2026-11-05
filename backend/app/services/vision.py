"""Vision provider adapters.

Provider calls live behind this interface so the rest of the application does
not depend on a specific vendor. `MockVisionProvider` makes the full product
usable offline; `GroqVisionProvider` calls Groq's OpenAI-compatible endpoint.
"""

from __future__ import annotations

import base64
import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Protocol

import httpx
from pydantic import ValidationError

from app.api.schemas.finding import CategoryId, FindingBase, Severity, VisionResponse
from app.core.config import Settings
from app.services.image_processing import ProcessedImage
from app.services.prompts import AUDIT_PROMPT_VERSION, SYSTEM_PROMPT, build_user_prompt

logger = logging.getLogger(__name__)

GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"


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
class VisionAnalysis:
    summary: str
    findings: list[FindingBase]
    provider_name: str
    model: str
    prompt_version: str = AUDIT_PROMPT_VERSION


class VisionProvider(Protocol):
    provider_name: str
    model: str

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis: ...


def _extract_json_object(content: str) -> dict[str, Any]:
    """Extract the JSON object from a model response, tolerating fences."""
    text = content.strip()
    if not text:
        raise VisionParseError("The vision provider returned an empty response.")

    fenced = re.search(r"```(?:json)?\s*(.*?)\s*```", text, flags=re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()

    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise VisionParseError(
            "The vision provider did not return a JSON object. Try the audit again."
        )

    try:
        parsed = json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise VisionParseError(
            f"The vision provider returned malformed JSON (line {exc.lineno}). "
            "Try the audit again."
        ) from exc

    if not isinstance(parsed, dict):
        raise VisionParseError("The vision provider returned JSON that is not an object.")
    return parsed


def _validate_response(payload: dict[str, Any]) -> VisionResponse:
    try:
        return VisionResponse.model_validate(payload)
    except ValidationError as exc:
        details = "; ".join(
            f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
            for error in exc.errors()[:5]
        )
        raise VisionParseError(
            f"The vision provider returned findings that failed validation: {details}"
        ) from exc


class MockVisionProvider:
    """Deterministic offline provider used for development, tests, and demos.

    The findings are intentionally generic UI observations. They exercise every
    category and severity level while remaining clearly labelled as mock output.
    """

    provider_name = "Mock vision (offline)"
    model = "deterministic-mock-v1"

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis:
        findings = [
            FindingBase(
                title="Primary call-to-action competes with secondary actions",
                category=CategoryId.VISUAL_HIERARCHY,
                severity=Severity.HIGH,
                evidence=(
                    "The main action in the upper portion of the screen uses similar weight "
                    "and colour treatment to adjacent secondary controls, so the intended "
                    "next step is not immediately obvious."
                ),
                impact=4,
                confidence=4,
                reach=5,
                recommendation=(
                    "Use one filled brand-colour primary button, demote competing links to "
                    "text style, and isolate the action with additional whitespace."
                ),
                implementation=(
                    ".cta-primary { background: #2563eb; color: #fff; padding: 14px 24px; "
                    "font-weight: 600; }"
                ),
                limitations=(
                    "Hover and focus states cannot be evaluated from a static screenshot."
                ),
            ),
            FindingBase(
                title="Spacing rhythm is inconsistent between grouped elements",
                category=CategoryId.SPACING_ALIGNMENT,
                severity=Severity.MEDIUM,
                evidence=(
                    "Vertical gaps between repeated blocks appear uneven, and one element "
                    "sits visibly closer to its neighbour than the rest of the group."
                ),
                impact=3,
                confidence=3,
                reach=4,
                recommendation=(
                    "Adopt a small spacing scale (for example 8, 16, 24, 32px) and apply it "
                    "consistently to the repeated group."
                ),
                implementation=".stack { display: grid; gap: 24px; }",
                limitations="Exact offsets require DOM measurement.",
            ),
            FindingBase(
                title="Body text may be difficult to scan at this line length",
                category=CategoryId.TYPOGRAPHY_READABILITY,
                severity=Severity.MEDIUM,
                evidence=(
                    "Paragraph content spans a wide portion of the layout, creating long "
                    "lines that are harder to track while reading."
                ),
                impact=3,
                confidence=3,
                reach=3,
                recommendation=(
                    "Constrain long-form text to roughly 65-75 characters per line and keep "
                    "body size at 16px or larger."
                ),
                implementation=".prose { max-width: 68ch; }",
                limitations="Character count is estimated visually.",
            ),
            FindingBase(
                title="Repeated components use different visual treatments",
                category=CategoryId.CONSISTENCY,
                severity=Severity.MEDIUM,
                evidence=(
                    "Controls that appear to serve the same purpose use different corner "
                    "radii, border treatments, or fill styles across the screen."
                ),
                impact=3,
                confidence=4,
                reach=4,
                recommendation=(
                    "Define shared button and card variants and reuse them instead of "
                    "styling each instance independently."
                ),
                limitations="Component states other than the captured one are not visible.",
            ),
            FindingBase(
                title="Muted helper text shows a likely contrast concern",
                category=CategoryId.ACCESSIBILITY,
                severity=Severity.HIGH,
                evidence=(
                    "Secondary labels and helper copy appear as light grey text on a very "
                    "light surface, which may be difficult to read for low-vision users."
                ),
                impact=4,
                confidence=3,
                reach=4,
                recommendation=(
                    "Darken helper text toward a 4.5:1 contrast ratio with its background and "
                    "verify the result with a browser contrast checker."
                ),
                implementation=".helper-text { color: #475569; }",
                limitations=(
                    "Contrast cannot be confirmed from a screenshot; browser measurement is "
                    "required."
                ),
            ),
            FindingBase(
                title="Navigation options are not visually grouped by purpose",
                category=CategoryId.USABILITY_CONVERSION,
                severity=Severity.LOW,
                evidence=(
                    "Marketing destinations and account actions appear in one undifferentiated "
                    "row, making the available next steps slower to parse."
                ),
                impact=2,
                confidence=3,
                reach=3,
                recommendation=(
                    "Separate account actions from informational links with spacing or a "
                    "subtle divider, and keep the primary destination visually dominant."
                ),
                limitations="Responsive menu behaviour requires separate captures.",
            ),
        ]

        return VisionAnalysis(
            summary=(
                "This is an offline mock audit. The interface presents its main action "
                "without a clear visual priority and mixes several spacing and component "
                "treatments. The most valuable next step is to strengthen the primary "
                "call-to-action and unify the repeated card and button styles."
            ),
            findings=findings,
            provider_name=self.provider_name,
            model=self.model,
        )


class GroqVisionProvider:
    provider_name = "Groq vision"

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

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis:
        encoded = base64.b64encode(image.data).decode("ascii")
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": build_user_prompt(viewport),
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{image.mime_type};base64,{encoded}",
                            },
                        },
                    ],
                },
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
                async with httpx.AsyncClient(
                    timeout=httpx.Timeout(self._timeout)
                ) as client:
                    response = await client.post(GROQ_ENDPOINT, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            raise VisionTimeoutError(
                "The vision model took too long to respond. Try again with a smaller screenshot."
            ) from exc
        except httpx.HTTPError as exc:
            logger.warning("Groq request failed: %s", exc)
            raise VisionProviderError(
                "Could not reach the vision provider. Check the backend network connection."
            ) from exc

        if response.status_code in {401, 403}:
            raise VisionConfigurationError(
                "The vision provider rejected the API key. Check GROQ_API_KEY in backend/.env."
            )
        if response.status_code == 429:
            retry_after = response.headers.get("retry-after")
            raise VisionRateLimitError(
                "The vision provider rate limit was reached. Wait a moment and retry.",
                retry_after=int(retry_after) if retry_after and retry_after.isdigit() else 30,
            )
        if response.status_code >= 500:
            raise VisionProviderError(
                "The vision provider is temporarily unavailable. Try again shortly."
            )
        if response.status_code >= 400:
            detail = ""
            try:
                body = response.json()
                detail = str(body.get("error", {}).get("message", ""))[:300]
            except (ValueError, AttributeError):
                detail = response.text[:300]
            message = f"The vision provider rejected the request (HTTP {response.status_code})."
            if detail:
                message = f"{message} {detail}"
            raise VisionProviderError(message)

        try:
            body = response.json()
            content = body["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError) as exc:
            raise VisionParseError(
                "The vision provider returned an unexpected response shape."
            ) from exc

        if not isinstance(content, str):
            raise VisionParseError("The vision provider returned empty content.")

        parsed = _extract_json_object(content)
        validated = _validate_response(parsed)
        return VisionAnalysis(
            summary=validated.summary,
            findings=validated.findings,
            provider_name=self.provider_name,
            model=self.model,
        )


def build_vision_provider(settings: Settings) -> VisionProvider:
    provider = settings.vision_provider
    if provider == "mock":
        return MockVisionProvider()
    if provider == "groq":
        return GroqVisionProvider(
            settings.groq_api_key,
            settings.groq_vision_model,
            timeout_seconds=settings.vision_timeout_seconds,
            max_completion_tokens=settings.max_completion_tokens,
        )
    if provider == "gemini":
        raise VisionConfigurationError(
            "The Gemini adapter is not implemented yet. Use VISION_PROVIDER=mock or groq."
        )
    raise VisionConfigurationError(
        f"Unknown VISION_PROVIDER {provider!r}. Use 'mock' or 'groq'."
    )
