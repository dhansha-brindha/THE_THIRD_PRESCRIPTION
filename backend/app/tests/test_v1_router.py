"""Tests for /api/v1 router mounting and canonical shared schemas."""

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.schemas.common import FindingStatus, MedicationStatus, SourceType


def test_api_v1_status_endpoint_is_mounted() -> None:
    app = create_app(Settings(_env_file=None))
    client = TestClient(app)

    response = client.get("/api/v1/status")
    assert response.status_code == 200

    body = response.json()
    assert body["api_version"] == "v1"
    assert body["status"] == "ready"
    assert body["informational_only"] is True
    assert set(body["mounted_routers"]) == {
        "patients",
        "consents",
        "sources",
        "extraction",
        "medications",
        "stacks",
        "analysis",
        "evidence",
        "reports",
    }


def test_canonical_enums_match_specification() -> None:
    assert {e.value for e in SourceType} == {
        "image",
        "pdf",
        "typed_text",
        "patient_reported",
    }
    assert {e.value for e in MedicationStatus} == {
        "active",
        "discontinued",
        "historical",
        "leftover",
        "otc",
        "uncertain",
    }
    assert {e.value for e in FindingStatus} == {
        "potential_concern",
        "no_configured_rule_triggered",
        "insufficient_information",
        "needs_confirmation",
    }
