# The Third Prescription --- Backend Module Specifications

> Version 0.3 --- Final pre-implementation specification. Proposed
> backend: Python 3.14 + FastAPI + Pydantic v2 + Supabase PostgreSQL +
> server-side Gemini API extraction. This is a prototype plan, not a
> clinically validated system.

## Backend responsibilities

-   Derive user identity strictly from verified authentication
    (`auth.uid()`), require non-null `owner_user_id` on Supabase patient
    records, and execute queries under Supabase RLS without
    `service_role` bypasses.
-   Enforce append-only `clinician_patient_consents` grants/revocations
    and immediate patient-level `consent_status = "withdrawn"` blocking.
-   Manage minimal structured `patient_contexts` required by
    context-dependent deterministic rules.
-   Accept JSON typed/patient-reported sources (`POST /sources`) and
    validated multipart uploads (`POST /sources/upload`) with private
    storage and SHA-256 checksums.
-   Run server-side Gemini extraction (`POST /extract`) into the strict
    Pydantic v2 schema in `ai_extraction_contract.md` with idempotent
    default behavior and safe superseding re-extraction.
-   Record human confirmations/corrections in append-only
    `medication_confirmations` and normalize via an approved reference
    catalogue (supporting `ingredient_components` for combination
    products).
-   Persist `medication_stacks` (`previous_stack_id`, `trigger_source_id`),
    reject cross-patient item injection, and preserve unconfirmed items in
    snapshots while excluding them from clinical threshold calculations.
-   Block `synthetic_demo_only` runs on real patient profiles and never
    activate unreviewed clinical rules.
-   Evaluate the complete eligible stack + `patient_context_snapshot`
    deterministically, supporting nullable `risk_findings.rule_id` for
    stack-level uncertainty findings, and expose rule context,
    limitations, and deterministic evidence references (`UUID` or
    `source_code`) across all 6 frontend screens.

## Planned project structure

``` text
backend/
  app/
    main.py
    api/
      dependencies.py
      routes/
        patients.py
        consents.py
        sources.py
        extraction.py
        medications.py
        stacks.py
        analysis.py
        evidence.py
        reports.py
    core/
      config.py
      security.py
    schemas/
      common.py
      patient.py
      consent.py
      source.py
      extraction.py
      medication.py
      stack.py
      analysis.py
    services/
      patient_service.py
      consent_service.py
      extraction_service.py
      gemini_client.py
      normalization_service.py
      stack_service.py
      analysis_service.py
      evidence_service.py
      report_service.py
    safety/
      engine.py
      rule_registry.py
      rules/
        duplicate_ingredient.py
        cumulative_exposure.py
        multi_agent.py
        timing_conflict.py
    repositories/
      base.py
      patient_repository.py
      consent_repository.py
      source_repository.py
      medication_repository.py
      stack_repository.py
      analysis_repository.py
      memory_store.py
      supabase_repository.py
    fixtures/
      synthetic_catalogue.py
      synthetic_scenarios.py
    tests/
  requirements.txt
  pytest.ini
  .env.example
  README.md
```

## Module specifications

### 1. Patient, context & consent management (`patient_service.py`, `consent_service.py`)

Responsibilities:
-   Create minimal `patients` records deriving `owner_user_id` strictly
    from verified authentication (`auth.uid()`).
-   Provide patient list (`GET /patients`) and summary hydration
    (`GET /patients/{patient_id}`) for Dashboard refresh.
-   Manage minimal `patient_contexts` (`GET`/`PUT /patients/{id}/context`).
-   Append `grant` and `revoke` events in `clinician_patient_consents`
    without overwriting historical consent records, and enforce
    immediate `consent_status = "withdrawn"` / revocation blocking.

Must not:
-   Accept `owner_user_id` or `granted_by_user_id` from request payloads.
-   Bypass patient-level RLS with `service_role`.

### 2. Source ingestion & retrieval (`source_repository.py`, `sources.py`)

Responsibilities:
-   Handle JSON `typed_text` / `patient_reported` sources on
    `POST /sources` and binary `image` / `pdf` uploads on
    `POST /sources/upload` (`multipart/form-data`).
-   Enforce allowed MIME types (`image/png`, `image/jpeg`,
    `application/pdf`) and `MAX_UPLOAD_BYTES`, compute `file_sha256`,
    and store files in private storage.
-   Provide `GET /patients/{patient_id}/sources` and
    `GET /sources/{source_id}` (returning extracted items for page
    refresh on Prescription Intake).

Must not:
-   Treat extraction output as confirmed medication data.
-   Expose private `storage_reference` keys or secrets.

### 3. AI extraction service (`extraction_service.py`, `gemini_client.py`)

