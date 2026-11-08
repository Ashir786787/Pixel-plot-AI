from __future__ import annotations

import asyncio
import json

import httpx
import pytest

from app.core.config import Settings
from app.services.image_processing import ProcessedImage
from app.services.vision import (
    GroqVisionProvider,
    MockVisionProvider,
    VisionConfigurationError,
    VisionParseError,
    VisionRateLimitError,
    VisionProviderError,
    _extract_json_object,
    build_vision_provider,
)

IMAGE = ProcessedImage(
    data=b"fake-image-bytes",
    mime_type="image/png",
    extension=".png",
    width=1440,
    height=900,
    original_width=1440,
    original_height=900,
    original_format="PNG",
    original_size_bytes=16,
)

VALID_PAYLOAD = {
    "summary": "A clear summary of the interface.",
    "findings": [
        {
            "title": "Primary action is not prominent",
            "category": "visual-hierarchy",
            "severity": "High",
            "evidence": "The main button matches secondary controls in weight.",
            "impact": 4,
            "confidence": 4,
            "reach": 5,
            "recommendation": "Use a filled primary button with more surrounding space.",
        }
    ],
}


def groq_response(content: str) -> dict:
    return {"choices": [{"message": {"content": content}}]}


def run_analysis(provider: GroqVisionProvider):
    return asyncio.run(provider.analyze(IMAGE, "1440 x 900"))


def test_extract_json_handles_markdown_fences() -> None:
    fenced = "```json\n" + json.dumps(VALID_PAYLOAD) + "\n```"
    assert _extract_json_object(fenced)["summary"] == VALID_PAYLOAD["summary"]


def test_extract_json_rejects_non_json() -> None:
    with pytest.raises(VisionParseError):
        _extract_json_object("I cannot analyse this image.")


def test_groq_provider_parses_valid_response() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["authorization"] == "Bearer test-key"
        body = json.loads(request.content)
        assert body["model"] == "test-model"
        assert body["response_format"] == {"type": "json_object"}
        return httpx.Response(200, json=groq_response(json.dumps(VALID_PAYLOAD)))

    transport = httpx.MockTransport(handler)
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("test-key", "test-model", client=client)
    result = run_analysis(provider)
    asyncio.run(client.aclose())

    assert result.summary == VALID_PAYLOAD["summary"]
    assert len(result.findings) == 1
    assert result.findings[0].category.value == "visual-hierarchy"
    assert result.provider_name == "Groq vision"
    assert result.model == "test-model"


def test_groq_provider_maps_missing_key_to_configuration_error() -> None:
    with pytest.raises(VisionConfigurationError):
        GroqVisionProvider("", "test-model")


def test_groq_provider_maps_unauthorised_to_configuration_error() -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(401, json={}))
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("bad-key", "test-model", client=client)
    with pytest.raises(VisionConfigurationError):
        run_analysis(provider)
    asyncio.run(client.aclose())


def test_groq_provider_maps_rate_limit() -> None:
    transport = httpx.MockTransport(
        lambda request: httpx.Response(429, headers={"retry-after": "42"}, json={})
    )
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("test-key", "test-model", client=client)
    with pytest.raises(VisionRateLimitError) as exc:
        run_analysis(provider)
    assert exc.value.retry_after == 42
    asyncio.run(client.aclose())


def test_groq_provider_maps_server_error() -> None:
    transport = httpx.MockTransport(lambda request: httpx.Response(500, json={}))
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("test-key", "test-model", client=client)
    with pytest.raises(VisionProviderError):
        run_analysis(provider)
    asyncio.run(client.aclose())


def test_groq_provider_rejects_invalid_finding_payload() -> None:
    payload = {
        "summary": "Summary",
        "findings": [{"title": "Too short", "category": "visual-hierarchy"}],
    }
    transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=groq_response(json.dumps(payload)))
    )
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("test-key", "test-model", client=client)
    with pytest.raises(VisionParseError):
        run_analysis(provider)
    asyncio.run(client.aclose())


def test_groq_provider_drops_only_the_invalid_findings() -> None:
    payload = {
        "summary": "Summary",
        "findings": [
            VALID_PAYLOAD["findings"][0],
            {"title": "Missing its category", "severity": "Low"},
        ],
    }
    transport = httpx.MockTransport(
        lambda request: httpx.Response(200, json=groq_response(json.dumps(payload)))
    )
    client = httpx.AsyncClient(transport=transport)
    provider = GroqVisionProvider("test-key", "test-model", client=client)
    result = run_analysis(provider)
    asyncio.run(client.aclose())

    assert len(result.findings) == 1
    assert result.findings[0].category.value == "visual-hierarchy"
    assert result.dropped_findings == 1
    assert result.summary == "Summary"


def test_mock_provider_covers_all_categories() -> None:
    result = asyncio.run(MockVisionProvider().analyze(IMAGE, "1440 x 900"))
    categories = {finding.category.value for finding in result.findings}
    assert categories == {
        "visual-hierarchy",
        "spacing-alignment",
        "typography-readability",
        "consistency",
        "accessibility",
        "usability-conversion",
    }


def test_provider_factory_defaults_to_mock_and_validates_unknown() -> None:
    assert isinstance(build_vision_provider(Settings(vision_provider="mock")), MockVisionProvider)
    with pytest.raises(VisionConfigurationError):
        build_vision_provider(Settings(vision_provider="unknown"))
    with pytest.raises(VisionConfigurationError):
        build_vision_provider(Settings(vision_provider="groq", groq_api_key=""))
