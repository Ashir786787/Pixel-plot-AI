import os
from dataclasses import dataclass, field


def _cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "http://localhost:5173")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@dataclass
class Settings:
    app_name: str = "PixelPilot AI"
    version: str = "0.1.0"
    environment: str = os.getenv("APP_ENV", "development")
    cors_origins: list[str] = field(default_factory=_cors_origins)


settings = Settings()
