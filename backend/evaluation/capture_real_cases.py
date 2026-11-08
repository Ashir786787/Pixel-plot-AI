"""Capture the real-page evaluation snapshots and print label evidence.

This is a manual tool, not part of the test suite. Live pages change, so the
committed PNGs are a dated snapshot rather than a deterministic fixture. Run it
from `backend/` only when you intend to refresh the whole real-page set:

    .\\.venv\\Scripts\\python.exe evaluation\\capture_real_cases.py --refresh

For a dry run that measures the current pages without overwriting the committed
images, omit `--refresh`. The script prints the metrics used to write labels:
small-text counts, horizontal overflow, navigation density, button style
variants, paragraph width, and axe-core violations.

Review the output before editing `cases/real/manifest.json`. Labels must be
written from the evidence, not from model output.
"""

from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path

from playwright.async_api import async_playwright

BACKEND_DIR = Path(__file__).resolve().parents[1]
CASES_DIR = Path(__file__).resolve().parent / "cases" / "real"
AXE_PATH = BACKEND_DIR / "app" / "services" / "vendor" / "axe.min.js"

PAGES = [
    ("hacker-news.png", "https://news.ycombinator.com/", 1440, 900),
    ("python-org.png", "https://www.python.org/", 1440, 900),
    ("mdn-home.png", "https://developer.mozilla.org/en-US/", 1440, 900),
    ("wikipedia-main.png", "https://www.wikipedia.org/", 1440, 900),
    ("wikipedia-article.png", "https://en.wikipedia.org/wiki/Usability", 1440, 900),
    ("wikipedia-mobile.png", "https://en.wikipedia.org/wiki/Usability", 390, 844),
    ("github-home.png", "https://github.com/", 1440, 900),
    ("stackoverflow-questions.png", "https://stackoverflow.com/questions", 1440, 900),
    ("bbc-news.png", "https://www.bbc.com/news", 1440, 900),
    ("govuk-home.png", "https://www.gov.uk/", 1440, 900),
    ("w3org-home.png", "https://www.w3.org/", 1440, 900),
]

MEASURE = r"""
() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const text = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  const all = [...document.querySelectorAll('body *')].filter(visible);
  const small = all.filter(el => text(el) && parseFloat(getComputedStyle(el).fontSize) < 12);
  const tiny = all.filter(el => text(el) && parseFloat(getComputedStyle(el).fontSize) < 10);
  const paragraphs = [...document.querySelectorAll('p')].filter(visible);
  const widest = paragraphs.reduce((best, el) => {
    const width = el.getBoundingClientRect().width;
    return width > best ? width : best;
  }, 0);
  const navLinks = [...document.querySelectorAll('header a, nav a, [role="navigation"] a')].filter(visible);
  const buttons = [...document.querySelectorAll('button, a[class*="btn"], a[class*="button"], [role="button"]')].filter(visible);
  const styles = new Set();
  for (const el of buttons) {
    const s = getComputedStyle(el);
    styles.add(`${s.backgroundColor}|${s.borderRadius}|${s.borderTopWidth}|${s.fontSize}`);
  }
  const smallTargets = [...document.querySelectorAll('a, button, input, select, [role="button"]')]
    .filter(visible)
    .filter(el => {
      const r = el.getBoundingClientRect();
      return r.width < 24 || r.height < 24;
    });
  const images = [...document.querySelectorAll('img')].filter(visible);
  return {
    title: document.title,
    url: location.href,
    viewport: [innerWidth, innerHeight],
    docWidth: document.documentElement.scrollWidth,
    horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1,
    bodyFont: getComputedStyle(document.body).fontSize,
    smallTextCount: small.length,
    tinyTextCount: tiny.length,
    smallExamples: [...new Set(small.map(text).filter(Boolean))].slice(0, 6),
    widestParagraph: Math.round(widest),
    navLinkCount: navLinks.length,
    buttonCount: buttons.length,
    buttonStyleVariants: styles.size,
    smallTargetCount: smallTargets.length,
    imageCount: images.length,
    imagesMissingAlt: images.filter(img => !img.getAttribute('alt')).length,
  };
}
"""

AXE_RUN = r"""
async () => {
  const result = await axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    resultTypes: ['violations'],
  });
  return result.violations.map(v => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.length,
  }));
}
"""


async def capture(*, refresh: bool) -> None:
    if not AXE_PATH.is_file():
        raise SystemExit(f"Missing vendored axe bundle: {AXE_PATH}")
    axe_source = AXE_PATH.read_text(encoding="utf-8")
    CASES_DIR.mkdir(parents=True, exist_ok=True)
    report = []

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch()
        for name, url, width, height in PAGES:
            page = await browser.new_page(
                viewport={"width": width, "height": height},
                locale="en-US",
            )
            try:
                await page.goto(url, wait_until="load", timeout=45_000)
                await page.wait_for_timeout(1_800)
                data = await page.evaluate(MEASURE)
                try:
                    await page.add_script_tag(content=axe_source)
                    data["axe"] = await page.evaluate(AXE_RUN)
                except Exception as exc:  # noqa: BLE001 - record, do not crash
                    data["axeError"] = f"{type(exc).__name__}: {exc}"
                data["case"] = name
                report.append(data)
                summary = {
                    key: data[key]
                    for key in (
                        "horizontalOverflow",
                        "smallTextCount",
                        "tinyTextCount",
                        "widestParagraph",
                        "navLinkCount",
                        "buttonStyleVariants",
                        "smallTargetCount",
                    )
                }
                print(name, json.dumps(summary), "axe:", [v["id"] for v in data.get("axe", [])])
                if refresh:
                    await page.screenshot(path=str(CASES_DIR / name), full_page=False)
            except Exception as exc:  # noqa: BLE001 - keep going through the list
                print(f"FAILED {name}: {type(exc).__name__}: {exc}")
            finally:
                await page.close()
        await browser.close()

    print("\nReview the metrics above, then update cases/real/manifest.json.")
    print("Labels must be written before running the vision model.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="Overwrite the committed PNGs with fresh captures.",
    )
    args = parser.parse_args()
    asyncio.run(capture(refresh=args.refresh))


if __name__ == "__main__":
    main()
