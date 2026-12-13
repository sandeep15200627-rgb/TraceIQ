import asyncio
import json

import httpx

from app.core.config import get_settings
from app.schemas.intelligence import AnalysisResult


class GeminiFailure(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def _response_schema(categories: list[str]) -> dict:
    return {
        "type": "object",
        "properties": {
            "summary": {"type": "string", "description": "Evidence-based summary of this attempt."},
            "findings": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "category": {"type": "string", "enum": categories},
                        "concept": {
                            "type": "string",
                            "description": "Known concept name or empty string.",
                        },
                        "explanation": {"type": "string"},
                        "reasoning_gap": {"type": "string"},
                        "evidence": {
                            "type": "string",
                            "description": "Quote or identify exact supplied evidence.",
                        },
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    },
                    "required": [
                        "category",
                        "concept",
                        "explanation",
                        "reasoning_gap",
                        "evidence",
                        "confidence",
                    ],
                },
            },
        },
        "required": ["summary", "findings"],
    }


async def analyze_with_gemini(prompt: str, categories: list[str]) -> AnalysisResult:
    settings = get_settings()
    if settings.gemini_api_key is None or not settings.gemini_api_key.get_secret_value().strip():
        raise GeminiFailure("not_configured")
    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    body = {
        "model": settings.gemini_model,
        "input": prompt,
        "store": False,
        "response_format": {
            "type": "text",
            "mime_type": "application/json",
            "schema": _response_schema(categories),
        },
    }
    headers = {"x-goog-api-key": settings.gemini_api_key.get_secret_value()}
    timeout = httpx.Timeout(settings.gemini_timeout_seconds)
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(2):
            try:
                response = await client.post(url, headers=headers, json=body)
                if response.status_code in {408, 429} or response.status_code >= 500:
                    if attempt == 0:
                        await asyncio.sleep(0.35)
                        continue
                    code = "rate_limited" if response.status_code == 429 else "provider_unavailable"
                    raise GeminiFailure(code)
                if response.status_code >= 400:
                    raise GeminiFailure("provider_rejected_request")
                payload = response.json()
                texts = [
                    content["text"]
                    for step in payload.get("steps", [])
                    if step.get("type") == "model_output"
                    for content in step.get("content", [])
                    if content.get("type") == "text" and isinstance(content.get("text"), str)
                ]
                if not texts:
                    raise GeminiFailure("empty_model_response")
                return AnalysisResult.model_validate_json("\n".join(texts))
            except GeminiFailure:
                raise
            except httpx.TimeoutException as exc:
                if attempt == 0:
                    await asyncio.sleep(0.35)
                    continue
                raise GeminiFailure("timeout") from exc
            except httpx.RequestError as exc:
                if attempt == 0:
                    await asyncio.sleep(0.35)
                    continue
                raise GeminiFailure("provider_unavailable") from exc
            except (ValueError, json.JSONDecodeError) as exc:
                raise GeminiFailure("invalid_model_output") from exc
    raise GeminiFailure("provider_unavailable")
