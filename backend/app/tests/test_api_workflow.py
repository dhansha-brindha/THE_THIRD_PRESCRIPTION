"""End-to-end API integration tests across synthetic workflows and scenarios."""

from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.fixtures.synthetic_catalogue import deterministic_synthetic_uuid
from app.main import create_app


def _auth_headers(user_id: UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer demo:{user_id}"}


def test_end_to_end_third_prescription_workflow_and_report() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test"))
    client = TestClient(app)
    owner_id = uuid4()
    headers = _auth_headers(owner_id)

    # 1. Create synthetic patient and verify Dashboard listing/hydration.
    p_resp = client.post(
        "/api/v1/patients",
        json={
            "display_label": "Synthetic Patient Demo-01",
            "consent_status": "synthetic_demo",
        },
        headers=headers,
    )
    assert p_resp.status_code == 201
    patient_id = p_resp.json()["patient_id"]

    list_p = client.get("/api/v1/patients", headers=headers)
    assert list_p.status_code == 200
    assert len(list_p.json()["patients"]) == 1

    # 2. Register Source A & Source B, extract idempotently, and confirm.
    s_a = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Synthetic Clinic A",
            "prescriber_label": "Clinic A",
            "original_text": "SynthBrand Alpha 500 mg 1 tablet once daily",
        },
        headers=headers,
    )
    assert s_a.status_code == 201
    source_a_id = s_a.json()["source_id"]

    ext_a1 = client.post(
        "/api/v1/extract",
        json={"source_id": source_a_id, "force_reextract": False},
        headers=headers,
    )
    assert ext_a1.status_code == 200
    ext_a1_body = ext_a1.json()
    assert ext_a1_body["synthetic_demo_extraction"] is True
    assert ext_a1_body["extraction_status"] == "needs_confirmation"
    item_a_id = ext_a1_body["medications"][0]["prescription_item_id"]

    # Idempotent re-call returns same item ID without creating duplicates.
    ext_a2 = client.post(
        "/api/v1/extract",
        json={"source_id": source_a_id, "force_reextract": False},
        headers=headers,
    )
    assert ext_a2.status_code == 200
    assert len(ext_a2.json()["medications"]) == 1
    assert ext_a2.json()["medications"][0]["prescription_item_id"] == item_a_id

    # Force re-extraction before confirmation supersedes old item cleanly.
    ext_a3 = client.post(
        "/api/v1/extract",
        json={"source_id": source_a_id, "force_reextract": True},
        headers=headers,
    )
    assert ext_a3.status_code == 200
    assert ext_a3.json()["extraction_version"] == 2
    item_a_id = ext_a3.json()["medications"][0]["prescription_item_id"]

    # Page-refresh retrieval on GET /sources/{source_id}.
    refreshed_a = client.get(f"/api/v1/sources/{source_a_id}", headers=headers)
    assert refreshed_a.status_code == 200
    assert refreshed_a.json()["extraction_version"] == 2
    assert len(refreshed_a.json()["medications"]) == 1

    # Confirm Source A item.
    conf_a = client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_a_id,
            "confirmed_fields": {
                "brand_name": "SynthBrand Alpha",
                "strength_value": 500,
                "strength_unit": "mg",
                "strength_text": "500 mg",
                "dose_text": "1 tablet",
                "frequency_text": "once daily",
                "status": "active",
            },
            "confirmed_by_role": "demo_reviewer",
            "confirmation_notes": "Confirmed against synthetic fixture A",
        },
        headers=headers,
    )
    assert conf_a.status_code == 200
    assert conf_a.json()["normalization_status"] == "verified"
    assert conf_a.json()["needs_confirmation"] is False

    # Re-extraction after confirmation must be blocked.
    blocked_reextract = client.post(
        "/api/v1/extract",
        json={"source_id": source_a_id, "force_reextract": True},
        headers=headers,
    )
    assert blocked_reextract.status_code == 422
    assert blocked_reextract.json()["error"]["code"] == "CONFIRMATION_ALREADY_RECORDED"

    # Source B (distinct synthetic medicine).
    s_b = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Synthetic Clinic B",
            "original_text": "SynthBrand Beta 250 mg 1 capsule once daily",
        },
        headers=headers,
    )
    source_b_id = s_b.json()["source_id"]
    item_b_id = client.post(
        "/api/v1/extract", json={"source_id": source_b_id}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_b_id,
            "confirmed_fields": {
                "brand_name": "SynthBrand Beta",
                "strength_value": 250,
                "strength_unit": "mg",
                "dose_text": "1 capsule",
                "frequency_text": "once daily",
                "status": "active",
            },
            "confirmed_by_role": "demo_reviewer",
        },
        headers=headers,
    )

    # Stack A+B & initial analysis.
    stack_ab = client.post(
        "/api/v1/stacks",
        json={
            "patient_id": patient_id,
            "stack_label": "Stack A+B",
            "trigger_source_id": source_b_id,
            "prescription_item_ids": [item_a_id, item_b_id],
        },
        headers=headers,
    )
    assert stack_ab.status_code == 201
    stack_ab_id = stack_ab.json()["stack_id"]

    analysis_ab = client.post(
        "/api/v1/analyze",
        json={
            "stack_id": stack_ab_id,
            "rule_mode": "synthetic_demo_only",
            "trigger_source_id": source_b_id,
        },
        headers=headers,
    )
    assert analysis_ab.status_code == 201
    analysis_ab_id = analysis_ab.json()["analysis_id"]
    assert (
        analysis_ab.json()["findings"][0]["status"]
        == "no_configured_rule_triggered"
    )

    # 3. Add Third Prescription (Source C OTC sharing SYNTH-ING-001) -> full re-evaluation.
    s_c = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "patient_reported",
            "source_label": "Synthetic OTC Package",
            "original_text": "SynthOTC Relief 500 mg 1 caplet twice daily",
        },
        headers=headers,
    )
    source_c_id = s_c.json()["source_id"]
    item_c_id = client.post(
        "/api/v1/extract", json={"source_id": source_c_id}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_c_id,
            "confirmed_fields": {
                "brand_name": "SynthOTC Relief",
                "strength_value": 500,
                "strength_unit": "mg",
                "dose_text": "1 caplet",
                "frequency_text": "twice daily",
                "status": "otc",
            },
            "confirmed_by_role": "demo_reviewer",
        },
        headers=headers,
    )

    stack_abc = client.post(
        "/api/v1/stacks",
        json={
            "patient_id": patient_id,
            "stack_label": "Stack A+B+C",
            "previous_stack_id": stack_ab_id,
            "trigger_source_id": source_c_id,
            "prescription_item_ids": [item_a_id, item_b_id, item_c_id],
        },
        headers=headers,
    )
    assert stack_abc.status_code == 201
    stack_abc_id = stack_abc.json()["stack_id"]

    analysis_abc = client.post(
        "/api/v1/analyze",
        json={
            "stack_id": stack_abc_id,
            "rule_mode": "synthetic_demo_only",
            "previous_analysis_id": analysis_ab_id,
            "trigger_source_id": source_c_id,
        },
        headers=headers,
    )
    assert analysis_abc.status_code == 201
    abc_body = analysis_abc.json()
    analysis_abc_id = abc_body["analysis_id"]
    assert abc_body["previous_analysis_id"] == analysis_ab_id
    assert any(f["rule_code"] == "SYNTH-DUP-001" for f in abc_body["findings"])
    assert any(f["rule_code"] == "SYNTH-CUM-001" for f in abc_body["findings"])

    # Verify prior snapshot remains immutable.
    recheck_ab = client.get(
        f"/api/v1/analyses/{analysis_ab_id}", headers=headers
    )
    assert recheck_ab.status_code == 200
    assert len(recheck_ab.json()["stack_snapshot"]) == 2

    # 4. Evidence & Clinician Review Report retrieval.
    ev_resp = client.get("/api/v1/evidence/SYNTH-EVD-001", headers=headers)
    assert ev_resp.status_code == 200
    assert ev_resp.json()["is_synthetic_demo_only"] is True
    assert ev_resp.json()["review_status"] == "synthetic_fixture"
    assert ev_resp.json()["linked_rules"][0]["rule_code"] == "SYNTH-DUP-001"

    ev_uuid = deterministic_synthetic_uuid("SYNTH-EVD-001")
    assert (
        client.get(f"/api/v1/evidence/{ev_uuid}", headers=headers).status_code == 200
    )

    rep_resp = client.get(
        f"/api/v1/reports/{analysis_abc_id}", headers=headers
    )
    assert rep_resp.status_code == 200
    rep = rep_resp.json()
    assert rep["contains_synthetic_demo_data"] is True
    assert len(rep["evaluated_entries"]) == 3
    assert "does not diagnose" in rep["disclaimer"].lower()

    # 5. Verify patient hydration endpoints for all 6 frontend screens.
    assert len(client.get(f"/api/v1/patients/{patient_id}/sources", headers=headers).json()["sources"]) == 3
    assert len(client.get(f"/api/v1/patients/{patient_id}/medications", headers=headers).json()["medications"]) == 3
    assert len(client.get(f"/api/v1/patients/{patient_id}/stacks", headers=headers).json()["stacks"]) == 2
    assert len(client.get(f"/api/v1/patients/{patient_id}/analyses", headers=headers).json()["analyses"]) == 2
    assert client.get(f"/api/v1/stacks/{stack_abc_id}", headers=headers).status_code == 200
    summary = client.get(f"/api/v1/patients/{patient_id}", headers=headers).json()
    assert summary["latest_stack_id"] == stack_abc_id
    assert summary["latest_analysis_id"] == analysis_abc_id


