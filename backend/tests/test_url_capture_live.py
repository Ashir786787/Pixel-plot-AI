from __future__ import annotations

import asyncio
import functools
import http.server
import threading
from dataclasses import replace
from pathlib import Path

import pytest

from app.core.config import settings as default_settings
from app.services.url_capture import PlaywrightUrlCapturer, UrlCaptureUnavailableError
from app.services.url_guard import UrlValidationError


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # noqa: A002
        pass


@pytest.fixture()
def local_site(tmp_path: Path):
    (tmp_path / "index.html").write_text(
        "<!doctype html><html><head><title>Local Audit</title></head>"
        "<body><h1 style='font-family:sans-serif'>Local page</h1></body></html>",
        encoding="utf-8",
    )
    handler = functools.partial(QuietHandler, directory=str(tmp_path))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield server.server_address[1]
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


def test_playwright_captures_a_local_page(local_site: int) -> None:
    port = local_site
    settings = replace(
        default_settings,
        url_capture_allow_private=True,
        url_capture_allowed_ports=(port,),
        url_capture_timeout_seconds=20,
        url_capture_settle_ms=0,
    )
    capturer = PlaywrightUrlCapturer(settings)

    try:
        result = asyncio.run(
            capturer.capture(f"http://127.0.0.1:{port}/", "800 x 600")
        )
    except UrlCaptureUnavailableError as exc:
        pytest.skip(str(exc))

    assert result.data.startswith(b"\x89PNG")
    assert len(result.data) > 500
    assert result.title == "Local Audit"
    assert (result.width, result.height) == (800, 600)
    assert result.final_url.startswith(f"http://127.0.0.1:{port}")
    assert result.accessibility is not None
    assert result.accessibility.status == "complete"
    assert result.accessibility.violation_count >= 1
    assert any(
        violation.id == "html-has-lang"
        for violation in result.accessibility.violations
    )


def test_playwright_blocks_private_targets_by_default(local_site: int) -> None:
    port = local_site
    capturer = PlaywrightUrlCapturer(default_settings)
    with pytest.raises(UrlValidationError):
        asyncio.run(capturer.capture(f"http://127.0.0.1:{port}/", "800 x 600"))
