from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.core.config import Settings
from app.services.vision import MockVisionProvider
from tests.helpers import authenticate, create_member, login


@pytest.fixture()
def app(tmp_path):
    return create_app(
        settings_override=Settings(vision_provider="mock"),
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
    )


@pytest.fixture()
def client(app):
    with TestClient(app) as test_client:
        authenticate(test_client)
        yield test_client


@pytest.fixture()
def member_client(app, client):
    """Authenticated member account in the same workspace as `client`."""
    create_member(client)
    with TestClient(app) as member:
        login(member, email="member@example.com", password="test-member-password")
        yield member
