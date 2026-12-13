import asyncio
import json

import httpx
import pytest

from app.ai.gemini import GeminiFailure, analyze_with_gemini
from app.core.config import get_settings


def test_gemini_uses_private_structured_interaction(monkeypatch):
    get_settings.cache_clear()
    monkeypatch.setenv("GEMINI_API_KEY", "test-secret-value")
    calls = []
    result_json = {
        "summary": "A recorded boundary issue is supported by the loop condition.",
        "findings": [
            {
                "category": "boundary_condition",
                "concept": "Binary Search",
                "explanation": "Equality is not included.",
                "reasoning_gap": "The interval invariant was not written down.",
                "evidence": "while left < right:",
                "confidence": 0.8,
            }
        ],
    }

    async def fake_post(self, url, *, headers, json):
        calls.append((url, headers, json))
        request = httpx.Request("POST", url)
        return httpx.Response(
            200,
            json={
                "steps": [
                    {
                        "type": "model_output",
                        "content": [{"type": "text", "text": json_module.dumps(result_json)}],
                    }
                ]
            },
            request=request,
        )

    json_module = json
    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    try:
        result = asyncio.run(analyze_with_gemini("review this attempt", ["boundary_condition"]))
        assert result.findings[0].category == "boundary_condition"
        url, headers, body = calls[0]
        assert url == "https://generativelanguage.googleapis.com/v1beta/interactions"
        assert "test-secret-value" not in url
        assert headers["x-goog-api-key"] == "test-secret-value"
        assert body["store"] is False
        assert body["response_format"]["mime_type"] == "application/json"
        assert body["response_format"]["schema"]["properties"]["findings"]["items"]["properties"][
            "category"
        ]["enum"] == ["boundary_condition"]
    finally:
        get_settings.cache_clear()


def test_gemini_rate_limit_retries_once_and_returns_safe_error(monkeypatch):
    get_settings.cache_clear()
    monkeypatch.setenv("GEMINI_API_KEY", "test-secret-value")
    calls = 0

    async def fake_post(self, url, *, headers, json):
        nonlocal calls
        calls += 1
        return httpx.Response(429, request=httpx.Request("POST", url))

    async def no_wait(_duration):
        return None

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    monkeypatch.setattr("app.ai.gemini.asyncio.sleep", no_wait)
    try:
        with pytest.raises(GeminiFailure) as raised:
            asyncio.run(analyze_with_gemini("review", ["boundary_condition"]))
        assert raised.value.code == "rate_limited"
        assert calls == 2
    finally:
        get_settings.cache_clear()
