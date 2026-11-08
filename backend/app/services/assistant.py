"""Redesign specifications and per-finding implementation suggestions.

The assistant is a separate seam from the vision audit so the report can be
generated once and then enriched on demand. Both remote providers use the shared
JSON client; the mock implementation keeps the full UI testable offline.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Protocol

from pydantic import ValidationError

from app.api.schemas.audit import AuditReport
from app.api.schemas.design import (
    CodeSuggestion,
    CodeSuggestionContent,
    RedesignChange,
    RedesignContent,
    RedesignSpec,
    RedesignToken,
)
from app.api.schemas.finding import CategoryId, Finding
from app.core.config import Settings
from app.services.llm import ImagePayload, JsonChatClient, VisionParseError, build_json_client
from app.services.prompts import (
    CODE_SYSTEM_PROMPT,
    REDESIGN_SYSTEM_PROMPT,
    build_code_prompt,
    build_redesign_prompt,
)

CONTEXT_FINDING_LIMIT = 12
CONTEXT_CHAR_LIMIT = 18_000


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _context_payload(report: AuditReport) -> dict:
    accessibility = None
    if report.accessibility is not None:
        accessibility = report.accessibility.model_dump(
            by_alias=True,
            exclude={"violations"},
        )
        accessibility["violations"] = [
            violation.model_dump(by_alias=True, exclude={"nodes"})
            for violation in report.accessibility.violations[:10]
        ]

    return {
        "name": report.name,
        "source": report.source_label,
        "viewport": report.viewport,
        "score": report.score,
        "summary": report.summary,
        "categoryScores": [
            score.model_dump(by_alias=True) for score in report.category_scores
        ],
        "findings": [
            finding.model_dump(by_alias=True, exclude={"coordinates"})
            for finding in report.findings[:CONTEXT_FINDING_LIMIT]
        ],
        "accessibility": accessibility,
    }


def _context_json(report: AuditReport) -> str:
    return json.dumps(_context_payload(report), indent=2, ensure_ascii=True)[:CONTEXT_CHAR_LIMIT]


def _finding_json(finding: Finding) -> str:
    return json.dumps(
        finding.model_dump(by_alias=True, exclude={"coordinates"}),
        indent=2,
        ensure_ascii=True,
    )


def _validation_error(feature: str, exc: ValidationError) -> VisionParseError:
    details = "; ".join(
        f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
        for error in exc.errors()[:4]
    )
    return VisionParseError(
        f"The model returned a {feature} response that failed validation: {details}"
    )


class DesignAssistant(Protocol):
    provider_name: str
    model: str

    async def generate_redesign(
        self,
        image: ImagePayload,
        report: AuditReport,
    ) -> RedesignSpec: ...

    async def generate_code_fix(
        self,
        image: ImagePayload,
        report: AuditReport,
        finding: Finding,
    ) -> CodeSuggestion: ...


class LLMDesignAssistant:
    def __init__(self, client: JsonChatClient) -> None:
        self._client = client
        self.provider_name = f"{client.provider_name} design assistant"
        self.model = client.model

    async def generate_redesign(
        self,
        image: ImagePayload,
        report: AuditReport,
    ) -> RedesignSpec:
        payload = await self._client.complete_json(
            system_prompt=REDESIGN_SYSTEM_PROMPT,
            user_text=build_redesign_prompt(_context_json(report)),
            image=image,
        )
        try:
            content = RedesignContent.model_validate(payload)
        except ValidationError as exc:
            raise _validation_error("redesign", exc) from exc
        return RedesignSpec(
            **content.model_dump(),
            generated_at=_now_iso(),
            provider=self.provider_name,
            model=self.model,
        )

    async def generate_code_fix(
        self,
        image: ImagePayload,
        report: AuditReport,
        finding: Finding,
    ) -> CodeSuggestion:
        payload = await self._client.complete_json(
            system_prompt=CODE_SYSTEM_PROMPT,
            user_text=build_code_prompt(_finding_json(finding), _context_json(report)),
            image=image,
        )
        try:
            content = CodeSuggestionContent.model_validate(payload)
        except ValidationError as exc:
            raise _validation_error("code suggestion", exc) from exc
        return CodeSuggestion(
            **content.model_dump(),
            finding_id=finding.id,
            generated_at=_now_iso(),
            provider=self.provider_name,
            model=self.model,
        )


_CATEGORY_CSS: dict[CategoryId, str] = {
    CategoryId.VISUAL_HIERARCHY: (
        ".button-primary {\n"
        "  background: var(--color-primary, #2563eb);\n"
        "  color: #fff;\n"
        "  font-weight: 600;\n"
        "  padding: 0.75rem 1.25rem;\n"
        "}\n"
        ".action-secondary {\n"
        "  background: transparent;\n"
        "  color: var(--color-ink, #142542);\n"
        "}"
    ),
    CategoryId.SPACING_ALIGNMENT: (
        ".stack {\n  display: grid;\n  gap: var(--space-6, 24px);\n}\n"
        ".section {\n  padding-block: var(--space-8, 32px);\n}"
    ),
    CategoryId.TYPOGRAPHY_READABILITY: (
        ".prose {\n"
        "  max-width: 68ch;\n"
        "  font-size: 1rem;\n"
        "  line-height: 1.6;\n"
        "  text-wrap: pretty;\n"
        "}"
    ),
    CategoryId.CONSISTENCY: (
        ":root {\n"
        "  --radius-control: 8px;\n"
        "  --control-height: 44px;\n"
        "  --color-primary: #2563eb;\n"
        "}\n"
        ".button, .input {\n"
        "  min-height: var(--control-height);\n"
        "  border-radius: var(--radius-control);\n"
        "}"
    ),
    CategoryId.ACCESSIBILITY: (
        ".text-muted {\n  color: #475569;\n}\n"
        ".button:focus-visible, .link:focus-visible {\n"
        "  outline: 3px solid #2563eb;\n"
        "  outline-offset: 2px;\n"
        "}"
    ),
    CategoryId.USABILITY_CONVERSION: (
        ".actions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 12px;\n"
        "  align-items: center;\n}\n"
        ".actions .primary {\n  order: -1;\n}"
    ),
}

_CATEGORY_REACT: dict[CategoryId, str] = {
    CategoryId.VISUAL_HIERARCHY: (
        "type ActionProps = { children: React.ReactNode; onClick?: () => void };\n\n"
        "export function PrimaryAction({ children, onClick }: ActionProps) {\n"
        "  return (\n"
        "    <button type=\"button\" className=\"button-primary\" onClick={onClick}>\n"
        "      {children}\n"
        "    </button>\n"
        "  );\n"
        "}"
    ),
    CategoryId.SPACING_ALIGNMENT: (
        "export function Stack({ children }: { children: React.ReactNode }) {\n"
        "  return <div className=\"stack\">{children}</div>;\n"
        "}"
    ),
    CategoryId.TYPOGRAPHY_READABILITY: (
        "export function Prose({ children }: { children: React.ReactNode }) {\n"
        "  return <div className=\"prose\">{children}</div>;\n"
        "}"
    ),
    CategoryId.CONSISTENCY: (
        "type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {\n"
        "  variant?: 'primary' | 'secondary';\n"
        "};\n\n"
        "export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {\n"
        "  return <button className={`button button-${variant} ${className}`} {...props} />;\n"
        "}"
    ),
    CategoryId.ACCESSIBILITY: (
        "export function HelpText({ children }: { children: React.ReactNode }) {\n"
        "  return <p className=\"text-muted\">{children}</p>;\n"
        "}\n\n"
        "export function IconButton({ label, children }: { label: string; children: React.ReactNode }) {\n"
        "  return (\n"
        "    <button type=\"button\" className=\"button\" aria-label={label}>\n"
        "      {children}\n"
        "    </button>\n"
        "  );\n"
        "}"
    ),
    CategoryId.USABILITY_CONVERSION: (
        "export function ActionGroup({ children }: { children: React.ReactNode }) {\n"
        "  return <div className=\"actions\">{children}</div>;\n"
        "}\n\n"
        "// Render exactly one primary action first inside ActionGroup."
    ),
}


class MockDesignAssistant:
    """Deterministic assistant used for offline development and tests."""

    provider_name = "Mock design assistant (offline)"
    model = "deterministic-mock-v1"

    async def generate_redesign(
        self,
        image: ImagePayload,
        report: AuditReport,
    ) -> RedesignSpec:
        top = report.findings[:5]
        changes = [
            RedesignChange(
                area=_area_for(finding),
                issue=finding.title,
                change=finding.recommendation,
                css=_CATEGORY_CSS.get(finding.category),
            )
            for finding in top
        ]
        if not changes:
            changes = [
                RedesignChange(
                    area="Overall layout",
                    issue="No prioritised findings were recorded.",
                    change="Keep the current structure and verify the design in a browser.",
                    css=None,
                )
            ]

        return RedesignSpec(
            concept=(
                "Strengthen the primary task by giving one action clear visual "
                "priority, then unify spacing, type, and component treatments around "
                "a small token set. Keep the existing content and brand character; "
                "this is a focused refinement rather than a full rebrand."
            ),
            rationale=(
                "The audit found competing actions and inconsistent component "
                "treatments. A single primary action plus shared tokens reduces "
                "decision friction and makes repeated elements predictable."
            ),
            tokens=[
                RedesignToken(
                    name="color.primary",
                    value="#2563EB",
                    usage="One primary action per view",
                ),
                RedesignToken(
                    name="color.ink",
                    value="#142542",
                    usage="Headings and primary text",
                ),
                RedesignToken(
                    name="space.6",
                    value="24px",
                    usage="Default gap between related blocks",
                ),
                RedesignToken(
                    name="radius.control",
                    value="8px",
                    usage="Buttons, inputs, and cards",
                ),
            ],
            changes=changes,
            component_notes=[
                "Use one Button component with primary, secondary, and ghost variants.",
                "Keep helper text at a contrast ratio of at least 4.5:1.",
                "Use a single spacing scale instead of per-section margin values.",
            ],
            steps=[
                "Define the colour, spacing, and radius tokens.",
                "Replace one-off buttons with the shared Button variants.",
                "Apply the primary action treatment to the most important task.",
                "Verify keyboard focus, contrast, and responsive wrapping in a browser.",
            ],
            generated_at=_now_iso(),
            provider=self.provider_name,
            model=self.model,
        )

    async def generate_code_fix(
        self,
        image: ImagePayload,
        report: AuditReport,
        finding: Finding,
    ) -> CodeSuggestion:
        return CodeSuggestion(
            finding_id=finding.id,
            summary=(
                f"Refine the {finding.category.value.replace('-', ' ')} treatment with "
                "shared tokens and a focused example. Verify the result in context."
            ),
            css=_CATEGORY_CSS[finding.category],
            react=_CATEGORY_REACT[finding.category],
            notes=[
                "Adapt class names to the existing component library.",
                "Check hover, focus, and disabled states after integrating.",
                "Re-run the audit to confirm the finding is resolved.",
            ],
            generated_at=_now_iso(),
            provider=self.provider_name,
            model=self.model,
        )


def _area_for(finding: Finding) -> str:
    words = finding.title.split()
    return " ".join(words[:5]) or finding.category.value.replace("-", " ").title()


def build_design_assistant(settings: Settings) -> DesignAssistant:
    if settings.vision_provider == "mock":
        return MockDesignAssistant()
    return LLMDesignAssistant(build_json_client(settings))
