"""Security helpers for token parsing and secret-safe diagnostics."""

from app.core.errors import AuthenticationError

SENSITIVE_KEY_NAMES = frozenset(
    {
        "authorization",
        "gemini_api_key",
        "supabase_anon_key",
        "supabase_jwt_secret",
        "supabase_service_role_key",
        "api_key",
        "token",
    }
)


def parse_bearer_token(authorization_header: str | None) -> str:
    """Extract a Bearer token from an Authorization header without logging it."""
    if not authorization_header:
        raise AuthenticationError("Missing Authorization header.")
    scheme, _, token = authorization_header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthenticationError("Authorization header must use Bearer scheme.")
    return token.strip()


def redact_sensitive_mapping(payload: dict[str, object]) -> dict[str, object]:
    """Return a shallow copy with known credential/token keys redacted."""
    return {
        key: "[REDACTED]" if key.lower() in SENSITIVE_KEY_NAMES else value
        for key, value in payload.items()
    }
