import json
import logging
from typing import Any, Dict, Optional
import httpx

from app.config.settings import get_settings

logger = logging.getLogger(__name__)


class LlmAdapter:
    """Optional external OpenAI-compatible LLM adapter with deterministic local fallback."""

    def is_external_enabled(self) -> bool:
        settings = get_settings()
        return (
            settings.ai_llm_provider == "openai_compatible"
            and bool(settings.ai_llm_api_key.strip())
        )

    def chat_json(self, system_prompt: str, user_prompt: str) -> Optional[Dict[str, Any]]:
        if not self.is_external_enabled():
            return None
        settings = get_settings()
        url = settings.ai_llm_base_url.rstrip("/") + "/chat/completions"
        headers = {
            "Authorization": f"Bearer {settings.ai_llm_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": settings.ai_llm_model,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        try:
            with httpx.Client(timeout=45.0) as client:
                resp = client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                content = resp.json()["choices"][0]["message"]["content"]
                return json.loads(content)
        except Exception as exc:
            logger.warning("External LLM call failed, falling back to local NLP: %s", exc)
            return None
