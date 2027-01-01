"""Tests for centralized error handling and non-leaking responses."""

from fastapi import APIRouter
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.errors import AuthorizationError, NotFoundError
from app.main import create_app
from app.schemas.common import StrictBaseModel


class _SamplePayload(StrictBaseModel):
    label: str


def _build_test_client() -> TestClient:
    app = create_app(Settings(_env_file=None))
    probe_router = APIRouter(prefix="/_test")

    @probe_router.get("/forbidden")
    async def raise_forbidden() -> None:
        raise AuthorizationError("Consent has been revoked.", code="CONSENT_REVOKED")

    @probe_router.get("/missing")
    async def raise_missing() -> None:
        raise NotFoundError("Source not found.")

    @probe_router.post("/validate")
    async def validate_payload(payload: _SamplePayload) -> dict[str, str]:
        return {"label": payload.label}

    @probe_router.get("/crash")
    async def raise_unhandled() -> None:
        raise RuntimeError("sensitive internal trace secret-xyz")

    app.include_router(probe_router)
    return TestClient(app, raise_server_exceptions=False)


def test_app_error_maps_to_standard_error_envelope() -> None:
    client = _build_test_client()
    response = client.get("/_test/forbidden")
    assert response.status_code == 403
    assert response.json() == {
        "error": {
            "code": "CONSENT_REVOKED",
            "message": "Consent has been revoked.",
            "details": [],
        }
    }


def test_http_404_uses_standard_error_envelope() -> None:
    client = _build_test_client()
    response = client.get("/nonexistent-route")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["details"] == []


def test_validation_error_returns_422_and_rejects_extra_fields() -> None:
    client = _build_test_client()
    response = client.post("/_test/validate", json={"label": "ok", "extra": 1})
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert len(body["error"]["details"]) >= 1


def test_unhandled_exception_does_not_leak_internal_details() -> None:
    client = _build_test_client()
    response = client.get("/_test/crash")
    assert response.status_code == 500
    assert response.json() == {
        "error": {
            "code": "INTERNAL_SERVER_ERROR",
            "message": "An unexpected server error occurred.",
            "details": [],
        }
    }
    assert "secret-xyz" not in response.text
