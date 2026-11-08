"""Server-side PDF report export.

ReportLab is used only on the backend; the browser downloads the generated file.
Dynamic text is escaped before it reaches ReportLab's paragraph mini-language.
"""

from __future__ import annotations

import io
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    Image,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.api.schemas.audit import AuditReport
from app.api.schemas.finding import ReviewStatus, Severity

NAVY = colors.HexColor("#142542")
BLUE = colors.HexColor("#2563EB")
INK = colors.HexColor("#2D3748")
SOFT = colors.HexColor("#64748B")
LINE = colors.HexColor("#D9E1EC")
CANVAS = colors.HexColor("#F5F7FB")
SEVERITY_COLORS = {
    Severity.CRITICAL: colors.HexColor("#B42318"),
    Severity.HIGH: colors.HexColor("#C2410C"),
    Severity.MEDIUM: colors.HexColor("#A16207"),
    Severity.LOW: colors.HexColor("#15803D"),
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _text(value: object, limit: int = 4000) -> str:
    raw = " ".join(str(value or "").split())
    if len(raw) > limit:
        raw = raw[: limit - 1].rstrip() + "…"
    return escape(raw)


def _multiline(value: object, limit: int = 4000) -> str:
    raw = str(value or "").strip()
    if len(raw) > limit:
        raw = raw[: limit - 1].rstrip() + "…"
    return escape(raw).replace("\n", "<br/>")


def _styles() -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "PixelPilotTitle",
            parent=base["Title"],
            fontName="Helvetica-Bold",
            fontSize=22,
            leading=26,
            textColor=NAVY,
            spaceAfter=2,
        ),
        "subtitle": ParagraphStyle(
            "PixelPilotSubtitle",
            parent=base["Normal"],
            fontSize=9,
            leading=12,
            textColor=SOFT,
            spaceAfter=10,
        ),
        "h2": ParagraphStyle(
            "PixelPilotH2",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=13,
            leading=16,
            textColor=NAVY,
            spaceBefore=12,
            spaceAfter=6,
        ),
        "h3": ParagraphStyle(
            "PixelPilotH3",
            parent=base["Heading3"],
            fontName="Helvetica-Bold",
            fontSize=10.5,
            leading=13,
            textColor=NAVY,
            spaceBefore=7,
            spaceAfter=2,
        ),
        "body": ParagraphStyle(
            "PixelPilotBody",
            parent=base["Normal"],
            fontSize=9,
            leading=13,
            textColor=INK,
        ),
        "small": ParagraphStyle(
            "PixelPilotSmall",
            parent=base["Normal"],
            fontSize=8,
            leading=11,
            textColor=SOFT,
        ),
        "code": ParagraphStyle(
            "PixelPilotCode",
            parent=base["Code"],
            fontName="Courier",
            fontSize=7.5,
            leading=10,
            textColor=colors.HexColor("#E2E8F0"),
            backColor=NAVY,
            borderPadding=6,
            spaceBefore=3,
            spaceAfter=6,
        ),
        "label": ParagraphStyle(
            "PixelPilotLabel",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=7,
            leading=9,
            textColor=SOFT,
        ),
    }


def _footer(canvas, doc) -> None:
    canvas.saveState()
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.5)
    canvas.line(18 * mm, 15 * mm, A4[0] - 18 * mm, 15 * mm)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(SOFT)
    canvas.drawString(
        18 * mm,
        10 * mm,
        "PixelPilot AI · Heuristic, AI-assisted review. Verify findings in a browser.",
    )
    canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def _cover_header(report: AuditReport, styles: dict[str, ParagraphStyle]) -> list:
    meta = [
        _text(report.name, 160),
        f"{_text(report.id, 80)} · {_text(report.created_at, 40)}",
        f"Source: {_text(report.source_label, 300)}",
        f"Viewport: {_text(report.viewport, 60)} · Provider: {_text(report.provider, 120)}",
    ]
    story: list = [
        Paragraph("PixelPilot AI", styles["title"]),
        Paragraph("UI/UX audit report", styles["subtitle"]),
        Paragraph(meta[0], styles["h2"]),
        Paragraph(f"{meta[1]}<br/>{meta[2]}<br/>{meta[3]}", styles["small"]),
    ]

    score_data = [
        [
            Paragraph("HEURISTIC SCORE", styles["label"]),
            Paragraph("FINDINGS", styles["label"]),
            Paragraph("CRITICAL", styles["label"]),
            Paragraph("PROMPT", styles["label"]),
        ],
        [
            Paragraph(f"<b>{report.score}</b> / 100", styles["body"]),
            Paragraph(str(report.finding_count), styles["body"]),
            Paragraph(str(report.critical_count), styles["body"]),
            Paragraph(_text(report.prompt_version, 60), styles["body"]),
        ],
    ]
    score_table = Table(score_data, colWidths=[44 * mm, 36 * mm, 32 * mm, 50 * mm])
    score_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CANVAS),
                ("BOX", (0, 0), (-1, -1), 0.5, LINE),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    story.append(Spacer(1, 7))
    story.append(score_table)

    if report.summary:
        story.append(Paragraph("AI summary", styles["h2"]))
        story.append(Paragraph(_multiline(report.summary), styles["body"]))
    return story


