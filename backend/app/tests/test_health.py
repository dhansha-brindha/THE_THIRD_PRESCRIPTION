"""Tests for the GET /health endpoint."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_endpoint_returns_informational_status() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test"))
    client = TestClient(app)

    response = client.get("/health")
    assert response.status_code == 200

    body = response.json()
    assert body["status"] == "ok"
    assert body["app_name"] == "The Third Prescription"
    assert body["app_version"] == "0.1.0"
    assert body["engine_version"] == "0.1.0"
    assert body["environment"] == "test"
    assert body["informational_only"] is True
    assert "does not diagnose" in body["disclaimer"].lower()
    assert "timestamp" in body
