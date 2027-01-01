# Testing Specifications

> Version 0.3 --- Final pre-implementation test plan aligned with
> `database_schema.md`, `api_specification.md`,
> `ai_extraction_contract.md`, `medication_safety_rules.md`,
> `evidence_sources.md`, and `frontend_screen_specifications.md`.

## 1. Purpose

Define the minimum test plan for **The Third Prescription** before implementation. Tests verify reliable data handling, deterministic analysis, traceable findings, confirmation and consent auditability, patient isolation, refreshable UI hydration, and safe behavior when information is missing or ambiguous.

This document is an implementation specification. It does not establish clinical thresholds, validate medical rules, or authorize clinical use.

## 2. Safety and Test Principles

- Use synthetic patient and prescription data only (`consent_status = "synthetic_demo"`).
- Keep clinical rule definitions separate from test fixtures.
- Use mock or explicitly `synthetic_test_only` rule values; never present them as real clinical thresholds.
- Never activate unreviewed clinical rules (`reviewed_clinical` rules without `reviewed` evidence) and block `synthetic_demo_only` runs on real patient profiles (`consent_status != "synthetic_demo"`).
- Never treat missing, ambiguous, or unconfirmed information as proof of safety.
- Every generated finding must be traceable to its input records, `patient_context_snapshot`, rule identifier (nullable only for stack-level uncertainty findings), rule version, `rule_origin`, and evidence reference.
- Preserve the original source and extracted values; confirmation (`medication_confirmations`) and clinician consent (`clinician_patient_consents`) must use append-only records rather than overwriting history.
- Tests must verify that the system does not recommend starting, stopping, or changing medication.
- A passing software test does not establish clinical validity.

## 3. Unit Tests

### 3.1 Prescription extraction contract & idempotency

Test that:
- Valid extraction output matches the strict Pydantic v2 schema (`extra="forbid"`) in `ai_extraction_contract.md`.
- Canonical `source_type` rejects invalid values (such as legacy `"prescription_image"`) and accepts only `image`, `pdf`, `typed_text`, `patient_reported`.
- `POST /sources` accepts JSON `typed_text` / `patient_reported`, while `POST /sources/upload` validates multipart `image` / `pdf` MIME type and `MAX_UPLOAD_BYTES`.
- `POST /extract` computes `extraction_status` (`extracted`, `needs_confirmation`, `unreadable`, `failed`) consistently with item uncertainty.
- Idempotency: calling `POST /extract` with `force_reextract = false` on an already extracted source returns existing items without creating duplicate `prescription_items`.
- Re-extraction: calling `POST /extract` with `force_reextract = true` on unconfirmed items marks prior rows `is_superseded = true` and increments `extraction_version` without erasing prior records.
- Unknown or unreadable fields remain explicitly `null`; `confidence` is validated within `[0.0, 1.0]`.
- Invalid JSON, unexpected extra fields, or malformed model output is rejected safely.

### 3.2 Medication confirmation audit history & normalization

Test that:
- `POST /medications/confirm` derives `actor_user_id` from verified authentication and appends a row in `medication_confirmations` storing `previous_values`, `confirmed_values`, `confirmed_by_role`, `actor_user_id`, and `confirmed_at`.
- Multiple consecutive confirmations/edits append new audit events without overwriting prior audit records or erasing original `source_text`.
- Known synthetic brand names map to canonical entries in the approved test catalogue.
- Combination products populate `ingredient_components` with separate per-ingredient strengths (`{active_ingredient, strength_value, strength_unit}`).
- Equivalent ingredient names normalize consistently, and different strengths are not treated as identical.
- Ambiguous or unknown names/strengths produce `normalization_status = "ambiguous"` or `"unverified"` and keep `needs_confirmation = true`.

### 3.3 Source provenance and medication status

Test that:
- Each medication entry retains its `source_id`, `source_label`, and `prescriber_label`.
- Entries classify strictly into `active`, `discontinued`, `historical`, `leftover`, `otc`, or `uncertain`.
- `discontinued` or `historical` items are preserved in the stack and excluded from active daily exposure calculations.
- Uncertain status (`uncertain`) remains visible and ineligible for definitive threshold clearance.
- Adding a new source never overwrites earlier source records.

### 3.4 Stack persistence, consolidation & cross-patient guard

Test that:
- `POST /stacks` and `GET /stacks/{stack_id}` persist and reconstruct `medication_stacks` (`previous_stack_id`, `trigger_source_id`) and `medication_stack_items`.
- `POST /stacks` rejects any `prescription_item_id` belonging to a different `patient_id` (`403`/`422`), preventing cross-patient item injection.
- Unconfirmed/uncertain items remain attached (`included_in_evaluation = false`) so they appear in `stack_snapshot` and reports while excluded from threshold arithmetic.
- Entries from multiple sources appear together without merging distinct items merely because names look similar.
- Adding a third prescription creates a new stack linked via `previous_stack_id` and triggers a new `analysis_runs` snapshot rather than mutating an earlier run.

### 3.5 Deterministic safety engine, rule governance & repository parity

