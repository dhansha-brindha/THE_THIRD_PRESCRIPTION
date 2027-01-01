# The Third Prescription --- API Specification

> Version 0.3 --- Final pre-implementation contract aligned with
> `database_schema.md`, `ai_extraction_contract.md`,
> `medication_safety_rules.md`, and `frontend_screen_specifications.md`.
> Use synthetic data only in the hackathon demo.

## API conventions

-   Base path: `/api/v1`
-   Request and response bodies: JSON (`application/json`), except
    `POST /sources/upload` (`multipart/form-data`).
-   Use UUIDs for all resource identifiers (`patient_id`, `source_id`,
    `prescription_item_id`, `stack_id`, `analysis_id`, `evidence_id`,
    `confirmation_event_id`, `consent_chain_id`).
-   **Authentication & identity:** All patient-scoped endpoints require
    a verified authentication token (`Authorization: Bearer <jwt>`).
    `owner_user_id`, `granted_by_user_id`, and `actor_user_id` are
    derived strictly from the verified token—never accepted from request
    bodies.
-   **Zero `service_role` bypass:** Backend database calls run under the
    authenticated user context so Supabase RLS enforces patient
    ownership and active clinician consent on every query.
-   **Consent enforcement:** Withdrawing patient consent
    (`consent_status = "withdrawn"`) or revoking a clinician consent
    immediately blocks downstream reads, extraction, confirmation, and
    analysis (`403 CONSENT_REVOKED` / `CONSENT_WITHDRAWN`).
-   Never silently discard ambiguous medication information or expose
    secrets or private `storage_reference` paths.

---

## 0. Patients, Consent & Structured Context

### `POST /patients`

Purpose: Create a minimal, consent-aware patient record. Derives
`owner_user_id` from the verified auth session (`auth.uid()`).

Example request:

``` json
{
  "display_label": "Synthetic Patient Demo-01",
  "consent_status": "synthetic_demo"
}
```

Example response (`201`):

``` json
{
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "display_label": "Synthetic Patient Demo-01",
  "consent_status": "synthetic_demo",
  "consent_recorded_at": "2027-01-01T10:00:00Z",
  "created_at": "2027-01-01T10:00:00Z"
}
```

### `GET /patients`

Purpose: List patients owned by or actively shared with the
authenticated user (supports Dashboard initialization and reload).

### `GET /patients/{patient_id}`

Purpose: Retrieve patient summary (`display_label`, `consent_status`,
source count, medication item counts by status, latest `stack_id`,
latest `analysis_id`) so the Dashboard hydrates cleanly after page
refresh.

### `POST /patients/{patient_id}/consent/withdraw`

Purpose: Owner-only endpoint to immediately withdraw patient-level
consent (`consent_status = "withdrawn"`, `consent_withdrawn_at` set).
Blocks clinician access and new ingestion/analysis immediately.

### `POST /patients/{patient_id}/consents`

Purpose: Owner-only endpoint to append a `grant` event to
`clinician_patient_consents`. Derives `granted_by_user_id` from
`auth.uid()`.

Example request:

``` json
{
  "grantee_user_id": "00000000-0000-0000-0000-000000000099",
  "grantee_role": "clinician",
  "consent_scope": "confirm_and_review",
  "expires_at": null,
  "reason": "Pre-appointment medication stack review"
}
```

Example response (`201`):

``` json
{
  "consent_id": "00000000-0000-0000-0000-000000000501",
  "consent_chain_id": "00000000-0000-0000-0000-000000000601",
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "grantee_user_id": "00000000-0000-0000-0000-000000000099",
  "grantee_role": "clinician",
  "consent_scope": "confirm_and_review",
  "event_action": "grant",
  "status": "granted",
  "expires_at": null,
  "created_at": "2027-01-01T10:00:30Z"
}
```

### `POST /patients/{patient_id}/consents/{consent_chain_id}/revoke`

