"""API security, patient isolation, append-only consent, and safety-gate tests."""

import base64
import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def _auth(user_id: UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer demo:{user_id}"}


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _sign_raw_jwt(header_obj: object, payload_obj: object, secret: str) -> str:
    header = _b64url(json.dumps(header_obj).encode("utf-8"))
    payload = _b64url(json.dumps(payload_obj).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = _b64url(
        hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    )
    return f"{header}.{payload}.{sig}"


def _make_hs256_jwt(
    sub: UUID,
    secret: str,
    exp_delta_seconds: int = 3600,
    iss: str | None = "https://example.supabase.co/auth/v1",
    aud: str | None = "authenticated",
    nbf_delta_seconds: int | None = None,
) -> str:
    payload: dict[str, object] = {
        "sub": str(sub),
        "exp": int(
            (datetime.now(UTC) + timedelta(seconds=exp_delta_seconds)).timestamp()
        ),
    }
    if iss is not None:
        payload["iss"] = iss
    if aud is not None:
        payload["aud"] = aud
    if nbf_delta_seconds is not None:
        payload["nbf"] = int(
            (datetime.now(UTC) + timedelta(seconds=nbf_delta_seconds)).timestamp()
        )
    return _sign_raw_jwt({"alg": "HS256", "typ": "JWT"}, payload, secret)


def test_jwt_validation_rejects_malformed_missing_exp_nbf_iss_aud_and_dev_tokens() -> None:
    secret = "test-only-hs256-signing-secret"
    app = create_app(
        Settings(
            _env_file=None,
            APP_ENV="test",
            SUPABASE_URL="https://example.supabase.co",
            SUPABASE_JWT_SECRET=secret,
        )
    )
    client = TestClient(app)
    user_id = uuid4()

    # Unauthenticated and dev tokens rejected.
    assert client.get("/api/v1/patients").status_code == 401
    assert client.get("/api/v1/evidence/SYNTH-EVD-001").status_code == 401
    assert client.get("/api/v1/patients", headers=_auth(user_id)).status_code == 401

    # Non-dict JSON in JWT header or payload returns 401, never 500.
    non_dict_header = _sign_raw_jwt(["HS256"], {"sub": str(user_id)}, secret)
    non_dict_payload = _sign_raw_jwt({"alg": "HS256"}, ["not", "a", "dict"], secret)
    assert (
        client.get(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {non_dict_header}"},
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {non_dict_payload}"},
        ).status_code
        == 401
    )

    # Missing exp claim rejected.
    no_exp = _sign_raw_jwt(
        {"alg": "HS256"},
        {
            "sub": str(user_id),
            "iss": "https://example.supabase.co/auth/v1",
            "aud": "authenticated",
        },
        secret,
    )
    assert (
        client.get(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {no_exp}"},
        ).status_code
        == 401
    )

    # Unsigned 'alg': 'none', expired, future nbf, wrong iss, wrong aud rejected.
    alg_none = _sign_raw_jwt(
        {"alg": "none"},
        {
            "sub": str(user_id),
            "exp": int((datetime.now(UTC) + timedelta(minutes=10)).timestamp()),
            "iss": "https://example.supabase.co/auth/v1",
            "aud": "authenticated",
        },
        secret,
    )
    expired_jwt = _make_hs256_jwt(user_id, secret, exp_delta_seconds=-60)
    future_nbf = _make_hs256_jwt(user_id, secret, nbf_delta_seconds=300)
    wrong_iss = _make_hs256_jwt(user_id, secret, iss="https://evil.example/auth/v1")
    wrong_aud = _make_hs256_jwt(user_id, secret, aud="other-service")
    nan_exp = _sign_raw_jwt(
        {"alg": "HS256"},
        {
            "sub": str(user_id),
            "exp": float("nan"),
            "iss": "https://example.supabase.co/auth/v1",
            "aud": "authenticated",
        },
        secret,
    )
    inf_exp = _sign_raw_jwt(
        {"alg": "HS256"},
        {
            "sub": str(user_id),
            "exp": float("inf"),
            "iss": "https://example.supabase.co/auth/v1",
            "aud": "authenticated",
        },
        secret,
    )

    for bad_token in (
        alg_none,
        expired_jwt,
        future_nbf,
        wrong_iss,
        wrong_aud,
        nan_exp,
        inf_exp,
    ):
        assert (
            client.get(
                "/api/v1/patients",
                headers={"Authorization": f"Bearer {bad_token}"},
            ).status_code
            == 401
        )

    valid_jwt = _make_hs256_jwt(user_id, secret)
    assert (
        client.get(
            "/api/v1/patients",
            headers={"Authorization": f"Bearer {valid_jwt}"},
        ).status_code
        == 200
    )

    # Staging/production always forbids dev bearer tokens even without JWT secret.
    staging_app = create_app(Settings(_env_file=None, APP_ENV="staging"))
    staging_client = TestClient(staging_app)
    assert (
        staging_client.get("/api/v1/patients", headers=_auth(user_id)).status_code
        == 401
    )


def test_patient_isolation_blocks_cross_user_access_and_item_injection() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test"))
    client = TestClient(app)
    user_a = uuid4()
    user_b = uuid4()

    patient_a = client.post(
        "/api/v1/patients",
        json={"display_label": "User A Patient", "consent_status": "synthetic_demo"},
        headers=_auth(user_a),
    ).json()["patient_id"]

    patient_b = client.post(
        "/api/v1/patients",
        json={"display_label": "User B Patient", "consent_status": "synthetic_demo"},
        headers=_auth(user_b),
    ).json()["patient_id"]

    src_a = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_a,
            "source_type": "typed_text",
            "source_label": "Clinic A",
            "original_text": "SynthBrand Alpha 500 mg 1 tablet once daily",
        },
        headers=_auth(user_a),
    ).json()["source_id"]
    item_a = client.post(
        "/api/v1/extract", json={"source_id": src_a}, headers=_auth(user_a)
    ).json()["medications"][0]["prescription_item_id"]

    assert (
        client.get(f"/api/v1/patients/{patient_a}", headers=_auth(user_b)).status_code
        == 403
    )
    assert (
        client.get(f"/api/v1/sources/{src_a}", headers=_auth(user_b)).status_code == 403
    )
    assert (
        client.post(
            "/api/v1/medications/confirm",
            json={
                "prescription_item_id": item_a,
                "confirmed_fields": {"status": "active"},
                "confirmed_by_role": "clinician",
            },
            headers=_auth(user_b),
        ).status_code
        == 403
    )
    inject_stack = client.post(
        "/api/v1/stacks",
        json={"patient_id": patient_b, "prescription_item_ids": [item_a]},
        headers=_auth(user_b),
    )
    assert inject_stack.status_code == 403
    assert inject_stack.json()["error"]["code"] == "CROSS_PATIENT_ITEM"