Responsibilities:
-   Validate source -> patient ownership and active write consent before
    extraction.
-   Enforce idempotency when `force_reextract = false` on already
    extracted sources; when `force_reextract = true` (unconfirmed items
    only), mark superseded rows `is_superseded = true` and increment
    `extraction_version`.
-   Send content server-side to Gemini API (or mock adapter when
    `USE_MOCK_EXTRACTION=true`) requesting `ai_extraction_contract.md`.
-   Validate output strictly with Pydantic v2 (`extra="forbid"`), set
    `extraction_status`, and preserve `source_text` and
    `uncertainty_reasons`.

Must not:
-   Invent missing fields, thresholds, or clinical conclusions.
-   Expose `GEMINI_API_KEY` to clients or logs.

### 4. Confirmation & medication normalization (`medications.py`, `normalization_service.py`)

Responsibilities:
-   Provide `GET /patients/{patient_id}/medications` for Medication Stack
    hydration and filtering.
-   Verify ownership or `confirm_and_review` consent, derive
    `actor_user_id` from `auth.uid()`, and append every edit to
    `medication_confirmations`.
-   Normalize against the approved reference catalogue (deterministic
    UUIDs), supporting `ingredient_components` for combination products
    and returning `verified`, `unverified`, or `ambiguous`.

Must not:
-   Overwrite original `source_text` or confirmation audit history.
-   Guess generic ingredients or merge entries by display name similarity.

### 5. Stack service (`stack_service.py`, `stack_repository.py`)

Responsibilities:
-   Validate patient ownership and **reject any `prescription_item_id`
    belonging to another patient (`403`/`422`)**.
-   Persist `medication_stacks` (`previous_stack_id`, `trigger_source_id`)
    and `medication_stack_items`, preserving unconfirmed/uncertain items
    in snapshots with `included_in_evaluation = false` while excluding
    them from clinical threshold calculations.
-   Provide `GET /patients/{patient_id}/stacks` and
    `GET /stacks/{stack_id}`.

Must not:
-   Allow cross-patient item injection or discard unconfirmed items from
    visibility/audit snapshots.

### 6. Deterministic safety engine (`safety/engine.py`, `safety/rule_registry.py`)

Responsibilities:
-   Enforce `rule_mode` protection: **block `synthetic_demo_only` on
    real patient records (`consent_status != "synthetic_demo"`)**.
-   Enforce rule activation governance: never activate unreviewed
    clinical rules; use deterministic UUIDs / stable `rule_code` +
    `version` parity between in-memory and Supabase repositories.
-   Evaluate eligible confirmed entries (including per-ingredient
    `ingredient_components` arithmetic) and `patient_context_snapshot`.
-   Produce immutable `analysis_runs` (`previous_analysis_id`,
    `trigger_source_id`) and `risk_findings` (allowing nullable
    `rule_id` for stack-level uncertainty findings, and exposing
    `context_requirements` and `rule_limitations` in responses).
-   Provide `GET /patients/{patient_id}/analyses` and
    `GET /analyses/{analysis_id}`.

Must not:
-   Use LLMs to invent/execute rules, mutate prior `analysis_runs`, or
    claim `no_configured_rule_triggered` proves safety.

### 7. Evidence & Report services (`evidence_service.py`, `report_service.py`)

Responsibilities:
-   Resolve evidence by deterministic UUID or `source_code`
    (`SYNTH-EVD-*`), exposing `evidence_tier`, `review_status`,
    `relevant_section`, linked rule context/limitations, and caveats.
-   Generate reports strictly from stored immutable `analysis_runs`
    snapshots (surfacing both evaluated and excluded uncertain items)
    with the informational-only disclaimer.

Must not:
-   Fabricate citations, present `synthetic_test_only` fixtures as
    clinical guidance, or recommend medication changes.

## Cross-cutting requirements

-   Pydantic v2 (`extra="forbid"`, no `pydantic.v1`).
-   Verified JWT authentication (`auth.uid()`) and Supabase RLS on all
    patient-scoped tables; zero `service_role` authorization bypasses.
-   Repository abstraction (`memory_store.py` vs. `supabase_repository.py`)
    preserving identical deterministic rule/evidence IDs and behavior.
-   PHI-free operational logs and structured error codes (`401`, `403`,
    `404`, `422`).

## Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial backend module specification |
| 0.2 | Added `patient_service.py`, `evidence_service.py`, audit trail, stack persistence, and Python 3.14 / Pydantic v2 notes |
| 0.3 | Added `consent_service.py`, zero-`service_role` RLS, `POST /sources/upload`, extraction idempotency, cross-patient stack validation, `synthetic_demo_only` blocking on real patients, `ingredient_components`, nullable `rule_id`, deterministic IDs, and list/refresh routes |
