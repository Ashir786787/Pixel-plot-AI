"""Test helper functions."""

from __future__ import annotations

import io

from PIL import Image


def png_bytes(
    width: int = 800,
    height: int = 600,
    *,
    mode: str = "RGB",
    color: tuple[int, ...] = (240, 244, 250),
) -> bytes:
    image = Image.new(mode, (width, height), color)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def jpeg_bytes(width: int = 800, height: int = 600) -> bytes:
    image = Image.new("RGB", (width, height), (30, 60, 120))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    return buffer.getvalue()