Purpose: Owner-only endpoint to append a `revoke` row to
`clinician_patient_consents` referencing `consent_chain_id` and
`supersedes_consent_id` without overwriting the historical grant row.
Takes effect immediately.

### `GET /patients/{patient_id}/consents`

Purpose: Retrieve the append-only consent history and current effective
grant status per grantee.

### `GET /patients/{patient_id}/context` & `PUT /patients/{patient_id}/context`

Purpose: Retrieve or update minimal structured `patient_contexts`
fields used by context-dependent deterministic rules (Scenario 4).

Example `PUT` request:

``` json
{
  "age_years": null,
  "renal_status": null,
  "hepatic_status": null,
  "pregnancy_status": null,
  "context_attributes": {}
}
```

---

## 1. Prescription Sources (JSON, Multipart Upload & Retrieval)

### `POST /sources` (JSON typed/patient-reported registration)

Purpose: Create a `prescription_sources` record for `typed_text` or
`patient_reported` entries (`original_text` required). Enforces patient
ownership or active write consent.

Example request:

``` json
{
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "source_type": "typed_text",
  "source_label": "Synthetic Clinic A Prescription",
  "prescriber_label": "Clinic A (Synthetic)",
  "prescription_date": null,
  "original_text": "Illustrative synthetic placeholder text only"
}
```

Example response (`201`):

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "source_type": "typed_text",
  "extraction_status": "pending",
  "status": "created"
}
```

### `POST /sources/upload` (Multipart image/PDF upload)

Purpose: Upload a prescription `image` (`image/png`, `image/jpeg`) or
`pdf` (`application/pdf`) via `multipart/form-data`. Validates MIME type
and `MAX_UPLOAD_BYTES`, stores the artifact in private storage, computes
`file_sha256`, and returns `source_id` without exposing
`storage_reference`.

Form fields: `patient_id` (UUID), `source_type` (`image` | `pdf`),
`source_label`, optional `prescriber_label`, optional
`prescription_date`, `file` (binary).

### `GET /patients/{patient_id}/sources`

Purpose: List all `prescription_sources` for a patient (used by
Dashboard and Prescription Intake on page load/refresh).

### `GET /sources/{source_id}`

Purpose: Retrieve source metadata, `extraction_status`,
`document_warnings`, and all active (non-superseded) extracted
`prescription_items` so Prescription Intake refreshes cleanly after
navigation. Enforces source -> patient ownership/consent.

---

## 2. Extract Medication Information

### `POST /extract`

Purpose: Run server-side Gemini extraction validated against
`ai_extraction_contract.md`. Enforces source -> patient ownership/write
consent.

-   **Idempotency & safe re-extraction:**
    -   `force_reextract: false` (default): if `source_id` already has
        `extraction_status` in `("extracted", "needs_confirmation")`,
        returns existing items idempotently without duplicating rows.
    -   `force_reextract: true`: permitted only if no extracted items
        from that source have confirmed audit history (or explicitly
        marks prior unconfirmed items `is_superseded = true` and
        increments `extraction_version`), preserving audit history.

Example request:

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "force_reextract": false
}
```

