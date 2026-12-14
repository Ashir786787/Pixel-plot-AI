"""Local password hashing and opaque session tokens.

The workspace uses standard-library primitives only: PBKDF2-HMAC-SHA256 for
passwords and random bearer tokens stored as SHA-256 hashes. A session token is
never persisted in plain text, so a database copy cannot be replayed as a login.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

SESSION_COOKIE = "pixelplot_session"
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
PASSWORD_ITERATIONS = 240_000
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 200
EMAIL_MAX_LENGTH = 254

_EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class AuthValidationError(ValueError):
    """Raised when an email or password does not meet the local rules."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def to_iso(value: datetime) -> str:
    return value.isoformat(timespec="seconds").replace("+00:00", "Z")


def now_iso() -> str:
    return to_iso(utc_now())


def session_expiry_iso() -> str:
    return to_iso(utc_now() + timedelta(seconds=SESSION_TTL_SECONDS))


def normalise_email(email: str) -> str:
    return email.strip().lower()


def validate_email(email: str) -> str:
    normalised = normalise_email(email)
    if len(normalised) > EMAIL_MAX_LENGTH or not _EMAIL_PATTERN.match(normalised):
        raise AuthValidationError("Enter a valid email address.")
    return normalised


def validate_password(password: str) -> str:
    if len(password) < PASSWORD_MIN_LENGTH:
        raise AuthValidationError(
            f"Password must be at least {PASSWORD_MIN_LENGTH} characters long."
        )
    if len(password) > PASSWORD_MAX_LENGTH:
        raise AuthValidationError(
            f"Password must be {PASSWORD_MAX_LENGTH} characters or fewer."
        )
    return password


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS
    )
    return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt_hex, digest_hex = stored.split("$")
        if algorithm != "pbkdf2_sha256":
            return False
        expected = bytes.fromhex(digest_hex)
        actual = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations)
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


def new_session_token() -> str:
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
