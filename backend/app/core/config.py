"""Application configuration loaded from environment variables.

The backend deliberately never exposes provider API keys to the frontend.
Copy `.env.example` to `.env` (project root or backend directory) and adjust
the values before starting the API.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from importlib.util import find_spec
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent

# Load backend/.env first, then the project-root .env as a fallback. Existing
# environment variables always win, which keeps CI and production overrides
# predictable.
load_dotenv(BACKEND_DIR / ".env", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)


def _cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _cors_origin_regex() -> str:
    # Allow local dev origins on any port (Vite port changes, preview builds,
    # or a different local setup) without opening the API to remote origins.
    return os.getenv(
        "CORS_ORIGIN_REGEX",
        r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$",
    )


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}") from exc


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return float(raw)
    except ValueError as exc:
        raise ValueError(f"{name} must be a number, got {raw!r}") from exc


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_ports(name: str, default: tuple[int, ...]) -> tuple[int, ...]:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    ports: list[int] = []
    for item in raw.split(","):
        value = item.strip()
        if not value:
            continue
        try:
            port = int(value)
        except ValueError as exc:
            raise ValueError(f"{name} must be a comma-separated list of ports") from exc
        if not 1 <= port <= 65535:
            raise ValueError(f"{name} contains an invalid port: {port}")
        ports.append(port)
    if not ports:
        raise ValueError(f"{name} must contain at least one port")
    return tuple(dict.fromkeys(ports))


def _database_path() -> Path:
    """Resolve DATABASE_URL to a local SQLite file.

    Supported forms:
      sqlite:///./pixelpilot.db      relative to the backend directory
      sqlite:////absolute/path.db    absolute POSIX path
      /absolute/path.db              absolute path
    """
    raw = os.getenv("DATABASE_URL", "sqlite:///./pixelpilot.db").strip()
    if raw.startswith("sqlite:///"):
        raw = raw.removeprefix("sqlite:///")
    elif raw.startswith("sqlite://"):
        raw = raw.removeprefix("sqlite://")

    path = Path(raw)
    if not path.is_absolute():
        path = BACKEND_DIR / path
    return path


@dataclass(frozen=True)
class Settings:
    app_name: str = "PixelPilot AI"
    version: str = "1.0.0"
    environment: str = field(default_factory=lambda: os.getenv("APP_ENV", "development"))
    cors_origins: list[str] = field(default_factory=_cors_origins)
    cors_origin_regex: str = field(default_factory=_cors_origin_regex)

    # Self-service registration. The first account is always created through the
    # first-run setup screen and becomes the admin; signup only adds members.
    allow_signup: bool = field(
        default_factory=lambda: _env_bool("ALLOW_SIGNUP", True)
    )

    # Vision provider. "mock" works fully offline; "groq" requires an API key.
    vision_provider: str = field(
        default_factory=lambda: os.getenv("VISION_PROVIDER", "mock").strip().lower()
    )
    groq_api_key: str = field(default_factory=lambda: os.getenv("GROQ_API_KEY", "").strip())
    groq_vision_model: str = field(
        default_factory=lambda: os.getenv("GROQ_VISION_MODEL", "qwen/qwen3.8-27b").strip()
    )
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_vision_model: str = field(
        default_factory=lambda: os.getenv("GEMINI_VISION_MODEL", "gemini-2.5-flash").strip()
    )
    vision_timeout_seconds: float = field(
        default_factory=lambda: _env_float("VISION_TIMEOUT_SECONDS", 75.0)
    )
    max_completion_tokens: int = field(
        default_factory=lambda: _env_int("VISION_MAX_COMPLETION_TOKENS", 4096)
    )

    # Upload limits
    max_upload_mb: int = field(default_factory=lambda: _env_int("MAX_UPLOAD_MB", 8))
    max_image_pixels: int = field(
        default_factory=lambda: _env_int("MAX_IMAGE_PIXELS", 40_000_000)
    )
    max_image_dimension: int = field(
        default_factory=lambda: _env_int("MAX_IMAGE_DIMENSION", 2048)
    )

    # Persistence and files
    database_file: Path = field(default_factory=_database_path)
    storage_dir: Path = field(
        default_factory=lambda: Path(
            os.getenv("STORAGE_DIR", str(BACKEND_DIR / "storage"))
        ).resolve()
    )

    # Public URL capture (Playwright). SSRF protections are always applied;
    # `url_capture_allow_private` exists only for local integration tests.
    url_capture_enabled: bool = field(
        default_factory=lambda: _env_bool("URL_CAPTURE_ENABLED", True)
    )
    url_capture_timeout_seconds: float = field(
        default_factory=lambda: _env_float("URL_CAPTURE_TIMEOUT_SECONDS", 30.0)
    )
    url_capture_settle_ms: int = field(
        default_factory=lambda: _env_int("URL_CAPTURE_SETTLE_MS", 800)
    )
    url_capture_allow_private: bool = field(
        default_factory=lambda: _env_bool("URL_CAPTURE_ALLOW_PRIVATE", False)
    )
    url_capture_allowed_ports: tuple[int, ...] = field(
        default_factory=lambda: _env_ports("URL_CAPTURE_ALLOWED_PORTS", (80, 443))
    )
    url_capture_max_url_length: int = field(
        default_factory=lambda: _env_int("URL_CAPTURE_MAX_URL_LENGTH", 2048)
    )
    url_capture_default_width: int = field(
        default_factory=lambda: _env_int("URL_CAPTURE_DEFAULT_WIDTH", 1440)
    )
    url_capture_default_height: int = field(
        default_factory=lambda: _env_int("URL_CAPTURE_DEFAULT_HEIGHT", 900)
    )

    # Browser-derived accessibility checks (axe-core, vendored locally).
    url_accessibility_enabled: bool = field(
        default_factory=lambda: _env_bool("URL_ACCESSIBILITY_ENABLED", True)
    )
    url_accessibility_timeout_seconds: float = field(
        default_factory=lambda: _env_float("URL_ACCESSIBILITY_TIMEOUT_SECONDS", 15.0)
    )
    url_accessibility_max_rules: int = field(
        default_factory=lambda: _env_int("URL_ACCESSIBILITY_MAX_RULES", 20)
    )

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def upload_dir(self) -> Path:
        return self.storage_dir / "uploads"

    @property
    def url_capture_ready(self) -> bool:
        """Whether the capture dependency is importable.

        The Chromium binary is installed separately with
        `python -m playwright install chromium`; a missing binary is reported
        as a 503 at capture time.
        """
        if not self.url_capture_enabled:
            return False
        try:
            import playwright  # noqa: F401
        except ImportError:
            return False
        return True

    @property
    def vision_ready(self) -> bool:
        if self.vision_provider == "mock":
            return True
        if self.vision_provider == "groq":
            return bool(self.groq_api_key)
        if self.vision_provider == "gemini":
            return bool(self.gemini_api_key)
        return False

    @property
    def accessibility_ready(self) -> bool:
        return (BACKEND_DIR / "app" / "services" / "vendor" / "axe.min.js").is_file()

    @property
    def pdf_ready(self) -> bool:
        return find_spec("reportlab") is not None

    @property
    def vision_model(self) -> str:
        if self.vision_provider == "groq":
            return self.groq_vision_model
        if self.vision_provider == "gemini":
            return self.gemini_vision_model
        return "deterministic-mock-v1"


settings = Settings()
