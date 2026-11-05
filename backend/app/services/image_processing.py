"""Image validation and normalisation.

Uploaded files are never trusted by extension or browser-provided MIME type.
Pillow must be able to decode the file, and the decoded format must be PNG or
JPEG. Images are EXIF-rotated, flattened onto white (for transparent PNGs),
and resized down to a bounded long edge before being sent to the provider.
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"PNG": ".png", "JPEG": ".jpg"}
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/jpg"}
MIN_IMAGE_DIMENSION = 64


class ImageValidationError(Exception):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class ProcessedImage:
    data: bytes
    mime_type: str
    extension: str
    width: int
    height: int
    original_width: int
    original_height: int
    original_format: str
    original_size_bytes: int


def _open_and_verify(raw: bytes) -> Image.Image:
    try:
        image = Image.open(io.BytesIO(raw))
        image.verify()
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError) as exc:
        raise ImageValidationError(
            "The file is not a valid image. Upload a PNG or JPEG screenshot.",
            status_code=415,
        ) from exc

    try:
        return Image.open(io.BytesIO(raw))
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError) as exc:
        raise ImageValidationError(
            "The image could not be decoded. Upload a PNG or JPEG screenshot.",
            status_code=415,
        ) from exc


def process_image(
    raw: bytes,
    filename: str,
    *,
    max_bytes: int,
    max_pixels: int,
    max_dimension: int,
) -> ProcessedImage:
    if not raw:
        raise ImageValidationError("The uploaded file is empty.")

    if len(raw) > max_bytes:
        raise ImageValidationError(
            f"Image is larger than the {max_bytes / (1024 * 1024):.0f} MB limit.",
            status_code=413,
        )

    image = _open_and_verify(raw)
    source_format = (image.format or "").upper()
    if source_format not in ALLOWED_FORMATS:
        raise ImageValidationError(
            f"Unsupported image format ({source_format or 'unknown'}). "
            "Upload a PNG or JPEG screenshot.",
            status_code=415,
        )

    original_width, original_height = image.size
    if original_width < MIN_IMAGE_DIMENSION or original_height < MIN_IMAGE_DIMENSION:
        raise ImageValidationError(
            f"Image is too small ({original_width}x{original_height}). "
            f"Minimum dimensions are {MIN_IMAGE_DIMENSION}x{MIN_IMAGE_DIMENSION}.",
            status_code=400,
        )
    if original_width * original_height > max_pixels:
        raise ImageValidationError(
            "Image dimensions are too large. Upload a screenshot under "
            f"{max_pixels // 1_000_000} megapixels.",
            status_code=413,
        )

    try:
        image = ImageOps.exif_transpose(image)
        image.load()
    except (OSError, ValueError) as exc:
        raise ImageValidationError(
            "The image could not be processed. Try exporting it again.",
            status_code=415,
        ) from exc

    has_alpha = image.mode in {"RGBA", "LA"} or (
        image.mode == "P" and "transparency" in image.info
    )
    if has_alpha:
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.getchannel("A"))
        image = background
    else:
        image = image.convert("RGB")

    if max(image.size) > max_dimension:
        ratio = max_dimension / max(image.size)
        resized = (
            max(1, round(image.width * ratio)),
            max(1, round(image.height * ratio)),
        )
        image = image.resize(resized, Image.Resampling.LANCZOS)

    extension = ALLOWED_FORMATS[source_format]
    mime_type = "image/png" if source_format == "PNG" else "image/jpeg"
    output = io.BytesIO()
    if source_format == "PNG":
        image.save(output, format="PNG", optimize=True)
    else:
        image.save(output, format="JPEG", quality=90, optimize=True, progressive=True)

    data = output.getvalue()

    # A dense PNG can exceed the provider/upload limit even after resizing.
    # Fall back to JPEG rather than rejecting an otherwise valid screenshot.
    if len(data) > max_bytes:
        output = io.BytesIO()
        image.save(output, format="JPEG", quality=85, optimize=True, progressive=True)
        data = output.getvalue()
        extension = ".jpg"
        mime_type = "image/jpeg"

    if len(data) > max_bytes:
        raise ImageValidationError(
            "The processed image is still too large. Crop the screenshot and try again.",
            status_code=413,
        )

    return ProcessedImage(
        data=data,
        mime_type=mime_type,
        extension=extension,
        width=image.width,
        height=image.height,
        original_width=original_width,
        original_height=original_height,
        original_format=source_format,
        original_size_bytes=len(raw),
    )


def safe_filename(filename: str | None) -> str:
    """Return a display-safe basename without any path components."""
    normalised = (filename or "screenshot").replace("\\", "/")
    name = Path(normalised).name
    cleaned = "".join(
        character for character in name if character.isalnum() or character in "._- "
    ).strip()
    return cleaned or "screenshot"