def test_consent_grant_expiry_owner_only_revoke_and_withdrawal() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test"))
    client = TestClient(app)
    owner_id = uuid4()
    clinician_id = uuid4()
    stranger_id = uuid4()

    patient_id = client.post(
        "/api/v1/patients",
        json={"display_label": "Consent Demo", "consent_status": "synthetic_demo"},
        headers=_auth(owner_id),
    ).json()["patient_id"]

    src_id = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Clinic A",
            "original_text": "SynthBrand Alpha 500 mg 1 tablet once daily",
        },
        headers=_auth(owner_id),
    ).json()["source_id"]
    item_id = client.post(
        "/api/v1/extract", json={"source_id": src_id}, headers=_auth(owner_id)
    ).json()["medications"][0]["prescription_item_id"]

    # Naive expiry datetime rejected cleanly with HTTP 422.
    naive_expiry = client.post(
        f"/api/v1/patients/{patient_id}/consents",
        json={
            "grantee_user_id": str(clinician_id),
            "grantee_role": "clinician",
            "consent_scope": "read_only",
            "expires_at": "2028-01-01T12:00:00",
        },
        headers=_auth(owner_id),
    )
    assert naive_expiry.status_code == 422

    # Non-owner cannot grant consent or withdraw patient consent.
    assert (
        client.post(
            f"/api/v1/patients/{patient_id}/consents",
            json={
                "grantee_user_id": str(stranger_id),
                "grantee_role": "clinician",
                "consent_scope": "read_only",
            },
            headers=_auth(stranger_id),
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/patients/{patient_id}/consent/withdraw",
            headers=_auth(stranger_id),
        ).status_code
        == 403
    )

    # Grant read_only consent and verify clinician sees patient in GET /patients.
    grant_ro = client.post(
        f"/api/v1/patients/{patient_id}/consents",
        json={
            "grantee_user_id": str(clinician_id),
            "grantee_role": "clinician",
            "consent_scope": "read_only",
            "reason": "Private owner reason note",
        },
        headers=_auth(owner_id),
    )
    assert grant_ro.status_code == 201
    chain_ro_id = grant_ro.json()["consent_chain_id"]

    # Non-owner cannot revoke owner's consent chain.
    assert (
        client.post(
            f"/api/v1/patients/{patient_id}/consents/{chain_ro_id}/revoke",
            headers=_auth(clinician_id),
        ).status_code
        == 403
    )

    # Clinician lists shared patient via GET /patients and active consent without owner private note.
    shared_list = client.get("/api/v1/patients", headers=_auth(clinician_id))
    assert shared_list.status_code == 200
    assert len(shared_list.json()["patients"]) == 1
    clinician_consents = client.get(
        f"/api/v1/patients/{patient_id}/consents", headers=_auth(clinician_id)
    )
    assert clinician_consents.status_code == 200
    assert clinician_consents.json()["history"][0]["reason"] is None

    # Clinician read_only cannot confirm.
    assert (
        client.post(
            "/api/v1/medications/confirm",
            json={
                "prescription_item_id": item_id,
                "confirmed_fields": {"status": "active"},
                "confirmed_by_role": "clinician",
            },
            headers=_auth(clinician_id),
        ).status_code
        == 403
    )

    # Revoke read_only chain -> immediate block on sources, GET /patients, and GET .../consents.
    rev_resp = client.post(
        f"/api/v1/patients/{patient_id}/consents/{chain_ro_id}/revoke",
        json={"reason": "Review ended"},
        headers=_auth(owner_id),
    )
    assert rev_resp.status_code == 200
    assert client.get(f"/api/v1/sources/{src_id}", headers=_auth(clinician_id)).status_code == 403
    assert (
        client.get(
            f"/api/v1/patients/{patient_id}/consents", headers=_auth(clinician_id)
        ).status_code
        == 403
    )
    assert client.get("/api/v1/patients", headers=_auth(clinician_id)).json()["patients"] == []

    # Owner retains full append-only consent history.
    consents_list = client.get(
        f"/api/v1/patients/{patient_id}/consents", headers=_auth(owner_id)
    ).json()
    assert len(consents_list["history"]) == 2
    assert consents_list["history"][0]["event_action"] == "grant"
    assert consents_list["history"][1]["event_action"] == "revoke"

    # Short-lived grant expires immediately after expiry window passes.
    soon_exp = (datetime.now(UTC) + timedelta(seconds=1)).isoformat()
    exp_grant = client.post(
        f"/api/v1/patients/{patient_id}/consents",
        json={
            "grantee_user_id": str(clinician_id),
            "grantee_role": "clinician",
            "consent_scope": "read_only",
            "expires_at": soon_exp,
        },
        headers=_auth(owner_id),
    )
    assert exp_grant.status_code == 201
    # Backdate grant expiry directly for deterministic expiry verification.
    store = app.state.store
    events = store.patients._consents[UUID(patient_id)]
    events[-1] = events[-1].model_copy(
        update={"expires_at": datetime.now(UTC) - timedelta(seconds=5)}
    )
    assert client.get(f"/api/v1/sources/{src_id}", headers=_auth(clinician_id)).status_code == 403
    assert client.get("/api/v1/patients", headers=_auth(clinician_id)).json()["patients"] == []

    # Grant confirm_and_review, confirm medication, then withdraw patient consent.
    grant_rw = client.post(
        f"/api/v1/patients/{patient_id}/consents",
        json={
            "grantee_user_id": str(clinician_id),
            "grantee_role": "clinician",
            "consent_scope": "confirm_and_review",
        },
        headers=_auth(owner_id),
    )
    assert grant_rw.status_code == 201
    assert (
        client.post(
            "/api/v1/medications/confirm",
            json={
                "prescription_item_id": item_id,
                "confirmed_fields": {
                    "brand_name": "SynthBrand Alpha",
                    "strength_value": 500,
                    "strength_unit": "mg",
                    "dose_text": "1 tablet",
                    "frequency_text": "once daily",
                    "status": "active",
                },
                "confirmed_by_role": "clinician",
            },
            headers=_auth(clinician_id),
        ).status_code
        == 200
    )

    withdraw_resp = client.post(
        f"/api/v1/patients/{patient_id}/consent/withdraw",
        headers=_auth(owner_id),
    )
    assert withdraw_resp.status_code == 200
    assert withdraw_resp.json()["consent_status"] == "withdrawn"
    assert client.get(f"/api/v1/sources/{src_id}", headers=_auth(clinician_id)).status_code == 403
    assert (
        client.get(
            f"/api/v1/patients/{patient_id}/consents", headers=_auth(clinician_id)
        ).status_code
        == 403
    )
    assert client.get("/api/v1/patients", headers=_auth(clinician_id)).json()["patients"] == []
    assert (
        client.post(
            "/api/v1/stacks",
            json={"patient_id": patient_id, "prescription_item_ids": [item_id]},
            headers=_auth(owner_id),
        ).status_code
        == 403
    )


