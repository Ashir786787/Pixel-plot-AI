from __future__ import annotations

import io

import pytest
from PIL import Image

from app.services.image_processing import ImageValidationError, process_image, safe_filename

from tests.helpers import jpeg_bytes, png_bytes

LIMITS = {"max_bytes": 8 * 1024 * 1024, "max_pixels": 40_000_000, "max_dimension": 2048}


def test_png_is_validated_and_flattened() -> None:
    image = Image.new("RGBA", (800, 600), (255, 0, 0, 80))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")

    processed = process_image(buffer.getvalue(), "shot.png", **LIMITS)
    assert processed.mime_type == "image/png"
    assert processed.extension == ".png"
    assert processed.original_format == "PNG"
    assert (processed.original_width, processed.original_height) == (800, 600)

    reopened = Image.open(io.BytesIO(processed.data))
    assert reopened.mode == "RGB"


def test_jpeg_is_preserved() -> None:
    processed = process_image(jpeg_bytes(), "shot.jpg", **LIMITS)
    assert processed.mime_type == "image/jpeg"
    assert processed.extension == ".jpg"
    assert processed.width == 800


def test_large_image_is_resized_while_preserving_aspect_ratio() -> None:
    processed = process_image(
        png_bytes(800, 400),
        "wide.png",
        max_bytes=8 * 1024 * 1024,
        max_pixels=40_000_000,
        max_dimension=200,
    )
    assert (processed.width, processed.height) == (200, 100)


def test_non_image_is_rejected() -> None:
    with pytest.raises(ImageValidationError) as exc:
        process_image(b"this is not an image", "notes.png", **LIMITS)
    assert exc.value.status_code == 415


def test_unsupported_format_is_rejected() -> None:
    buffer = io.BytesIO()
    Image.new("RGB", (800, 600), (10, 20, 30)).save(buffer, format="GIF")
    with pytest.raises(ImageValidationError) as exc:
        process_image(buffer.getvalue(), "animation.gif", **LIMITS)
    assert exc.value.status_code == 415


def test_tiny_image_is_rejected() -> None:
    with pytest.raises(ImageValidationError) as exc:
        process_image(png_bytes(32, 32), "tiny.png", **LIMITS)
    assert exc.value.status_code == 400


def test_file_size_limit_is_enforced() -> None:
    data = png_bytes(800, 600)
    with pytest.raises(ImageValidationError) as exc:
        process_image(
            data,
            "large.png",
            max_bytes=len(data) - 1,
            max_pixels=40_000_000,
            max_dimension=2048,
        )
    assert exc.value.status_code == 413


def test_pixel_limit_is_enforced() -> None:
    with pytest.raises(ImageValidationError) as exc:
        process_image(
            png_bytes(800, 600),
            "many-pixels.png",
            max_bytes=8 * 1024 * 1024,
            max_pixels=1000,
            max_dimension=2048,
        )
    assert exc.value.status_code == 413


def test_empty_file_is_rejected() -> None:
    with pytest.raises(ImageValidationError):
        process_image(b"", "empty.png", **LIMITS)


def test_filename_sanitisation_is_cross_platform() -> None:
    assert safe_filename("C:\\Users\\me\\shot.png") == "shot.png"
    assert safe_filename("../../secret.png") == "secret.png"
    assert safe_filename("not<>allowed?.png") == "notallowed.png"
