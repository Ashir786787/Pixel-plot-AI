"""Vision provider adapters.

Provider calls live behind this interface so the rest of the application does
not depend on a specific vendor. `MockVisionProvider` makes the full product
usable offline; the Groq and Gemini adapters share the JSON transport in
`services/llm.py`.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Protocol

from pydantic import ValidationError

from app.api.schemas.finding import CategoryId, FindingBase, Severity, VisionResponse
from app.core.config import Settings
from app.services.image_processing import ProcessedImage
from app.services.llm import (
    GeminiJsonClient,
    GroqJsonClient,
    ImagePayload,
    VisionConfigurationError,
    VisionError,
    VisionParseError,
    VisionProviderError,
    VisionRateLimitError,
    VisionTimeoutError,
    _extract_json_object,
)
from app.services.prompts import AUDIT_PROMPT_VERSION, SYSTEM_PROMPT, build_user_prompt

logger = logging.getLogger(__name__)

__all__ = [
    "GeminiVisionProvider",
    "GroqVisionProvider",
    "MockVisionProvider",
    "VisionAnalysis",
    "VisionConfigurationError",
    "VisionError",
    "VisionParseError",
    "VisionProvider",
    "VisionProviderError",
    "VisionRateLimitError",
    "VisionTimeoutError",
    "build_vision_provider",
]


@dataclass(frozen=True)
class VisionAnalysis:
    summary: str
    findings: list[FindingBase]
    provider_name: str
    model: str
    prompt_version: str = AUDIT_PROMPT_VERSION
    dropped_findings: int = 0


class VisionProvider(Protocol):
    provider_name: str
    model: str

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis: ...


def _validation_details(exc: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
        for error in exc.errors()[:5]
    )


def _validate_response(payload: dict) -> tuple[VisionResponse, int]:
    """Validate the whole response, dropping only individually broken findings.

    Language models occasionally omit a required field on one finding while the
    rest of the response is usable. A single bad item should not discard a whole
    audit, so invalid findings are dropped and counted. If every finding is
    invalid (or the payload is not shaped like a response at all) the call still
    fails with `VisionParseError`.
    """
    try:
        return VisionResponse.model_validate(payload), 0
    except ValidationError as exc:
        details = _validation_details(exc)

    raw_findings = payload.get("findings") if isinstance(payload, dict) else None
    if not isinstance(raw_findings, list) or not raw_findings:
        raise VisionParseError(
            f"The vision provider returned findings that failed validation: {details}"
        )

    valid_findings: list[FindingBase] = []
    for item in raw_findings:
        try:
            valid_findings.append(FindingBase.model_validate(item))
        except ValidationError:
            continue

    if not valid_findings:
        raise VisionParseError(
            f"The vision provider returned findings that failed validation: {details}"
        )

    dropped = len(raw_findings) - len(valid_findings)
    valid_findings = valid_findings[:40]
    logger.warning(
        "Dropped %d invalid finding(s) from the provider response: %s", dropped, details
    )
    summary = payload.get("summary", "")
    if not isinstance(summary, str):
        summary = ""
    try:
        validated = VisionResponse(summary=summary, findings=valid_findings)
    except ValidationError as exc:
        raise VisionParseError(
            "The vision provider returned findings that failed validation: "
            f"{_validation_details(exc)}"
        ) from exc
    return validated, dropped


def _to_analysis(
    payload: dict,
    *,
    provider_name: str,
    model: str,
) -> VisionAnalysis:
    validated, dropped = _validate_response(payload)
    return VisionAnalysis(
        summary=validated.summary,
        findings=validated.findings,
        provider_name=provider_name,
        model=model,
        dropped_findings=dropped,
    )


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
        client=None,
    ) -> None:
        self.model = model
        self._client = GroqJsonClient(
            api_key,
            model,
            timeout_seconds=timeout_seconds,
            max_completion_tokens=max_completion_tokens,
            client=client,
        )

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis:
        payload = await self._client.complete_json(
            system_prompt=SYSTEM_PROMPT,
            user_text=build_user_prompt(viewport),
            image=ImagePayload(data=image.data, mime_type=image.mime_type),
        )
        return _to_analysis(
            payload,
            provider_name=self.provider_name,
            model=self.model,
        )


class GeminiVisionProvider:
    provider_name = "Google Gemini vision"

    def __init__(
        self,
        api_key: str,
        model: str,
        *,
        timeout_seconds: float = 75.0,
        max_completion_tokens: int = 4096,
        client=None,
    ) -> None:
        self.model = model
        self._client = GeminiJsonClient(
            api_key,
            model,
            timeout_seconds=timeout_seconds,
            max_completion_tokens=max_completion_tokens,
            client=client,
        )

    async def analyze(self, image: ProcessedImage, viewport: str) -> VisionAnalysis:
        payload = await self._client.complete_json(
            system_prompt=SYSTEM_PROMPT,
            user_text=build_user_prompt(viewport),
            image=ImagePayload(data=image.data, mime_type=image.mime_type),
        )
        return _to_analysis(
            payload,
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
        return GeminiVisionProvider(
            settings.gemini_api_key,
            settings.gemini_vision_model,
            timeout_seconds=settings.vision_timeout_seconds,
            max_completion_tokens=settings.max_completion_tokens,
        )
    raise VisionConfigurationError(
        f"Unknown VISION_PROVIDER {provider!r}. Use 'mock', 'groq', or 'gemini'."
    )
