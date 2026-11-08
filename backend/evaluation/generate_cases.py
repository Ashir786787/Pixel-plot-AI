"""Generate the deterministic synthetic screenshots used by the evaluation set.

The images are intentionally simple and contain known, visible design problems.
They are a regression fixture, not a substitute for a broad set of real,
human-reviewed product screenshots.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CASES_DIR = Path(__file__).resolve().parent / "cases"
WIDTH, HEIGHT = 1280, 800
NAVY = "#142542"
BLUE = "#2563EB"
INK = "#0F172A"
SOFT = "#64748B"
LINE = "#CBD5E1"
CANVAS = "#EEF2F7"
WHITE = "#FFFFFF"


def _font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    names = (
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
        if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    )
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _base(title: str) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGB", (WIDTH, HEIGHT), CANVAS)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, WIDTH, 72), fill=NAVY)
    draw.text((40, 24), "Northwind", fill=WHITE, font=_font(24, bold=True))
    draw.text((WIDTH - 220, 28), "Sign in   Pricing", fill="#94A3B8", font=_font(16))
    draw.text((40, 112), title, fill=INK, font=_font(34, bold=True))
    return image, draw


def low_contrast_helper() -> Image.Image:
    image, draw = _base("Ship faster with one workspace")
    draw.text(
        (40, 170),
        "A short subtitle that explains the product in one line.",
        fill=SOFT,
        font=_font(18),
    )
    for index, label in enumerate(("Get started", "Get started")):
        x = 40 + index * 190
        draw.rounded_rectangle((x, 220, x + 156, 264), radius=8, fill=BLUE)
        draw.text((x + 28, 232), label, fill=WHITE, font=_font(16, bold=True))

    draw.rounded_rectangle((760, 150, 1220, 430), radius=12, fill=WHITE, outline=LINE)
    draw.text((790, 178), "Workspace activity", fill=SOFT, font=_font(18, bold=True))
    draw.text(
        (790, 220),
        "Helper text that is almost invisible on the card.",
        fill="#E2E8F0",
        font=_font(17),
    )
    draw.text(
        (790, 252),
        "Secondary labels use the same very light grey.",
        fill="#E2E8F0",
        font=_font(17),
    )
    draw.text((790, 310), "Last updated 3 minutes ago", fill="#E2E8F0", font=_font(15))
    return image


def cramped_spacing() -> Image.Image:
    image, draw = _base("Workspace overview")
    y = 170
    for index in range(5):
        height = 70 if index != 2 else 54
        x = 40 if index % 2 == 0 else 64
        draw.rounded_rectangle((x, y, 760, y + height), radius=10, fill=WHITE, outline=LINE)
        draw.text((x + 20, y + 18), f"Project card {index + 1}", fill=INK, font=_font(18, bold=True))
        draw.text((x + 20, y + 44), "Metrics and status summary", fill=SOFT, font=_font(14))
        y += height + (3 if index < 3 else 28)
    draw.text((820, 180), "Recent activity", fill=INK, font=_font(22, bold=True))
    for index in range(6):
        draw.text(
            (820, 230 + index * 42),
            "A dense activity line without grouping or spacing rhythm.",
            fill=SOFT,
            font=_font(14),
        )
    return image


def inconsistent_buttons() -> Image.Image:
    image, draw = _base("Account settings")
    draw.rounded_rectangle((40, 160, 700, 250), radius=6, fill=WHITE, outline=LINE)
    draw.text((64, 182), "Display name", fill=INK, font=_font(18, bold=True))
    draw.text((64, 210), "Jordan Lee", fill=SOFT, font=_font(16))

    draw.rounded_rectangle((40, 280, 220, 336), radius=24, fill="#1D4ED8")
    draw.text((74, 299), "Save changes", fill=WHITE, font=_font(16, bold=True))
    draw.rounded_rectangle((250, 280, 410, 326), radius=2, fill="#DBEAFE")
    draw.text((276, 295), "Cancel", fill="#1E3A8A", font=_font(15))
    draw.rounded_rectangle((440, 276, 610, 340), radius=12, fill=WHITE, outline="#DC2626")
    draw.text((466, 298), "Delete account", fill="#DC2626", font=_font(15, bold=True))
    draw.text((40, 380), "Notification preferences", fill=INK, font=_font(22, bold=True))
    draw.rounded_rectangle((40, 420, 700, 500), radius=8, fill=WHITE, outline=LINE)
    draw.text((64, 442), "Email digest", fill=SOFT, font=_font(16))
    draw.rounded_rectangle((600, 432, 680, 470), radius=20, fill=BLUE)
    return image


def long_lines() -> Image.Image:
    image, draw = _base("Why teams choose Northwind")
    paragraph = (
        "Northwind brings planning, documentation, and delivery into one shared "
        "workspace so teams can move from idea to release without switching tools. "
        "The platform is designed for product managers, designers, engineers, and "
        "stakeholders who need one reliable view of the work. Every project stays "
        "connected to the decisions behind it, which makes handoffs clearer and "
        "reviews faster. Start with a template or bring an existing process, then "
        "invite the whole team when you are ready to collaborate."
    )
    draw.multiline_text(
        (40, 170),
        "\n".join(
            paragraph[index : index + 88] for index in range(0, len(paragraph), 88)
        ),
        fill="#334155",
        font=_font(14),
        spacing=4,
    )
    draw.text((40, 420), "A heading inside the same measure", fill=INK, font=_font(18, bold=True))
    draw.multiline_text(
        (40, 456),
        "Body copy continues at the full width of the page with no readable measure.\n"
        "Long lines make it harder to track from the end of one line to the next.",
        fill="#334155",
        font=_font(14),
        spacing=4,
    )
    return image


def cluttered_nav() -> Image.Image:
    image, draw = _base("Explore the product")
    links = [
        "Product",
        "Solutions",
        "Pricing",
        "Docs",
        "Blog",
        "Sign in",
        "Create account",
        "Book a demo",
    ]
    x = 40
    for link in links:
        width = 30 + len(link) * 9
        draw.rounded_rectangle((x, 160, x + width, 196), radius=6, fill=WHITE, outline=LINE)
        draw.text((x + 12, 170), link, fill=SOFT, font=_font(14))
        x += width + 6
    draw.text((40, 240), "One workspace for every team", fill=INK, font=_font(30, bold=True))
    draw.text((40, 290), "Plan, build, and ship together.", fill=SOFT, font=_font(17))
    for index, label in enumerate(("Start free", "Book a demo", "See pricing")):
        x = 40 + index * 170
        draw.rounded_rectangle((x, 340, x + 140, 380), radius=8, fill=BLUE)
        draw.text((x + 24, 352), label, fill=WHITE, font=_font(14, bold=True))
    return image


GENERATORS = {
    "low_contrast_helper.png": low_contrast_helper,
    "cramped_spacing.png": cramped_spacing,
    "inconsistent_buttons.png": inconsistent_buttons,
    "long_lines.png": long_lines,
    "cluttered_nav.png": cluttered_nav,
}


def main() -> None:
    CASES_DIR.mkdir(parents=True, exist_ok=True)
    for filename, generator in GENERATORS.items():
        target = CASES_DIR / filename
        generator().save(target, format="PNG", optimize=True)
        print(f"wrote {target.relative_to(CASES_DIR.parent)} ({target.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
