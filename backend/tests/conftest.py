from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.application import create_app
from app.services.vision import MockVisionProvider


@pytest.fixture()
def app(tmp_path):
    return create_app(
        database_path=tmp_path / "test.db",
        upload_dir=tmp_path / "uploads",
        vision_provider=MockVisionProvider(),
    )


@pytest.fixture()
def client(app):
    with TestClient(app) as test_client:
        yield test_client