def test_multipart_upload_and_missing_context_and_ambiguous_timing_scenarios() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test", MAX_UPLOAD_BYTES=4096))
    client = TestClient(app)
    owner_id = uuid4()
    headers = _auth_headers(owner_id)

    patient_id = client.post(
        "/api/v1/patients",
        json={"display_label": "Synthetic Scenarios 3-5", "consent_status": "synthetic_demo"},
        headers=headers,
    ).json()["patient_id"]

    # Multipart image upload succeeds and omits storage_reference.
    upload_ok = client.post(
        "/api/v1/sources/upload",
        data={
            "patient_id": patient_id,
            "source_type": "image",
            "source_label": "Synthetic Label Photo",
        },
        files={
            "file": (
                "label.png",
                b"\x89PNG\r\n\x1a\nsynthetic-png-bytes",
                "image/png",
            )
        },
        headers=headers,
    )
    assert upload_ok.status_code == 201
    assert "storage_reference" not in upload_ok.text
    img_source_id = upload_ok.json()["source_id"]

    img_extract = client.post(
        "/api/v1/extract", json={"source_id": img_source_id}, headers=headers
    )
    assert img_extract.status_code == 200
    assert img_extract.json()["extraction_status"] == "needs_confirmation"
    unconfirmed_item_id = img_extract.json()["medications"][0]["prescription_item_id"]

    # Disallowed MIME type and oversized upload rejected.
    bad_mime = client.post(
        "/api/v1/sources/upload",
        data={"patient_id": patient_id, "source_type": "pdf", "source_label": "Bad"},
        files={"file": ("bad.txt", b"hello", "text/plain")},
        headers=headers,
    )
    assert bad_mime.status_code == 422

    too_big = client.post(
        "/api/v1/sources/upload",
        data={"patient_id": patient_id, "source_type": "pdf", "source_label": "Big"},
        files={"file": ("big.pdf", b"x" * 5000, "application/pdf")},
        headers=headers,
    )
    assert too_big.status_code == 422
    assert too_big.json()["error"]["code"] == "FILE_TOO_LARGE"

    # Scenario 4 & 5 via API: Beta + Gamma + ambiguous timing + unconfirmed image item.
    s_b = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Clinic B",
            "original_text": "SynthBrand Beta 250 mg 1 capsule once daily around meals",
        },
        headers=headers,
    ).json()["source_id"]
    item_b = client.post(
        "/api/v1/extract", json={"source_id": s_b}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_b,
            "confirmed_fields": {
                "brand_name": "SynthBrand Beta",
                "strength_value": 250,
                "strength_unit": "mg",
                "dose_text": "1 capsule",
                "frequency_text": "once daily",
                "timing_text": "around meals",
                "status": "active",
            },
            "confirmed_by_role": "demo_reviewer",
        },
        headers=headers,
    )

    s_g = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Clinic G",
            "original_text": "SynthBrand Gamma 100 mg 1 tablet once daily",
        },
        headers=headers,
    ).json()["source_id"]
    item_g = client.post(
        "/api/v1/extract", json={"source_id": s_g}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_g,
            "confirmed_fields": {
                "brand_name": "SynthBrand Gamma",
                "strength_value": 100,
                "strength_unit": "mg",
                "dose_text": "1 tablet",
                "frequency_text": "once daily",
                "status": "active",
            },
            "confirmed_by_role": "demo_reviewer",
        },
        headers=headers,
    )

    stack_id = client.post(
        "/api/v1/stacks",
        json={
            "patient_id": patient_id,
            "prescription_item_ids": [unconfirmed_item_id, item_b, item_g],
        },
        headers=headers,
    ).json()["stack_id"]

    # Missing renal_status -> insufficient_information + ambiguous timing needs_confirmation.
    run_missing = client.post(
        "/api/v1/analyze",
        json={"stack_id": stack_id, "rule_mode": "synthetic_demo_only"},
        headers=headers,
    )
    assert run_missing.status_code == 201
    body_missing = run_missing.json()
    assert body_missing["status"] == "insufficient_information"
    assert "patient_context.renal_status" in body_missing["missing_context"]

    # Update patient context and verify report clearly lists excluded uncertain item.
    ctx_put = client.put(
        f"/api/v1/patients/{patient_id}/context",
        json={"renal_status": "impaired", "age_years": 68},
        headers=headers,
    )
    assert ctx_put.status_code == 200
    assert (
        client.get(f"/api/v1/patients/{patient_id}/context", headers=headers).json()[
            "renal_status"
        ]
        == "impaired"
    )

    run_ctx = client.post(
        "/api/v1/analyze",
        json={"stack_id": stack_id, "rule_mode": "synthetic_demo_only"},
        headers=headers,
    )
    assert run_ctx.status_code == 201
    rep = client.get(
        f"/api/v1/reports/{run_ctx.json()['analysis_id']}", headers=headers
    ).json()
    assert len(rep["evaluated_entries"]) == 2
    assert len(rep["excluded_uncertain_items"]) == 1
    assert any(f["rule_code"] == "SYNTH-MA-001" for f in rep["findings"])
