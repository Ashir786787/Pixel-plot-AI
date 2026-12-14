"""Assistant conversation isolation, persistence, and audit context."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.helpers import png_bytes


def upload(client):
    response = client.post(
        "/api/audits/upload",
        files={"file": ("screen.png", png_bytes(), "image/png")},
        data={"viewport": "1440 x 900"},
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_chat_requires_authentication(app) -> None:
    with TestClient(app) as anonymous:
        assert anonymous.get("/api/chat/messages").status_code == 401
        assert (
            anonymous.post("/api/chat/messages", json={"message": "Hello"}).status_code
            == 401
        )
        assert anonymous.delete("/api/chat/messages").status_code == 401


def test_chat_persists_and_isolates_messages(client, member_client) -> None:
    empty = client.get("/api/chat/messages")
    assert empty.status_code == 200
    assert empty.json() == []

    turn = client.post(
        "/api/chat/messages", json={"message": "What should I fix first?"}
    )
    assert turn.status_code == 201, turn.text
    body = turn.json()
    assert body["message"]["role"] == "user"
    assert body["message"]["content"] == "What should I fix first?"
    assert body["reply"]["role"] == "assistant"
    assert body["reply"]["content"].strip()

    transcript = client.get("/api/chat/messages").json()
    assert [item["role"] for item in transcript] == ["user", "assistant"]

    # A member account has a separate transcript.
    assert member_client.get("/api/chat/messages").json() == []

    cleared = client.delete("/api/chat/messages")
    assert cleared.status_code == 204
    assert client.get("/api/chat/messages").json() == []
    # Clearing one account never clears another account's conversation.
    member_client.post("/api/chat/messages", json={"message": "Keep this"})
    client.delete("/api/chat/messages")
    assert len(member_client.get("/api/chat/messages").json()) == 2


def test_chat_uses_the_requested_audit_as_context(client) -> None:
    report = upload(client)
    turn = client.post(
        "/api/chat/messages",
        json={"message": "Summarise the biggest issue.", "auditId": report["id"]},
    )
    assert turn.status_code == 201, turn.text
    body = turn.json()
    assert body["message"]["auditId"] == report["id"]
    # The offline assistant names the analysis it was given.
    assert report["name"] in body["reply"]["content"]


def test_members_cannot_attach_another_users_audit(client, member_client) -> None:
    report = upload(client)
    response = member_client.post(
        "/api/chat/messages",
        json={"message": "Tell me about this.", "auditId": report["id"]},
    )
    assert response.status_code == 404
    assert member_client.get("/api/chat/messages").json() == []


def test_unknown_audit_context_is_rejected(client) -> None:
    response = client.post(
        "/api/chat/messages",
        json={"message": "Hello", "auditId": "aud-missing"},
    )
    assert response.status_code == 404
