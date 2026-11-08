"""Guarded public-page screenshot capture with Playwright.

A fresh headless Chromium is launched for each capture so a hostile page cannot
leak state between audits. Every request the browser makes is validated by
`url_guard` before it is allowed, and private/reserved targets are aborted.
"""

from __future__ import annotations

import asyncio
import logging
import re
from dataclasses import dataclass
from typing import Protocol
from urllib.parse import urlsplit

from app.api.schemas.accessibility import AccessibilityAudit
from app.core.config import Settings
from app.services.accessibility import collect_accessibility
from app.services.url_guard import UrlValidationError, validate_public_url

logger = logging.getLogger(__name__)

_VIEWPORT_PATTERN = re.compile(r"(\d{2,5})\s*[x×]\s*(\d{2,5})", re.IGNORECASE)
_MIN_VIEWPORT = 320
_MAX_VIEWPORT = 3840


class UrlCaptureError(Exception):
    """Base class for capture failures surfaced as HTTP errors."""

    status_code = 502

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class UrlCaptureUnavailableError(UrlCaptureError):
    status_code = 503


class UrlCaptureTimeoutError(UrlCaptureError):
    status_code = 504


@dataclass(frozen=True)
class CapturedPage:
    data: bytes
    final_url: str
    title: str
    width: int
    height: int
    accessibility: AccessibilityAudit | None = None


class UrlCapturer(Protocol):
    async def capture(self, url: str, viewport: str) -> CapturedPage: ...


def parse_viewport(
    viewport: str,
    *,
    default_width: int = 1440,
    default_height: int = 900,
) -> tuple[int, int]:
    match = _VIEWPORT_PATTERN.search(viewport or "")
    if not match:
        return default_width, default_height
    width = max(_MIN_VIEWPORT, min(_MAX_VIEWPORT, int(match.group(1))))
    height = max(_MIN_VIEWPORT, min(_MAX_VIEWPORT, int(match.group(2))))
    return width, height


class PlaywrightUrlCapturer:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def capture(self, url: str, viewport: str) -> CapturedPage:
        settings = self._settings
        if not settings.url_capture_enabled:
            raise UrlCaptureUnavailableError(
                "URL capture is disabled on this server. Upload a screenshot instead."
            )

        try:
            from playwright.async_api import (
                Error as PlaywrightError,
                TimeoutError as PlaywrightTimeoutError,
                async_playwright,
            )
        except ImportError as exc:
            raise UrlCaptureUnavailableError(
                "URL capture requires Playwright. Install it with "
                "`pip install playwright` and `playwright install chromium`."
            ) from exc

        validation = await asyncio.to_thread(
            validate_public_url,
            url,
            allow_private=settings.url_capture_allow_private,
            allowed_ports=settings.url_capture_allowed_ports,
            max_length=settings.url_capture_max_url_length,
        )
        width, height = parse_viewport(
            viewport,
            default_width=settings.url_capture_default_width,
            default_height=settings.url_capture_default_height,
        )
        timeout_ms = max(1, int(settings.url_capture_timeout_seconds * 1000))
        blocked: list[str] = []

        async def guard(route) -> None:
            try:
                await asyncio.to_thread(
                    validate_public_url,
                    route.request.url,
                    allow_private=settings.url_capture_allow_private,
                    allowed_ports=settings.url_capture_allowed_ports,
                    max_length=settings.url_capture_max_url_length,
                )
            except UrlValidationError as exc:
                blocked.append(exc.message)
                await route.abort("blockedbyclient")
                return
            await route.continue_()

        try:
            async with async_playwright() as playwright:
                browser = await playwright.chromium.launch(
                    headless=True,
                    args=["--disable-dev-shm-usage", "--disable-gpu"],
                )
                try:
                    context = await browser.new_context(
                        viewport={"width": width, "height": height},
                        device_scale_factor=1,
                        java_script_enabled=True,
                        accept_downloads=False,
                        service_workers="block",
                        locale="en-US",
                        timezone_id="UTC",
                        color_scheme="light",
                        reduced_motion="reduce",
                    )
                    await context.route("**/*", guard)
                    page = await context.new_page()

                    try:
                        await page.goto(
                            validation.url,
                            wait_until="domcontentloaded",
                            timeout=timeout_ms,
                        )
                    except PlaywrightTimeoutError as exc:
                        raise UrlCaptureTimeoutError(
                            "The page did not finish loading in time. Try a simpler page or retry."
                        ) from exc

                    try:
                        await page.wait_for_load_state("networkidle", timeout=min(timeout_ms, 10_000))
                    except PlaywrightTimeoutError:
                        # Long-polling and analytics requests often prevent network
                        # idle; the DOM is already usable, so continue after settling.
                        pass

                    if settings.url_capture_settle_ms > 0:
                        await page.wait_for_timeout(settings.url_capture_settle_ms)

                    if blocked:
                        raise UrlValidationError(blocked[0])

                    accessibility = None
                    if settings.url_accessibility_enabled:
                        accessibility = await collect_accessibility(
                            page,
                            timeout_seconds=settings.url_accessibility_timeout_seconds,
                            max_rules=settings.url_accessibility_max_rules,
                        )

                    data = await page.screenshot(type="png", full_page=False)
                    final_url = page.url
                    title = await page.title()
                finally:
                    await browser.close()
        except UrlValidationError:
            raise
        except UrlCaptureError:
            raise
        except PlaywrightError as exc:
            message = str(exc)
            if "Executable doesn't exist" in message or "playwright install" in message:
                raise UrlCaptureUnavailableError(
                    "The headless browser is not installed. Run "
                    "`playwright install chromium` in the backend environment."
                ) from exc
            if blocked:
                raise UrlValidationError(blocked[0]) from exc
            logger.warning("Playwright capture failed for %s: %s", validation.host, exc)
            raise UrlCaptureError(
                "The page could not be captured. Check that the URL is publicly reachable."
            ) from exc

        if not data:
            raise UrlCaptureError("The browser returned an empty screenshot.")
        return CapturedPage(
            data=data,
            final_url=final_url,
            title=title,
            width=width,
            height=height,
            accessibility=accessibility,
        )


def build_url_capturer(settings: Settings) -> UrlCapturer:
    return PlaywrightUrlCapturer(settings)


def suggested_page_name(title: str, final_url: str) -> str:
    """Derive a readable audit name from the page title or hostname."""
    cleaned = " ".join((title or "").split())
    cleaned = cleaned.strip(" -|–—")
    if len(cleaned) > 80:
        cleaned = cleaned[:80].rsplit(" ", 1)[0]
    if cleaned:
        return cleaned
    host = urlsplit(final_url).hostname or "web page"
    return host


def suggested_filename(final_url: str) -> str:
    host = urlsplit(final_url).hostname or "page"
    slug = re.sub(r"[^a-z0-9.-]+", "-", host.lower()).strip("-.")
    return f"{slug or 'page'}.png"