def _category_table(report: AuditReport, styles: dict[str, ParagraphStyle]) -> Table:
    rows = [
        [
            Paragraph("Category", styles["label"]),
            Paragraph("Score", styles["label"]),
            Paragraph("Findings", styles["label"]),
        ]
    ]
    for score in report.category_scores:
        rows.append(
            [
                Paragraph(_text(score.label or score.category.value, 80), styles["body"]),
                Paragraph(str(score.score), styles["body"]),
                Paragraph(str(score.finding_count), styles["body"]),
            ]
        )
    table = Table(rows, colWidths=[105 * mm, 28 * mm, 28 * mm], repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("BACKGROUND", (0, 1), (-1, -1), colors.white),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CANVAS]),
                ("GRID", (0, 0), (-1, -1), 0.4, LINE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    return table


def _accessibility_section(report: AuditReport, styles: dict[str, ParagraphStyle]) -> list:
    report_accessibility = report.accessibility
    if report_accessibility is None:
        return [
            Paragraph("Automated accessibility checks", styles["h2"]),
            Paragraph(
                "No automated axe-core results are attached. Run a public URL audit "
                "to include browser-derived checks.",
                styles["small"],
            ),
        ]

    story: list = [Paragraph("Automated accessibility checks", styles["h2"])]
    if report_accessibility.status != "complete":
        story.append(
            Paragraph(
                _text(
                    report_accessibility.error
                    or "Automated checks were unavailable for this page.",
                    500,
                ),
                styles["small"],
            )
        )
        return story

    story.append(
        Paragraph(
            f"Engine: {_text(report_accessibility.engine, 80)} · "
            f"Automated score: {report_accessibility.score}/100 · "
            f"Violations: {report_accessibility.violation_count} "
            f"({report_accessibility.critical_count} critical, "
            f"{report_accessibility.serious_count} serious)",
            styles["body"],
        )
    )
    for violation in report_accessibility.violations[:10]:
        story.append(
            Paragraph(
                f"<b>{_text(violation.impact.title(), 20)}</b> · "
                f"{_text(violation.help or violation.id, 240)} "
                f"({violation.node_count} element{'s' if violation.node_count != 1 else ''})",
                styles["small"],
            )
        )
    story.append(
        Paragraph(
            "Automated tools cover only a subset of accessibility requirements. "
            "Manual keyboard and screen-reader testing is still required.",
            styles["small"],
        )
    )
    return story


def _finding_blocks(report: AuditReport, styles: dict[str, ParagraphStyle]) -> list:
    story: list = [Paragraph("Prioritized findings", styles["h2"])]
    for index, finding in enumerate(report.findings, start=1):
        color = SEVERITY_COLORS.get(finding.severity, INK)
        header = Table(
            [
                [
                    Paragraph(
                        f"<font color='{color.hexval().replace('0x', '#')}'><b>{_text(finding.severity.value, 20)}</b></font>"
                        f" · {_text(finding.category.value.replace('-', ' ').title(), 60)}"
                        f" · priority {finding.priority}",
                        styles["small"],
                    )
                ],
                [Paragraph(f"<b>{index}. {_text(finding.title, 200)}</b>", styles["body"])],
            ],
            colWidths=[161 * mm],
        )
        header.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), CANVAS),
                    ("BOX", (0, 0), (-1, -1), 0.4, LINE),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        block = [
            header,
            Paragraph(f"<b>Evidence.</b> {_text(finding.evidence, 1500)}", styles["body"]),
            Paragraph(
                f"<b>Recommendation.</b> {_text(finding.recommendation, 1500)}",
                styles["body"],
            ),
            Paragraph(
                f"Impact {finding.impact}/5 · Confidence {finding.confidence}/5 · "
                f"Reach {finding.reach}/5",
                styles["small"],
            ),
        ]
        if finding.review_status is not ReviewStatus.OPEN:
            review = f"Review status: {finding.review_status.value.title()}"
            if finding.review_note:
                review += f" - {_text(finding.review_note, 500)}"
            block.append(Paragraph(review, styles["small"]))
        if finding.implementation:
            block.append(Paragraph(_multiline(finding.implementation, 1200), styles["code"]))
        if finding.limitations:
            block.append(
                Paragraph(f"<i>Limitations.</i> {_text(finding.limitations, 800)}", styles["small"])
            )
        block.append(Spacer(1, 6))
        story.append(KeepTogether(block))
    return story


