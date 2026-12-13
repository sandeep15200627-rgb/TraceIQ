from functools import lru_cache

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    app_name: str = "TraceIQ"
    api_prefix: str = "/api/v1"
    secret_key: SecretStr = SecretStr("unsafe-development-key-change-before-deploying")
    access_token_expire_minutes: int = 30
    database_url: str = "postgresql+psycopg://traceiq:traceiq@localhost:5432/traceiq"
    frontend_origins: str = "http://localhost:5173"
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-3.8-flash"
    gemini_timeout_seconds: float = 25

    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    @model_validator(mode="after")
    def validate_runtime_settings(self):
        if self.access_token_expire_minutes < 1:
            raise ValueError("ACCESS_TOKEN_EXPIRE_MINUTES must be positive")
        if self.gemini_timeout_seconds <= 0:
            raise ValueError("GEMINI_TIMEOUT_SECONDS must be positive")
        if self.app_env.lower() == "production" and self.secret_key.get_secret_value() in {
            "replace-with-a-random-secret-before-deploying",
            "unsafe-development-key-change-before-deploying",
        }:
            raise ValueError("SECRET_KEY must be changed before running in production")
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
