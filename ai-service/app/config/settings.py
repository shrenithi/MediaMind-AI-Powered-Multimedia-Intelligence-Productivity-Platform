from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ai_service_port: int = 8001
    internal_api_key: str = "mediamind-internal-shared-secret"
    whisper_model: str = "tiny"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    whisper_enabled: bool = True
    storage_root: str = "../storage"

    # Optional OpenAI-compatible external LLM adapter
    ai_llm_provider: str = "local"  # 'local' or 'openai_compatible'
    ai_llm_api_key: str = ""
    ai_llm_base_url: str = "https://api.openai.com/v1"
    ai_llm_model: str = "gpt-4o-mini"

    model_config = {
        "env_file": ".env",
        "extra": "ignore",
    }


@lru_cache
def get_settings() -> Settings:
    return Settings()
