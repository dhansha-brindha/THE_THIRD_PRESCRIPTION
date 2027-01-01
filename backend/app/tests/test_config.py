"""Tests for Pydantic Settings environment validation and secret redaction."""

import pytest
from pydantic import SecretStr, ValidationError

from app.core.config import Settings
from app.core.errors import AuthenticationError
from app.core.security import parse_bearer_token, redact_sensitive_mapping


def test_default_settings_load_cleanly() -> None:
    settings = Settings(_env_file=None)
    assert settings.APP_ENV == "development"
    assert settings.API_V1_PREFIX == "/api/v1"
    assert settings.USE_IN_MEMORY_STORE is True
    assert settings.USE_MOCK_EXTRACTION is True
    assert settings.ALLOWED_ORIGINS == ["http://localhost:3000"]


def test_live_extraction_requires_gemini_api_key() -> None:
    with pytest.raises(ValidationError, match="GEMINI_API_KEY"):
        Settings(_env_file=None, USE_MOCK_EXTRACTION=False, GEMINI_API_KEY=None)


def test_supabase_mode_requires_url_and_anon_key() -> None:
    with pytest.raises(ValidationError, match="SUPABASE_URL"):
        Settings(_env_file=None, USE_IN_MEMORY_STORE=False)

    with pytest.raises(ValidationError, match="SUPABASE_ANON_KEY"):
        Settings(
            _env_file=None,
            USE_IN_MEMORY_STORE=False,
            SUPABASE_URL="https://example.supabase.co",
        )


def test_production_blocks_synthetic_demo_rules() -> None:
    with pytest.raises(ValidationError, match="ALLOW_SYNTHETIC_DEMO_RULES"):
        Settings(
            _env_file=None,
            APP_ENV="production",
            ALLOW_SYNTHETIC_DEMO_RULES=True,
        )


def test_invalid_api_prefix_and_upload_limit_rejected() -> None:
    with pytest.raises(ValidationError, match="API_V1_PREFIX"):
        Settings(_env_file=None, API_V1_PREFIX="api/v1")

    with pytest.raises(ValidationError, match="MAX_UPLOAD_BYTES"):
        Settings(_env_file=None, MAX_UPLOAD_BYTES=100)


def test_safe_public_summary_never_exposes_secrets() -> None:
    settings = Settings(
        _env_file=None,
        GEMINI_API_KEY=SecretStr("secret-placeholder-value"),
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_ANON_KEY=SecretStr("anon-placeholder-value"),
    )
    summary = settings.safe_public_summary()
    serialized = str(summary)
    assert "secret-placeholder-value" not in serialized
    assert "anon-placeholder-value" not in serialized
    assert summary["gemini_configured"] is True
    assert summary["supabase_configured"] is True


def test_security_helpers_redact_and_parse_bearer() -> None:
    redacted = redact_sensitive_mapping(
        {"GEMINI_API_KEY": "abc", "APP_ENV": "development"}
    )
    assert redacted["GEMINI_API_KEY"] == "[REDACTED]"
    assert redacted["APP_ENV"] == "development"

    assert parse_bearer_token("Bearer tok123") == "tok123"
    with pytest.raises(AuthenticationError):
        parse_bearer_token(None)
    with pytest.raises(AuthenticationError):
        parse_bearer_token("Basic abc")
