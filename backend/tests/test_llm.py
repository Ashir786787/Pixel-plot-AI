from __future__ import annotations

import asyncio
import json

import httpx
import pytest

from app.core.config import Settings
from app.services.llm import (
    GeminiJsonClient,
    GroqJsonClient,
    ImagePayload,
    VisionConfigurationError,
    VisionParseError,
    VisionRateLimitError,
    VisionTimeoutError,
    build_json_client,
)

PROMPT = "Return a JSON object."
TEXT = "Describe this interface."
IMAGE = ImagePayload(data=b"\x89PNG\r\n", mime_type="image/png")


def _gemini_response(payload: dict) -> httpx.Response:
    return httpx.Response(
        200,
        json={
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {"text": "Here is the result:"},
                            {"text": json.dumps(payload)},
                        ]
                    }
                }
            ]
        },
    )


def test_gemini_client_sends_image_and_parses_json() -> None:
    captured: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["key"] = request.headers["x-goog-api-key"]
        captured["body"] = json.loads(request.content)
        return _gemini_response({"summary": "Gemini works."})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    gemini = GeminiJsonClient("gemini-key", "gemini-test", client=client)

    result = asyncio.run(
        gemini.complete_json(system_prompt=PROMPT, user_text=TEXT, image=IMAGE)
    )
    asyncio.run(client.aclose())

    assert result == {"summary": "Gemini works."}
    assert "models/gemini-test:generateContent" in captured["url"]
    assert captured["key"] == "gemini-key"
    body = captured["body"]
    assert body["systemInstruction"]["parts"][0]["text"] == PROMPT
    assert body["generationConfig"]["responseMimeType"] == "application/json"
    parts = body["contents"][0]["parts"]
    assert parts[0]["text"] == TEXT
    assert parts[1]["inlineData"]["mimeType"] == "image/png"
    assert parts[1]["inlineData"]["data"]


def test_gemini_client_tolerates_fenced_json_and_plain_text_parts() -> None:
    content = "```json\n" + json.dumps({"ok": True}) + "\n```"

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": content}]}}]},
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    gemini = GeminiJsonClient("key", "model", client=client)
    result = asyncio.run(gemini.complete_json(system_prompt=PROMPT, user_text=TEXT))
    asyncio.run(client.aclose())
    assert result == {"ok": True}


def test_gemini_client_maps_errors() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"retry-after": "12"}, json={})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    gemini = GeminiJsonClient("key", "model", client=client)
    with pytest.raises(VisionRateLimitError) as exc:
        asyncio.run(gemini.complete_json(system_prompt=PROMPT, user_text=TEXT))
    assert exc.value.retry_after == 12
    assert exc.value.status_code == 503
    asyncio.run(client.aclose())


def test_gemini_client_rejects_missing_content() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"candidates": []})

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    gemini = GeminiJsonClient("key", "model", client=client)
    with pytest.raises(VisionParseError):
        asyncio.run(gemini.complete_json(system_prompt=PROMPT, user_text=TEXT))
    asyncio.run(client.aclose())


def test_gemini_client_requires_a_key() -> None:
    with pytest.raises(VisionConfigurationError):
        GeminiJsonClient("", "model")


def test_clients_map_timeouts(monkeypatch) -> None:
    class TimeoutClient(httpx.AsyncClient):
        async def post(self, *args, **kwargs):
            raise httpx.ReadTimeout("slow")

    client = TimeoutClient(transport=httpx.MockTransport(lambda request: httpx.Response(200)))
    gemini = GeminiJsonClient("key", "model", client=client)
    with pytest.raises(VisionTimeoutError):
        asyncio.run(gemini.complete_json(system_prompt=PROMPT, user_text=TEXT))
    asyncio.run(client.aclose())


def test_build_json_client_returns_the_configured_adapter() -> None:
    gemini = build_json_client(
        Settings(vision_provider="gemini", gemini_api_key="key", gemini_vision_model="g-model")
    )
    assert isinstance(gemini, GeminiJsonClient)
    assert gemini.model == "g-model"

    groq = build_json_client(
        Settings(vision_provider="groq", groq_api_key="key", groq_vision_model="q-model")
    )
    assert isinstance(groq, GroqJsonClient)
    assert groq.model == "q-model"

    with pytest.raises(VisionConfigurationError):
        build_json_client(Settings(vision_provider="mock"))
    with pytest.raises(VisionConfigurationError):
        build_json_client(Settings(vision_provider="unknown"))