def _redesign_section(report: AuditReport, styles: dict[str, ParagraphStyle]) -> list:
    if report.redesign is None:
        return []
    redesign = report.redesign
    story: list = [Paragraph("Redesign specification", styles["h2"])]
    story.append(
        Paragraph(
            f"<i>{_text(redesign.provider, 100)} · generated {_text(redesign.generated_at, 40)}</i>",
            styles["small"],
        )
    )
    story.append(Paragraph(_multiline(redesign.concept, 2000), styles["body"]))
    if redesign.rationale:
        story.append(Paragraph(f"<b>Rationale.</b> {_text(redesign.rationale, 1500)}", styles["body"]))

    if redesign.tokens:
        rows = [
            [
                Paragraph("Token", styles["label"]),
                Paragraph("Value", styles["label"]),
                Paragraph("Usage", styles["label"]),
            ]
        ]
        for token in redesign.tokens:
            rows.append(
                [
                    Paragraph(_text(token.name, 80), styles["body"]),
                    Paragraph(_text(token.value, 200), styles["body"]),
                    Paragraph(_text(token.usage, 300), styles["body"]),
                ]
            )
        table = Table(rows, colWidths=[52 * mm, 46 * mm, 63 * mm], repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.4, LINE),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CANVAS]),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(Spacer(1, 4))
        story.append(table)

    for change in redesign.changes:
        block = [
            Paragraph(f"<b>{_text(change.area, 120)}</b>", styles["h3"]),
            Paragraph(f"<b>Issue.</b> {_text(change.issue, 800)}", styles["body"]),
            Paragraph(f"<b>Change.</b> {_text(change.change, 1000)}", styles["body"]),
        ]
        if change.css:
            block.append(Paragraph(_multiline(change.css, 1500), styles["code"]))
        story.append(KeepTogether(block))

    if redesign.steps:
        story.append(Paragraph("Implementation steps", styles["h3"]))
        for step in redesign.steps:
            story.append(Paragraph(f"• {_text(step, 500)}", styles["body"]))
    return story


def build_report_pdf(
    report: AuditReport,
    *,
    image: tuple[bytes, str] | None = None,
) -> bytes:
    """Render a complete audit report as PDF bytes."""
    styles = _styles()
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=22 * mm,
        title=f"PixelPilot AI - {report.name}",
        author="PixelPilot AI",
        subject="AI-assisted UI/UX audit",
    )

    story: list = _cover_header(report, styles)

    if image is not None:
        try:
            reader = ImageReader(io.BytesIO(image[0]))
            width, height = reader.getSize()
            max_width = 161 * mm
            max_height = 92 * mm
            scale = min(max_width / width, max_height / height, 1.0)
            story.append(Spacer(1, 8))
            story.append(
                Image(reader, width=width * scale, height=height * scale)
            )
            story.append(
                Paragraph("Captured interface (reduced for print).", styles["small"])
            )
        except Exception:
            story.append(
                Paragraph("The captured screenshot could not be embedded.", styles["small"])
            )

    story.extend([Paragraph("Category scores", styles["h2"]), _category_table(report, styles)])
    story.extend(_accessibility_section(report, styles))
    story.append(PageBreak())
    story.extend(_finding_blocks(report, styles))
    story.extend(_redesign_section(report, styles))
    story.extend(
        [
            Paragraph("Limitations", styles["h2"]),
            Paragraph(
                "PixelPilot provides AI-assisted observations from a static capture. "
                "Scores are heuristic and do not measure usability objectively, predict "
                "conversions, or prove WCAG compliance. Verify interactions, responsive "
                "behaviour, contrast, and screen-reader output in a browser.",
                styles["small"],
            ),
            Paragraph(f"Generated {_now_iso()}.", styles["small"]),
        ]
    )

    document.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buffer.getvalue()