Example response (`200`):

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "source_type": "typed_text",
  "extraction_status": "needs_confirmation",
  "extraction_version": 1,
  "prescriber_label": null,
  "prescription_date": null,
  "medications": [
    {
      "prescription_item_id": "00000000-0000-0000-0000-000000000201",
      "source_text": "Example medicine 500 mg",
      "brand_name": null,
      "active_ingredient": null,
      "strength": {"value": 500, "unit": "mg"},
      "strength_text": "500 mg",
      "dose_text": "1 tablet",
      "frequency_text": "twice daily",
      "duration_text": null,
      "route": "oral",
      "status": "uncertain",
      "confidence": 0.0,
      "needs_confirmation": true,
      "uncertainty_reasons": [
        "Illustrative synthetic placeholder; requires confirmation"
      ],
      "normalization_status": "unverified"
    }
  ],
  "document_warnings": [
    "Illustrative response: synthetic placeholder only"
  ]
}
```

---

## 3. Medications & Confirmation Audit

### `GET /patients/{patient_id}/medications`

Purpose: List all active (non-superseded) `prescription_items` across
all patient sources with source attribution, `normalization_status`,
`ingredient_components`, `status`, and `needs_confirmation` (powers the
Medication Stack screen and filters on page refresh).

### `POST /medications/confirm`

Purpose: Record human confirmation/correction in append-only
`medication_confirmations`, preserve original `source_text`, and run
approved-reference normalization. Resolves `prescription_item_id` ->
`patient_id`, enforces owner or `confirm_and_review` consent, and
derives `actor_user_id` from `auth.uid()`.

Example request:

``` json
{
  "prescription_item_id": "00000000-0000-0000-0000-000000000201",
  "confirmed_fields": {
    "brand_name": "SynthBrand Alpha",
    "active_ingredient": "SYNTH-ING-001",
    "strength_value": 500,
    "strength_unit": "mg",
    "ingredient_components": [],
    "strength_text": "500 mg",
    "dose_text": "1 tablet",
    "frequency_text": "twice daily",
    "duration_text": "5 days",
    "route_text": "oral",
    "status": "active"
  },
  "confirmed_by_role": "demo_reviewer",
  "confirmation_notes": "Confirmed against synthetic fixture label"
}
```

Example response (`200`):

``` json
{
  "confirmation_event_id": "00000000-0000-0000-0000-000000000251",
  "prescription_item_id": "00000000-0000-0000-0000-000000000201",
  "status": "saved",
  "needs_confirmation": false,
  "normalization_status": "verified",
  "medication_id": "00000000-0000-0000-0000-000000000151",
  "confirmed_at": "2027-01-01T10:05:00Z"
}
```

---

## 4. Medication Stacks

### `POST /stacks`

Purpose: Persist a `medication_stacks` record and `medication_stack_items`
links. Enforces patient ownership/write consent and **rejects any
`prescription_item_id` not owned by `patient_id` (`403`/`422`)**.
Unconfirmed or uncertain entries are attached with
`included_in_evaluation = false` so they stay visible in snapshots and
reports without entering clinical threshold arithmetic.

Example request:

``` json
{
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "stack_label": "Stack after Source C",
  "previous_stack_id": "00000000-0000-0000-0000-000000000300",
  "trigger_source_id": "00000000-0000-0000-0000-000000000103",
  "prescription_item_ids": [
    "00000000-0000-0000-0000-000000000201"
  ]
}
```

Example response (`201`):

``` json
{
  "stack_id": "00000000-0000-0000-0000-000000000301",
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "previous_stack_id": "00000000-0000-0000-0000-000000000300",
  "trigger_source_id": "00000000-0000-0000-0000-000000000103",
  "included_items": 1,
  "excluded_uncertain_items": 0,
  "created_at": "2027-01-01T10:06:00Z"
}
```

### `GET /patients/{patient_id}/stacks`

Purpose: List stack progression timeline (`stack_id`, `stack_label`,
`previous_stack_id`, `trigger_source_id`, item counts, `created_at`).

### `GET /stacks/{stack_id}`

Purpose: Return consolidated medication entries with full source
attribution, canonical normalization state (including
`ingredient_components`), status, confirmation state, and
`included_in_evaluation`. Enforces stack -> patient read access.

---

## 5. Deterministic Safety Analysis

### `POST /analyze`

Purpose: Evaluate the complete eligible stack + `patient_contexts`
snapshot using deterministic, versioned rules (`analyze_stack`),
creating an immutable `analysis_runs` record.

-   **Strict `rule_mode` guard:** `"synthetic_demo_only"` is **blocked
    (`403 SYNTHETIC_MODE_DISALLOWED`)** unless the patient record has
    `consent_status = "synthetic_demo"`. Real patient records may use
    only `"reviewed_clinical_only"`, and unreviewed clinical rules are
    never activated.
-   Supports optional `previous_analysis_id` and `trigger_source_id` to
    anchor before-vs-after timeline comparisons.

Example request:

``` json
{
  "stack_id": "00000000-0000-0000-0000-000000000301",
  "rule_mode": "synthetic_demo_only",
  "previous_analysis_id": null,
  "trigger_source_id": null,
  "patient_context": null
}
```

Example response (`201`):

``` json
{
  "analysis_id": "00000000-0000-0000-0000-000000000401",
  "stack_id": "00000000-0000-0000-0000-000000000301",
  "previous_analysis_id": null,
  "trigger_source_id": null,
  "engine_version": "0.1.0",
  "rule_mode": "synthetic_demo_only",
  "status": "insufficient_information",
  "findings": [],
  "missing_context": ["verified_medication_details"],
  "disclaimer": "Informational prototype only. Does not diagnose, prescribe, recommend medication changes, or replace qualified clinical judgment.",
  "created_at": "2027-01-01T10:07:00Z"
}
```

### `GET /patients/{patient_id}/analyses`

Purpose: List chronological `analysis_runs` summaries (`analysis_id`,
`stack_id`, `previous_analysis_id`, `trigger_source_id`, `status`,
`rule_mode`, `engine_version`, finding counts, `created_at`) for
Dashboard timeline hydration and Third Prescription before/after diffs.

### `GET /analyses/{analysis_id}`

Purpose: Return the immutable `analysis_runs` snapshot (`stack_snapshot`,
`patient_context_snapshot`, `engine_version`, `rule_mode`, `status`,
`previous_analysis_id`, `trigger_source_id`) and all `risk_findings`.

Each finding includes:
- `finding_id`, `finding_code`, `category`, `status` (`potential_concern` | `no_configured_rule_triggered` | `insufficient_information` | `needs_confirmation`), `severity_label`
- `rule_id` (nullable for stack-level uncertainty findings), `rule_code`, `rule_version`, `rule_origin`, `context_requirements`, `rule_limitations`
- `contributing_item_ids[]`
- `calculation_details` (inputs, units, time window, arithmetic, configured threshold)
- `evidence_references[]` (`evidence_id`, `source_code`, `evidence_tier`, `supporting_section`)
- `limitations`, `missing_context[]`, `explanation`, `created_at`

---

## 6. Evidence & Clinician Review Report

### `GET /evidence/{evidence_id}`

Purpose: Return registered `evidence_sources` metadata and exact
supporting section (supports lookup by deterministic UUID or stable
`source_code`, e.g. `SYNTH-EVD-001`). Exposes `evidence_tier`,
`review_status`, `relevant_section`, `limitations`, and linked rule
context/limitations.

### `GET /reports/{analysis_id}`

Purpose: Generate a structured review summary strictly from stored
immutable `analysis_runs` and `risk_findings` data (including both
evaluated items and excluded uncertain items from `stack_snapshot`).
Enforces analysis -> patient read access. Must include the
informational-only disclaimer and never recommend medication changes.

---

## Common error response

``` json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A required field is missing or invalid.",
    "details": []
  }
}
```

Suggested HTTP status codes: `200` retrieval/update, `201` created, `400`
malformed request, `401` unauthenticated, `403` unauthorized / consent
revoked or withdrawn / synthetic mode disallowed, `404` not found,
`422` schema or cross-patient validation failure, `500` unexpected
server error.

## Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial proposed API contract |
| 0.2 | Added `POST /patients`, `PUT /patients/{patient_id}/context`, canonical enums, confirmation audit fields, and `rule_mode` |
| 0.3 | Added consent grant/revoke/list & withdrawal endpoints, `GET` list/refresh endpoints for all 6 frontend screens, `POST /sources/upload` multipart endpoint, extraction idempotency, cross-patient stack guards, `synthetic_demo_only` protection on real patients, and rule context/limitations in analysis responses |
