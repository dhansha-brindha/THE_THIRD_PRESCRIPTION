"""Security helpers for bearer token parsing, JWT verification, and redaction."""

import base64
import hashlib
import hmac
import json
import math
from dataclasses import dataclass
from datetime import UTC, datetime
from uuid import UUID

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


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    """Verified caller identity derived strictly from authentication credentials."""

    user_id: UUID
    auth_scheme: str = "bearer"


def parse_bearer_token(authorization_header: str | None) -> str:
    """Extract a Bearer token from an Authorization header without logging it."""
    if not authorization_header:
        raise AuthenticationError("Missing Authorization header.")
    scheme, _, token = authorization_header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthenticationError("Authorization header must use Bearer scheme.")
    return token.strip()


def _b64url_decode(segment: str) -> bytes:
    padded = segment + "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(padded.encode("ascii"))


def _parse_numeric_claim(value: object, claim_name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise AuthenticationError(f"Invalid token '{claim_name}' claim.")
    parsed = float(value)
    if not math.isfinite(parsed):
        raise AuthenticationError(f"Invalid token '{claim_name}' claim.")
    return parsed


def _audience_matches(aud_claim: object, expected_audience: str) -> bool:
    if isinstance(aud_claim, str):
        return aud_claim == expected_audience
    if isinstance(aud_claim, list):
        return any(isinstance(item, str) and item == expected_audience for item in aud_claim)
    return False


def verify_hs256_jwt(
    token: str,
    secret: str,
    expected_issuer: str | None = None,
    expected_audience: str | None = "authenticated",
) -> UUID:
    """Verify an HS256 JWT signature, algorithm, claims, and subject UUID."""
    parts = token.split(".")
    if len(parts) != 3:
        raise AuthenticationError("Malformed authentication token.")

    header_b64, payload_b64, sig_b64 = parts
    try:
        header = json.loads(_b64url_decode(header_b64))
        payload = json.loads(_b64url_decode(payload_b64))
        provided_sig = _b64url_decode(sig_b64)
    except Exception as exc:
        raise AuthenticationError("Malformed authentication token.") from exc

    if not isinstance(header, dict) or not isinstance(payload, dict):
        raise AuthenticationError("Malformed authentication token structure.")

    if header.get("alg") != "HS256":
        raise AuthenticationError("Unsupported authentication token algorithm.")

    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(
        secret.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    if not hmac.compare_digest(provided_sig, expected_sig):
        raise AuthenticationError("Invalid authentication token signature.")

    now_ts = datetime.now(UTC).timestamp()

    if "exp" not in payload or payload["exp"] is None:
        raise AuthenticationError("Authentication token missing expiration.")
    exp_ts = _parse_numeric_claim(payload["exp"], "exp")
    if exp_ts <= now_ts:
        raise AuthenticationError("Authentication token has expired.")

    if "nbf" in payload and payload["nbf"] is not None:
        nbf_ts = _parse_numeric_claim(payload["nbf"], "nbf")
        if now_ts < nbf_ts:
            raise AuthenticationError("Authentication token is not yet valid.")

    if expected_issuer and payload.get("iss") != expected_issuer:
        raise AuthenticationError("Invalid authentication token issuer.")

    if expected_audience and not _audience_matches(
        payload.get("aud"), expected_audience
    ):
        raise AuthenticationError("Invalid authentication token audience.")

    sub = payload.get("sub")
    if not isinstance(sub, str):
        raise AuthenticationError("Authentication token missing subject.")
    try:
        return UUID(sub)
    except ValueError as exc:
        raise AuthenticationError("Authentication token subject must be a UUID.") from exc


def resolve_user_from_bearer_token(
    token: str,
    jwt_secret: str | None,
    allow_dev_tokens: bool,
    expected_issuer: str | None = None,
    expected_audience: str | None = "authenticated",
) -> AuthenticatedUser:
    """Resolve verified user UUID from JWT or (in dev/test without secret) dev token."""
    if jwt_secret and jwt_secret.strip():
        return AuthenticatedUser(
            user_id=verify_hs256_jwt(
                token=token,
                secret=jwt_secret.strip(),
                expected_issuer=expected_issuer,
                expected_audience=expected_audience,
            ),
            auth_scheme="jwt",
        )

    if not allow_dev_tokens:
        raise AuthenticationError(
            "Server authentication verification is not configured."
        )

    # Support explicit local dev/test bearer tokens (`demo:<uuid>` or `<uuid>`)
    raw_uuid = token.removeprefix("demo:")
    try:
        return AuthenticatedUser(user_id=UUID(raw_uuid), auth_scheme="dev_bearer")
    except ValueError as exc:
        raise AuthenticationError("Invalid authentication token.") from exc


def redact_sensitive_mapping(payload: dict[str, object]) -> dict[str, object]:
    """Return a shallow copy with known credential/token keys redacted."""
    return {
        key: "[REDACTED]" if key.lower() in SENSITIVE_KEY_NAMES else value
        for key, value in payload.items()
    }
