"""Test helper functions."""

from __future__ import annotations

import io

from PIL import Image

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "test-admin-password"
MEMBER_EMAIL = "member@example.com"
MEMBER_PASSWORD = "test-member-password"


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


def setup_admin(client, *, email: str = ADMIN_EMAIL, password: str = ADMIN_PASSWORD) -> dict:
    """Create the first workspace admin and keep the returned cookie."""
    response = client.post(
        "/api/auth/setup",
        json={
            "email": email,
            "password": password,
            "displayName": "Test Admin",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["user"]


def login(client, *, email: str = ADMIN_EMAIL, password: str = ADMIN_PASSWORD) -> dict:
    response = client.post(
        "/api/auth/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["user"]


def create_member(
    client,
    *,
    email: str = MEMBER_EMAIL,
    password: str = MEMBER_PASSWORD,
    display_name: str = "Test Member",
) -> dict:
    response = client.post(
        "/api/admin/users",
        json={
            "email": email,
            "password": password,
            "displayName": display_name,
            "role": "member",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def authenticate(client) -> None:
    """Set up the workspace admin and keep the session cookie on the client."""
    setup_admin(client)