Use `synthetic_test_only` rules and test-only thresholds. Test that:
- Fixed `stack_snapshot`, `patient_context_snapshot`, and rule version produce bit-for-bit reproducible results.
- `reviewed_clinical` rules with `unreviewed` or `rejected` evidence—or `status != "active"`—are strictly blocked by the rule registry.
- `POST /analyze` blocks `rule_mode = "synthetic_demo_only"` when `patients.consent_status != "synthetic_demo"`.
- `synthetic_test_only` rules run only when `rule_mode = "synthetic_demo_only"` on synthetic demo profiles and carry `rule_origin = "synthetic_test_only"` and `evidence_tier = "synthetic_test_only"`.
- Stack-level `insufficient_information` / `needs_confirmation` findings persist cleanly with nullable `risk_findings.rule_id`.
- Combination-product `ingredient_components` contribute accurate per-ingredient daily exposure sums.
- In-memory and Supabase repositories resolve identical deterministic UUIDs / `rule_code` + `source_code` lookups (`SYNTH-EVD-*`).
- Findings use only canonical statuses: `potential_concern`, `no_configured_rule_triggered`, `insufficient_information`, `needs_confirmation`.

### 3.6 Insufficient information, patient context & uncertainty

Test that:
- Missing strength, dose, frequency, or timing prevents threshold calculations and produces `insufficient_information` or `needs_confirmation`.
- Missing required `patient_contexts` fields (e.g., Scenario 4 omitting `renal_status` or `age_years`) cause context-dependent rules to return `insufficient_information` with exact `missing_context` entries.
- Conflicting source values or ambiguous normalization are never silently resolved.
- Absence of triggered rules returns `no_configured_rule_triggered` with limitations and never claims the stack is "safe".

### 3.7 Evidence, snapshots and auditability

Test that:
- Each rule-based finding references an existing `evidence_sources` record, `supporting_section`, `context_requirements`, and `rule_limitations`.
- `GET /evidence/{evidence_id}` supports both deterministic UUID and `source_code` lookups without fabricating excerpts.
- `analysis_runs` freeze `stack_snapshot`, `patient_context_snapshot`, `previous_analysis_id`, and `trigger_source_id` immutably.
- Every report links back to its `analysis_id`, `engine_version`, `rule_mode`, and informational-only disclaimer.

## 4. Integration Tests

Test the end-to-end workflow using synthetic fixtures:

1. Create a synthetic patient (`POST /patients`) and structured context (`PUT /patients/{patient_id}/context`).
2. Grant and list clinician consent (`POST /patients/{patient_id}/consents`, `GET /patients/{patient_id}/consents`), verify clinician read/review access, then test revocation (`POST .../revoke`) and withdrawal (`POST .../consent/withdraw`).
3. Register synthetic typed/uploaded sources (`POST /sources`, `POST /sources/upload`) and list them (`GET /patients/{patient_id}/sources`).
4. Extract medication details (`POST /extract`) and test `GET /sources/{source_id}` refresh and idempotency (`force_reextract = false`).
5. Confirm/correct extracted fields (`POST /medications/confirm`) and verify the append-only `medication_confirmations` audit row.
6. Create and retrieve the consolidated stack (`POST /stacks`, `GET /patients/{patient_id}/stacks`, `GET /stacks/{stack_id}`).
7. Run deterministic analysis (`POST /analyze`) and retrieve the immutable snapshot (`GET /patients/{patient_id}/analyses`, `GET /analyses/{analysis_id}`).
8. Retrieve evidence (`GET /evidence/{evidence_id}`) and clinician review report (`GET /reports/{analysis_id}`).
9. Add a third synthetic prescription (Source C), rebuild the stack with `previous_stack_id` and `trigger_source_id`, re-run `POST /analyze` with `previous_analysis_id`, and verify full-stack re-evaluation creates a fresh snapshot surfacing the new finding.

## 5. User Interface Tests

Cover all 8 states across the 6 screens and verify **page-refresh hydration** (navigating directly to or reloading Dashboard, Intake, Stack, Analysis, Evidence Explorer, and Report re-hydrates data from backend `GET` endpoints):
- Empty, Loading, Successful, Partial extraction, Needs-confirmation, Insufficient-information, Error, and No-configured-rule-triggered states.
- Distinguishable confirmed vs. needs-confirmation entries, visible source labels, `synthetic_test_only` indicators, non-color-only badges, and no reassuring "safe" or prescriptive language.

## 6. Security, Consent, Patient Isolation and Privacy Tests

- Verify authentication (`401`) and verified token identity derivation (`owner_user_id`, `granted_by_user_id`, `actor_user_id` ignore request-body spoofing).
- Verify **patient isolation** at both API and Supabase RLS layers (without `service_role` bypasses): User A cannot access User B's patient, context, consents, sources, items, stacks, analyses, or reports.
- Verify non-null `owner_user_id` requirement in Supabase schema/RLS.
- Verify append-only `clinician_patient_consents`: `UPDATE`/`DELETE` attempts are denied; expired or revoked consents and `consent_status = "withdrawn"` block clinician access immediately.
- Verify `POST /stacks` rejects cross-patient `prescription_item_ids`.
- Verify `POST /analyze` blocks `synthetic_demo_only` on non-synthetic patients.
- Verify upload MIME/size restrictions (`MAX_UPLOAD_BYTES`), private storage isolation, server-only secrets (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), `.env*` Git exclusion, and PHI-redacted logs.

## 7. Continuous Integration Checks

- Frontend ESLint (`npm run lint`), TypeScript (`npx tsc --noEmit`), Vitest (`npx vitest run`), production build (`npm run build`).
- Backend lint (`ruff check .`), unit, integration, contract, consent, and patient-isolation tests (`pytest`).

## 8. Acceptance Criteria & Release Gate

All contract, auditability, consent, patient-isolation, uncertainty, and Source A → B → C re-analysis tests pass using synthetic fixtures only. Passing software tests does not establish clinical validation; real-world use requires qualified clinical, regulatory, security, and legal review.
