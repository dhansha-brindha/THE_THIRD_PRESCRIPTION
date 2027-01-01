"""Application configuration and environment validation via Pydantic Settings."""

from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

AppEnvironment = Literal["development", "test", "staging", "production"]

MIN_UPLOAD_BYTES = 1024
MAX_ALLOWED_UPLOAD_BYTES = 50 * 1024 * 1024


def _split_csv(value: str | list[str]) -> list[str]:
    """Parse a comma-separated environment string or list into trimmed items."""
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return [item.strip() for item in value.split(",") if item.strip()]


class Settings(BaseSettings):
    """Validated runtime settings loaded from environment variables or `.env`."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_ENV: AppEnvironment = "development"
    APP_NAME: str = "The Third Prescription"
    APP_VERSION: str = "0.1.0"
    ENGINE_VERSION: str = "0.1.0"
    API_V1_PREFIX: str = "/api/v1"

    ALLOWED_ORIGINS: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"],
    )

    USE_IN_MEMORY_STORE: bool = True
    USE_MOCK_EXTRACTION: bool = True
    ALLOW_SYNTHETIC_DEMO_RULES: bool = True

    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    ALLOWED_UPLOAD_MIME_TYPES: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["image/png", "image/jpeg", "application/pdf"],
    )

    GEMINI_API_KEY: SecretStr | None = None
    SUPABASE_URL: str | None = None
    SUPABASE_ANON_KEY: SecretStr | None = None
    SUPABASE_JWT_SECRET: SecretStr | None = None
    SUPABASE_JWT_ISSUER: str | None = None
    SUPABASE_JWT_AUDIENCE: str | None = "authenticated"

    def resolved_jwt_issuer(self) -> str | None:
        """Return configured JWT issuer or Supabase Auth v1 issuer derived from SUPABASE_URL."""
        if self.SUPABASE_JWT_ISSUER and self.SUPABASE_JWT_ISSUER.strip():
            return self.SUPABASE_JWT_ISSUER.strip()
        if self.SUPABASE_URL and self.SUPABASE_URL.strip():
            return f"{self.SUPABASE_URL.strip().rstrip('/')}/auth/v1"
        return None

    @field_validator("API_V1_PREFIX")
    @classmethod
    def validate_api_prefix(cls, value: str) -> str:
        """Ensure API prefix starts with '/' and has no trailing slash."""
        cleaned = value.strip()
        if not cleaned.startswith("/"):
            raise ValueError("API_V1_PREFIX must start with '/'.")
        if len(cleaned) > 1 and cleaned.endswith("/"):
            cleaned = cleaned.rstrip("/")
        return cleaned

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: str | list[str]) -> list[str]:
        """Parse and validate non-empty CORS origin entries."""
        origins = _split_csv(value)
        if not origins:
            raise ValueError("ALLOWED_ORIGINS must include at least one origin.")
        return origins

    @field_validator("ALLOWED_UPLOAD_MIME_TYPES", mode="before")
    @classmethod
    def parse_allowed_mime_types(cls, value: str | list[str]) -> list[str]:
        """Parse and validate allowed upload MIME types."""
        mime_types = _split_csv(value)
        if not mime_types:
            raise ValueError("ALLOWED_UPLOAD_MIME_TYPES must not be empty.")
        return mime_types

    @field_validator("MAX_UPLOAD_BYTES")
    @classmethod
    def validate_upload_size(cls, value: int) -> int:
        """Keep upload size limits within safe operational bounds."""
        if value < MIN_UPLOAD_BYTES or value > MAX_ALLOWED_UPLOAD_BYTES:
            raise ValueError(
                f"MAX_UPLOAD_BYTES must be between {MIN_UPLOAD_BYTES} and {MAX_ALLOWED_UPLOAD_BYTES}."
            )
        return value

    @model_validator(mode="after")
    def validate_dependent_credentials(self) -> "Settings":
        """Validate required server credentials when external integrations are enabled."""
        if not self.USE_MOCK_EXTRACTION:
            key = self.GEMINI_API_KEY.get_secret_value().strip() if self.GEMINI_API_KEY else ""
            if not key:
                raise ValueError(
                    "GEMINI_API_KEY is required when USE_MOCK_EXTRACTION is false."
                )

        if not self.USE_IN_MEMORY_STORE:
            url = (self.SUPABASE_URL or "").strip()
            anon = (
                self.SUPABASE_ANON_KEY.get_secret_value().strip()
                if self.SUPABASE_ANON_KEY
                else ""
            )
            if not url or not url.startswith(("https://", "http://")):
                raise ValueError(
                    "A valid SUPABASE_URL is required when USE_IN_MEMORY_STORE is false."
                )
            if not anon:
                raise ValueError(
                    "SUPABASE_ANON_KEY is required when USE_IN_MEMORY_STORE is false."
                )

        if self.APP_ENV == "production" and self.ALLOW_SYNTHETIC_DEMO_RULES:
            raise ValueError(
                "ALLOW_SYNTHETIC_DEMO_RULES must be false when APP_ENV is production."
            )

        return self

    def safe_public_summary(self) -> dict[str, object]:
        """Return non-secret configuration metadata safe for diagnostics."""
        return {
            "app_name": self.APP_NAME,
            "app_version": self.APP_VERSION,
            "engine_version": self.ENGINE_VERSION,
            "app_env": self.APP_ENV,
            "api_v1_prefix": self.API_V1_PREFIX,
            "use_in_memory_store": self.USE_IN_MEMORY_STORE,
            "use_mock_extraction": self.USE_MOCK_EXTRACTION,
            "gemini_configured": bool(
                self.GEMINI_API_KEY and self.GEMINI_API_KEY.get_secret_value().strip()
            ),
            "supabase_configured": bool(
                self.SUPABASE_URL
                and self.SUPABASE_ANON_KEY
                and self.SUPABASE_ANON_KEY.get_secret_value().strip()
            ),
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached validated application settings."""
    return Settings()