def test_upload_signatures_oversized_body_whitespace_superseded_and_schema_guards() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test", MAX_UPLOAD_BYTES=4096))
    client = TestClient(app)
    owner_id = uuid4()
    headers = _auth(owner_id)

    patient_id = client.post(
        "/api/v1/patients",
        json={"display_label": "Upload & Validation Guards", "consent_status": "synthetic_demo"},
        headers=headers,
    ).json()["patient_id"]

    # Whitespace-only original_text rejected with 422.
    ws_source = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Blank",
            "original_text": "    \n\t  ",
        },
        headers=headers,
    )
    assert ws_source.status_code == 422

    # Invalid source_type on upload (typed_text) rejected with 422.
    bad_upload_type = client.post(
        "/api/v1/sources/upload",
        data={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Wrong Type",
        },
        files={"file": ("x.png", b"\x89PNG\r\n\x1a\n123", "image/png")},
        headers=headers,
    )
    assert bad_upload_type.status_code == 422
    assert bad_upload_type.json()["error"]["code"] == "INVALID_UPLOAD_SOURCE_TYPE"

    # Spoofed MIME signature mismatch rejected with 422 INVALID_FILE_SIGNATURE.
    spoofed_png = client.post(
        "/api/v1/sources/upload",
        data={
            "patient_id": patient_id,
            "source_type": "image",
            "source_label": "Spoofed HTML",
        },
        files={"file": ("fake.png", b"<html>not a png</html>", "image/png")},
        headers=headers,
    )
    assert spoofed_png.status_code == 422
    assert spoofed_png.json()["error"]["code"] == "INVALID_FILE_SIGNATURE"

    spoofed_pdf = client.post(
        "/api/v1/sources/upload",
        data={
            "patient_id": patient_id,
            "source_type": "pdf",
            "source_label": "Spoofed PDF",
        },
        files={"file": ("fake.pdf", b"\xff\xd8\xff\xe0jpeg-not-pdf", "application/pdf")},
        headers=headers,
    )
    assert spoofed_pdf.status_code == 422
    assert spoofed_pdf.json()["error"]["code"] == "INVALID_FILE_SIGNATURE"

    # Valid JPEG and PDF magic signatures succeed.
    valid_jpg = client.post(
        "/api/v1/sources/upload",
        data={"patient_id": patient_id, "source_type": "image", "source_label": "JPG"},
        files={"file": ("rx.jpg", b"\xff\xd8\xff\xe0jpeg-bytes", "image/jpeg")},
        headers=headers,
    )
    assert valid_jpg.status_code == 201

    valid_pdf = client.post(
        "/api/v1/sources/upload",
        data={"patient_id": patient_id, "source_type": "pdf", "source_label": "PDF"},
        files={"file": ("rx.pdf", b"%PDF-1.4\nsynthetic", "application/pdf")},
        headers=headers,
    )
    assert valid_pdf.status_code == 201

    # Huge payload exceeding pre-multipart ASGI limit rejected cleanly with 422 FILE_TOO_LARGE.
    huge_upload = client.post(
        "/api/v1/sources/upload",
        data={"patient_id": patient_id, "source_type": "pdf", "source_label": "Huge"},
        files={"file": ("huge.pdf", b"%PDF-1.4\n" + (b"A" * 100_000), "application/pdf")},
        headers=headers,
    )
    assert huge_upload.status_code == 422
    assert huge_upload.json()["error"]["code"] == "FILE_TOO_LARGE"

    # Streamed/chunked upload with no Content-Length exceeding limit -> 422 FILE_TOO_LARGE,
    # with zero source records or private files persisted.
    sources_before = len(
        client.get(f"/api/v1/patients/{patient_id}/sources", headers=headers).json()[
            "sources"
        ]
    )
    files_before = len(app.state.store._private_files)

    def _stream_multipart(file_bytes: bytes):
        yield (
            f"--testboundary\r\n"
            f'Content-Disposition: form-data; name="patient_id"\r\n\r\n{patient_id}\r\n'
            f"--testboundary\r\n"
            f'Content-Disposition: form-data; name="source_type"\r\n\r\npdf\r\n'
            f"--testboundary\r\n"
            f'Content-Disposition: form-data; name="source_label"\r\n\r\nStreamed PDF\r\n'
            f"--testboundary\r\n"
            f'Content-Disposition: form-data; name="file"; filename="stream.pdf"\r\n'
            f"Content-Type: application/pdf\r\n\r\n"
        ).encode()
        yield file_bytes
        yield b"\r\n--testboundary--\r\n"

    streamed_oversized = client.post(
        "/api/v1/sources/upload",
        content=_stream_multipart(b"%PDF-1.4\n" + (b"B" * 100_000)),
        headers={
            **headers,
            "Content-Type": "multipart/form-data; boundary=testboundary",
        },
    )
    assert streamed_oversized.status_code == 422
    assert streamed_oversized.json()["error"]["code"] == "FILE_TOO_LARGE"
    assert (
        len(
            client.get(f"/api/v1/patients/{patient_id}/sources", headers=headers).json()[
                "sources"
            ]
        )
        == sources_before
    )
    assert len(app.state.store._private_files) == files_before

    # Valid streamed/chunked upload with no Content-Length succeeds.
    streamed_valid = client.post(
        "/api/v1/sources/upload",
        content=_stream_multipart(b"%PDF-1.4\nvalid-streamed-synthetic-pdf"),
        headers={
            **headers,
            "Content-Type": "multipart/form-data; boundary=testboundary",
        },
    )
    assert streamed_valid.status_code == 201
    assert (
        len(
            client.get(f"/api/v1/patients/{patient_id}/sources", headers=headers).json()[
                "sources"
            ]
        )
        == sources_before + 1
    )
    assert len(app.state.store._private_files) == files_before + 1

    # Superseded extraction item cannot be stacked (422 SUPERSEDED_ITEM).
    src_id = client.post(
        "/api/v1/sources",
        json={
            "patient_id": patient_id,
            "source_type": "typed_text",
            "source_label": "Clinic A",
            "original_text": "SynthBrand Beta 250 mg 1 capsule once daily",
        },
        headers=headers,
    ).json()["source_id"]
    first_item_id = client.post(
        "/api/v1/extract", json={"source_id": src_id}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    second_item_id = client.post(
        "/api/v1/extract",
        json={"source_id": src_id, "force_reextract": True},
        headers=headers,
    ).json()["medications"][0]["prescription_item_id"]
    assert first_item_id != second_item_id

    superseded_stack = client.post(
        "/api/v1/stacks",
        json={"patient_id": patient_id, "prescription_item_ids": [first_item_id]},
        headers=headers,
    )
    assert superseded_stack.status_code == 422
    assert superseded_stack.json()["error"]["code"] == "SUPERSEDED_ITEM"

    # Unconstrained confirmed_by_role values rejected by ConfirmedByRole enum.
    bad_role = client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": second_item_id,
            "confirmed_fields": {"status": "active"},
            "confirmed_by_role": "arbitrary_unlisted_role",
        },
        headers=headers,
    )
    assert bad_role.status_code == 422

    # Typed AnalyzeRequest.patient_context rejects invalid field types (e.g. non-int age_years).
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": second_item_id,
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
    stack_id = client.post(
        "/api/v1/stacks",
        json={"patient_id": patient_id, "prescription_item_ids": [second_item_id]},
        headers=headers,
    ).json()["stack_id"]

    bad_ctx_analyze = client.post(
        "/api/v1/analyze",
        json={
            "stack_id": stack_id,
            "rule_mode": "synthetic_demo_only",
            "patient_context": {"age_years": "not-an-integer"},
        },
        headers=headers,
    )
    assert bad_ctx_analyze.status_code == 422


def test_real_patient_blocks_synthetic_mode_and_invalid_ids_return_404_or_422() -> None:
    app = create_app(Settings(_env_file=None, APP_ENV="test"))
    client = TestClient(app)
    owner_id = uuid4()
    headers = _auth(owner_id)

    real_patient_id = client.post(
        "/api/v1/patients",
        json={"display_label": "Granted Profile", "consent_status": "granted"},
        headers=headers,
    ).json()["patient_id"]

    src_id = client.post(
        "/api/v1/sources",
        json={
            "patient_id": real_patient_id,
            "source_type": "typed_text",
            "source_label": "Clinic A",
            "original_text": "SynthBrand Beta 250 mg 1 capsule once daily",
        },
        headers=headers,
    ).json()["source_id"]
    item_id = client.post(
        "/api/v1/extract", json={"source_id": src_id}, headers=headers
    ).json()["medications"][0]["prescription_item_id"]
    client.post(
        "/api/v1/medications/confirm",
        json={
            "prescription_item_id": item_id,
            "confirmed_fields": {
                "brand_name": "SynthBrand Beta",
                "strength_value": 250,
                "strength_unit": "mg",
                "dose_text": "1 capsule",
                "frequency_text": "once daily",
                "status": "active",
            },
            "confirmed_by_role": "clinician",
        },
        headers=headers,
    )
    stack_id = client.post(
        "/api/v1/stacks",
        json={"patient_id": real_patient_id, "prescription_item_ids": [item_id]},
        headers=headers,
    ).json()["stack_id"]

    disallowed = client.post(
        "/api/v1/analyze",
        json={"stack_id": stack_id, "rule_mode": "synthetic_demo_only"},
        headers=headers,
    )
    assert disallowed.status_code == 403
    assert disallowed.json()["error"]["code"] == "SYNTHETIC_MODE_DISALLOWED"

    assert client.get(f"/api/v1/patients/{uuid4()}", headers=headers).status_code == 404
    assert client.get("/api/v1/patients/not-a-uuid", headers=headers).status_code == 422
    assert client.get("/api/v1/evidence/NONEXISTENT", headers=headers).status_code == 404
