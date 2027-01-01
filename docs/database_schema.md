# The Third Prescription --- Database Schema Specification

> Version 0.3 --- Final pre-implementation specification. Do not store
> real patient data in the hackathon demo. Use synthetic data only,
> enforce strict data minimization, append-only consent history, and
> Supabase Row Level Security (RLS) without `service_role` bypasses.

## 1. Design principles

-   **Data minimization and consent:** Store only minimal non-identifying
    patient descriptors (`display_label`, structured clinical context
    needed by configured rules) and record explicit consent state.
-   **Append-only consent history:** Preserve all clinician/caregiver
    grants, expirations, and revocations in `clinician_patient_consents`
    without overwriting historical records.
-   **Strict ownership & zero `service_role` bypass:** Require non-null
    `patients.owner_user_id` on all Supabase records, derive user
    identity strictly from verified authentication (`auth.uid()`), and
    execute patient-scoped queries under RLS—never using `service_role`
    to bypass patient-level authorization.
-   **Source provenance:** Preserve every prescription source and its
    original content reference (`storage_reference` or `original_text`).
-   **Non-destructive medication history:** Never silently overwrite
    earlier medication entries or erase original extracted values;
    record confirmations in `medication_confirmations`.
-   **Explicit medication status:** Track `active`, `discontinued`,
    `historical`, `leftover`, `otc`, or `uncertain` on every entry.
-   **Combination-product accuracy:** Represent multi-ingredient
    products with per-ingredient strengths (`ingredient_components`).
-   **Immutable & timeline-linked snapshots:** Persist `medication_stacks`
    with `previous_stack_id` and `trigger_source_id`, and freeze
    `stack_snapshot` and `patient_context_snapshot` inside
    `analysis_runs`.
-   **Deterministic rule governance:** Distinguish `reviewed_clinical`
    rules/evidence from `synthetic_test_only` fixtures; never activate
    unreviewed clinical rules or allow `synthetic_demo_only` runs on real
    patient profiles.

## 2. Canonical Enumerations

-   `source_type`: `image`, `pdf`, `typed_text`, `patient_reported`
-   `extraction_status`: `pending`, `extracted`, `needs_confirmation`,
    `unreadable`, `failed`
-   `medication_status`: `active`, `discontinued`, `historical`,
    `leftover`, `otc`, `uncertain`
-   `normalization_status`: `verified`, `unverified`, `ambiguous`
-   `consent_status` (patient): `synthetic_demo`, `pending`, `granted`,
    `withdrawn`
-   `consent_action` (`clinician_patient_consents`): `grant`, `revoke`
-   `clinician_consent_status`: `pending`, `granted`, `revoked`,
    `expired`
-   `grantee_role`: `clinician`, `caregiver`
-   `consent_scope`: `read_only`, `confirm_and_review`
-   `rule_origin` / `evidence_tier`: `reviewed_clinical`,
    `synthetic_test_only`
-   `rule_mode`: `reviewed_clinical_only`, `synthetic_demo_only`
-   `rule_status`: `draft`, `reviewed`, `active`, `retired`
-   `evidence_review_status`: `unreviewed`, `reviewed`, `rejected`,
    `synthetic_fixture`
-   `analysis_status`: `completed`, `insufficient_information`,
    `needs_confirmation`, `failed`
-   `finding_status`: `potential_concern`,
    `no_configured_rule_triggered`, `insufficient_information`,
    `needs_confirmation`

## 3. Proposed tables

### `patients`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Internal patient identifier |
| `owner_user_id` | UUID, **NOT NULL** | Verified authenticated owner ID (`auth.uid()`) required for all Supabase patient records |
| `display_label` | TEXT, NOT NULL | Demo-safe label; avoid unnecessary personal identifiers |
| `consent_status` | TEXT, NOT NULL | `synthetic_demo`, `pending`, `granted`, `withdrawn` |
| `consent_recorded_at` | TIMESTAMPTZ, NOT NULL | Timestamp when initial consent or synthetic fixture status was recorded |
| `consent_withdrawn_at` | TIMESTAMPTZ, nullable | Timestamp when patient-level consent was withdrawn (blocks access immediately) |
| `created_at` | TIMESTAMPTZ, NOT NULL | Creation time (UTC) |

### `clinician_patient_consents` (Append-only Consent History)

Immutable, append-only consent log governing clinician/caregiver access.
`UPDATE` and `DELETE` operations are prohibited by RLS and database
triggers. Granting creates a new `consent_chain_id`; revoking appends a
new row referencing the same `consent_chain_id` and `supersedes_consent_id`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Consent event identifier |
| `consent_chain_id` | UUID, NOT NULL | Stable UUID grouping a grant and its subsequent revocation event |
| `supersedes_consent_id` | UUID, foreign key, nullable | References `clinician_patient_consents.id` when revoking or replacing an earlier row |
| `patient_id` | UUID, foreign key, NOT NULL | References `patients.id` |
| `grantee_user_id` | UUID, NOT NULL | Authenticated clinician or caregiver user ID |
| `granted_by_user_id` | UUID, NOT NULL | Authenticated grantor ID derived from `auth.uid()` (must be `patients.owner_user_id`) |
| `grantee_role` | TEXT, NOT NULL | `clinician` or `caregiver` |
| `consent_scope` | TEXT, NOT NULL | `read_only` or `confirm_and_review` |
| `event_action` | TEXT, NOT NULL | `grant` or `revoke` |
| `status` | TEXT, NOT NULL | `pending`, `granted`, `revoked`, `expired` |
| `expires_at` | TIMESTAMPTZ, nullable | Optional expiration timestamp (UTC) |
| `revoked_at` | TIMESTAMPTZ, nullable | Populated when `event_action = 'revoke'` |
| `reason` | TEXT, nullable | Optional non-clinical audit note |
| `created_at` | TIMESTAMPTZ, NOT NULL | Event creation time (UTC) |

### `patient_contexts`

Stores minimal structured patient context required by context-dependent
deterministic rules. Missing fields stay `null` so the engine returns
`insufficient_information` instead of guessing.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Context record identifier |
| `patient_id` | UUID, foreign key, unique, NOT NULL | References `patients.id` |
| `age_years` | INTEGER, nullable | Optional age in years when explicitly provided |
| `renal_status` | TEXT, nullable | Structured status when verified (e.g., `normal`, `impaired`, `unknown`) |
| `hepatic_status` | TEXT, nullable | Structured status when verified (e.g., `normal`, `impaired`, `unknown`) |
| `pregnancy_status` | TEXT, nullable | `not_applicable`, `pregnant`, `not_pregnant`, `unknown`, or `null` |
| `context_attributes` | JSONB, NOT NULL | Additional minimal key-value context fields required by configured rules (default `{}`) |
| `updated_at` | TIMESTAMPTZ, NOT NULL | Last update time (UTC) |

### `prescription_sources`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Source identifier |
| `patient_id` | UUID, foreign key, NOT NULL | References `patients.id` |
| `source_type` | TEXT, NOT NULL | `image`, `pdf`, `typed_text`, `patient_reported` |
| `source_label` | TEXT, NOT NULL | Human-readable source description (e.g., Clinic A, OTC label) |
| `prescriber_label` | TEXT, nullable | Non-identifying prescriber/clinic label as provided; may be `null` |
| `prescription_date` | DATE, nullable | Date shown on source |
| `storage_reference` | TEXT, nullable | Private storage key, never a public URL |
| `file_mime_type` | TEXT, nullable | Validated MIME type for uploaded files (`image/png`, `image/jpeg`, `application/pdf`) |
| `file_size_bytes` | INTEGER, nullable | Validated uploaded file size within `MAX_UPLOAD_BYTES` |
| `file_sha256` | TEXT, nullable | SHA-256 digest of uploaded artifact |
| `original_text` | TEXT, nullable | Original typed/transcribed text when applicable |
| `extraction_status` | TEXT, NOT NULL | `pending`, `extracted`, `needs_confirmation`, `unreadable`, `failed` |
| `extraction_version` | INTEGER, NOT NULL | Incremented safely on explicit re-extraction (`default 1`) |
| `document_warnings` | JSONB, NOT NULL | Array of extraction/legibility warnings (default `[]`) |
| `created_at` | TIMESTAMPTZ, NOT NULL | Ingestion time (UTC) |

### `medications`

Canonical medication catalogue records used strictly as an approved
normalization reference. Supports both single-ingredient and
multi-ingredient combination products with per-ingredient strengths.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Canonical medication record (deterministic UUID or lookup by `normalization_source_id`) |
| `display_name` | TEXT, NOT NULL | Canonical display name |
| `active_ingredient` | TEXT, nullable | Primary verified ingredient identity for single-ingredient products |
| `active_ingredients` | JSONB, NOT NULL | Array of canonical active ingredient identifiers (`[]` if unverified) |
| `ingredient_components` | JSONB, NOT NULL | Array of `{active_ingredient, strength_value, strength_unit}` for combination products (default `[]`) |
| `strength_value` | NUMERIC, nullable | Numeric strength for single-ingredient products |
| `strength_unit` | TEXT, nullable | Strength unit for single-ingredient products |
| `dosage_form` | TEXT, nullable | Tablet, capsule, liquid, etc. |
| `route` | TEXT, nullable | Route when verified |
| `normalization_source_id` | TEXT, nullable | Approved reference catalogue identifier used for mapping |
| `normalization_status` | TEXT, NOT NULL | `verified`, `unverified`, `ambiguous` |

### `prescription_items`

Preserves original extracted wording alongside confirmed structured
fields and links to canonical `medications` after normalization.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Prescription item identifier |
| `source_id` | UUID, foreign key, NOT NULL | References `prescription_sources.id` |
| `medication_id` | UUID, foreign key, nullable | References `medications.id` after normalization |
| `extraction_run_seq` | INTEGER, NOT NULL | Matches `prescription_sources.extraction_version` at extraction time |
| `is_superseded` | BOOLEAN, NOT NULL | `true` only if an unconfirmed extraction item is superseded by explicit re-extraction (`default false`) |
| `source_text` | TEXT, NOT NULL | Exact extracted or supplied wording |
| `brand_name` | TEXT, nullable | As written / confirmed |
| `active_ingredient_extracted` | TEXT, nullable | Extracted or confirmed ingredient text prior to canonical normalization |
| `strength_value` | NUMERIC, nullable | Numeric strength when unambiguous (single-ingredient) |
| `strength_unit` | TEXT, nullable | Strength unit when unambiguous (single-ingredient) |
| `ingredient_components` | JSONB, nullable | Optional per-ingredient strength breakdown for combination products |
| `strength_text` | TEXT, nullable | Original strength wording preserved |
| `dose_text` | TEXT, nullable | Original or confirmed dose wording |
| `frequency_text` | TEXT, nullable | Original or confirmed frequency wording |
| `duration_text` | TEXT, nullable | Original or confirmed duration wording |
| `route_text` | TEXT, nullable | Original or confirmed route when stated |
| `status` | TEXT, NOT NULL | `active`, `discontinued`, `historical`, `leftover`, `otc`, `uncertain` |
| `extraction_confidence` | NUMERIC, nullable | AI extraction confidence (`0.0` to `1.0`), never clinical certainty |
| `needs_confirmation` | BOOLEAN, NOT NULL | `true` when any clinically relevant field is missing or ambiguous |
| `uncertainty_reasons` | JSONB, NOT NULL | Array of explicit reasons requiring confirmation (default `[]`) |
| `confirmed_by_role` | TEXT, nullable | Role of last confirmer (`patient`, `caregiver`, `clinician`, `demo_reviewer`) |
| `confirmed_at` | TIMESTAMPTZ, nullable | Latest confirmation timestamp (UTC) |
| `created_at` | TIMESTAMPTZ, NOT NULL | Record creation time (UTC) |

### `medication_confirmations` (Append-only Audit History)

`UPDATE` and `DELETE` are prohibited. Every human confirmation or
correction appends a new event preserving prior values and provenance.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Confirmation event identifier |
| `prescription_item_id` | UUID, foreign key, NOT NULL | References `prescription_items.id` |
| `previous_values` | JSONB, NOT NULL | Snapshot of item fields before confirmation/edit |
| `confirmed_values` | JSONB, NOT NULL | Confirmed/corrected field values applied |
| `confirmed_by_role` | TEXT, NOT NULL | Role performing confirmation (`patient`, `caregiver`, `clinician`, `demo_reviewer`) |
| `actor_user_id` | UUID, NOT NULL | Verified `auth.uid()` performing confirmation |
| `confirmation_notes` | TEXT, nullable | Optional non-clinical clarification note |
| `confirmed_at` | TIMESTAMPTZ, NOT NULL | Confirmation event timestamp (UTC) |

### `medication_stacks`

Persists consolidated medication stacks referenced by `POST /stacks`,
`GET /stacks/{stack_id}`, and `POST /analyze`, plus timeline links
(`previous_stack_id`, `trigger_source_id`) for the A → A+B → A+B+C flow.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Stack identifier (`stack_id`) |
| `patient_id` | UUID, foreign key, NOT NULL | References `patients.id` |
| `previous_stack_id` | UUID, foreign key, nullable | References prior `medication_stacks.id` in progression timeline |
| `trigger_source_id` | UUID, foreign key, nullable | References `prescription_sources.id` that triggered this stack revision |
| `stack_label` | TEXT, nullable | Human-readable label (e.g., `"After Source C added"`) |
| `included_items` | INTEGER, NOT NULL | Count of confirmed/eligible items included for rule evaluation |
| `excluded_uncertain_items` | INTEGER, NOT NULL | Count of unconfirmed/uncertain items preserved in snapshot but excluded from definitive threshold calculations |
| `created_at` | TIMESTAMPTZ, NOT NULL | Stack creation time (UTC) |
| `updated_at` | TIMESTAMPTZ, NOT NULL | Last update time (UTC) |

### `medication_stack_items`

| Column | Type | Notes |
| --- | --- | --- |
| `stack_id` | UUID, foreign key, NOT NULL | References `medication_stacks.id` |
| `prescription_item_id` | UUID, foreign key, NOT NULL | References `prescription_items.id` (must belong to `medication_stacks.patient_id`) |
| `included_in_evaluation` | BOOLEAN, NOT NULL | `false` if `needs_confirmation`, `status = 'uncertain'`, or unverified/ambiguous normalization; still preserved in snapshot |
| `exclusion_reason` | TEXT, nullable | Explicit reason when excluded from deterministic calculations |
| `added_at` | TIMESTAMPTZ, NOT NULL | Time item was attached to stack (UTC) |
| Primary key | (`stack_id`, `prescription_item_id`) | Prevents duplicate item links in one stack |

### `safety_rules`

Deterministic UUIDs (e.g., UUIDv5 derived from `rule_code:version`) keep
in-memory and Supabase rule references consistent.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Deterministic rule record identifier |
| `rule_code` | TEXT, NOT NULL | Stable unique code (unique with `version`) |
| `version` | TEXT, NOT NULL | Explicit semantic/date version |
| `title` | TEXT, NOT NULL | Rule title |
| `category` | TEXT, NOT NULL | `duplicate_ingredient`, `cumulative_exposure`, `multi_agent`, `timing_conflict` |
| `rule_origin` | TEXT, NOT NULL | `reviewed_clinical` or `synthetic_test_only` |
| `logic_reference` | TEXT, NOT NULL | Code/config identifier; never store executable user-supplied code |
| `context_requirements` | JSONB, NOT NULL | Required `patient_contexts` and item fields before evaluation |
| `limitations` | TEXT, NOT NULL | Known applicability limits and caveats |
| `status` | TEXT, NOT NULL | `draft`, `reviewed`, `active`, `retired` |
| `reviewed_at` | TIMESTAMPTZ, nullable | Clinician review timestamp (UTC) |

### `evidence_sources`

Deterministic UUIDs (derived from `source_code`) keep in-memory and
Supabase evidence references consistent.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Deterministic evidence record identifier |
| `source_code` | TEXT, unique, NOT NULL | Stable source code (e.g., `EVD-001`, `SYNTH-EVD-001`) |
| `evidence_tier` | TEXT, NOT NULL | `reviewed_clinical` or `synthetic_test_only` |
| `title` | TEXT, NOT NULL | Full title |
| `organization` | TEXT, NOT NULL | Issuer/authors (or `"Synthetic Test Fixture"` for demo-only entries) |
| `url_or_identifier` | TEXT, NOT NULL | URL, DOI, publication ID, or synthetic fixture reference |
| `publication_date` | DATE, nullable | Publication date |
| `accessed_at` | TIMESTAMPTZ, nullable | Date checked |
| `relevant_section` | TEXT, NOT NULL | Exact section/page/table |
| `limitations` | TEXT, NOT NULL | Applicability and caveats |
| `review_status` | TEXT, NOT NULL | `unreviewed`, `reviewed`, `rejected`, `synthetic_fixture` |

### `rule_evidence`

| Column | Type | Notes |
| --- | --- | --- |
| `rule_id` | UUID, foreign key, NOT NULL | References `safety_rules.id` |
| `evidence_id` | UUID, foreign key, NOT NULL | References `evidence_sources.id` |
| `supporting_section` | TEXT, NOT NULL | Exact supporting passage location |
| Primary key | (`rule_id`, `evidence_id`) | Many-to-many mapping |

### `analysis_runs`

Immutable evaluation snapshot. `UPDATE` and `DELETE` are prohibited.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Analysis identifier |
| `patient_id` | UUID, foreign key, NOT NULL | References `patients.id` |
| `stack_id` | UUID, foreign key, NOT NULL | References `medication_stacks.id` |
| `previous_analysis_id` | UUID, foreign key, nullable | References prior `analysis_runs.id` for before/after comparison |
| `trigger_source_id` | UUID, foreign key, nullable | References `prescription_sources.id` motivating re-analysis |
| `stack_snapshot` | JSONB, NOT NULL | Immutable snapshot of all stack entries (both evaluated and excluded uncertain entries) |
| `patient_context_snapshot` | JSONB, NOT NULL | Immutable snapshot of `patient_contexts` evaluated during this run |
| `engine_version` | TEXT, NOT NULL | Deterministic safety engine version |
| `rule_mode` | TEXT, NOT NULL | `reviewed_clinical_only` or `synthetic_demo_only` |
| `status` | TEXT, NOT NULL | `completed`, `insufficient_information`, `needs_confirmation`, `failed` |
| `created_at` | TIMESTAMPTZ, NOT NULL | Analysis time (UTC) |

### `risk_findings`

Immutable once created with its parent `analysis_runs` row.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID, primary key | Finding identifier |
| `analysis_id` | UUID, foreign key, NOT NULL | References `analysis_runs.id` |
| `rule_id` | UUID, foreign key, nullable | References `safety_rules.id`; `NULL` permitted for stack-level uncertainty/insufficient-information findings |
| `finding_code` | TEXT, NOT NULL | Stable finding code |
| `category` | TEXT, NOT NULL | `duplicate_ingredient`, `cumulative_exposure`, `multi_agent`, `timing_conflict`, `missing_information` |
| `severity_label` | TEXT, nullable | Only if defined by reviewed rule (or labeled `synthetic_test_only`) |
| `status` | TEXT, NOT NULL | `potential_concern`, `no_configured_rule_triggered`, `insufficient_information`, `needs_confirmation` |
| `contributing_item_ids` | JSONB, NOT NULL | Array of contributing `prescription_items.id` UUIDs |
| `calculation_details` | JSONB, NOT NULL | Inputs, units, time window, calculation, and configured threshold |
| `missing_context` | JSONB, NOT NULL | Array of missing fields/context preventing evaluation (default `[]`) |
| `explanation` | TEXT, NOT NULL | Constrained, non-prescriptive explanation of the finding |
| `limitations` | TEXT, NOT NULL | Context and evidence limitations |
| `created_at` | TIMESTAMPTZ, NOT NULL | Finding time (UTC) |

## 4. Relationships & Integrity Rules

-   One `patients` row owns zero or one `patient_contexts`, many `clinician_patient_consents` events, many `prescription_sources`, many `medication_stacks`, and many `analysis_runs`.
-   `medication_stack_items` enforces same-patient integrity via a database trigger (and backend validation) verifying `prescription_items -> prescription_sources.patient_id = medication_stacks.patient_id`, blocking cross-patient item injection.
-   `clinician_patient_consents`, `medication_confirmations`, `analysis_runs`, and `risk_findings` are append-only/immutable.

## 5. Supabase Row Level Security (RLS) & Access Model

1.  **Zero `service_role` bypass:** Application requests must execute with the caller's verified JWT (`auth.uid()`), never with `SUPABASE_SERVICE_ROLE_KEY` to bypass patient authorization.
2.  **Mandatory authenticated owner:** `patients.owner_user_id` is `NOT NULL` in PostgreSQL. In Supabase, even synthetic demo records belong to a dedicated signed-in demo account's `auth.uid()`.
3.  **Reusable access predicate (`has_patient_access(p_patient_id, required_scope)`):**
    -   Returns `true` if `p.owner_user_id = auth.uid()` AND (`p.consent_status != 'withdrawn'` OR read-only audit of patient's own withdrawal state where permitted).
    -   Otherwise returns `true` for a clinician/caregiver **only if**:
        -   `p.consent_status != 'withdrawn'`, AND
        -   there exists a latest event in `clinician_patient_consents` per `consent_chain_id` for `(p.id, auth.uid())` where `status = 'granted'`, no subsequent `event_action = 'revoke'` row exists in that `consent_chain_id`, `(expires_at IS NULL OR expires_at > now())`, and `consent_scope` satisfies `required_scope` (`'confirm_and_review'` satisfies both read and confirm; `'read_only'` satisfies read only).
4.  **Immediate revocation & withdrawal:** Because `has_patient_access` evaluates live against `patients.consent_status` and append-only `clinician_patient_consents`, withdrawing patient consent or appending a `revoke` event blocks clinician access on the very next query.
5.  **Per-table RLS policies:**
    -   `patients`: `SELECT` via owner or active consent; `INSERT` requires `owner_user_id = auth.uid()`; `UPDATE` restricted to `owner_user_id = auth.uid()` (e.g., consent withdrawal).
    -   `clinician_patient_consents`: `SELECT` for owner or matching `grantee_user_id = auth.uid()`; `INSERT` only when `granted_by_user_id = auth.uid()` AND `patients.owner_user_id = auth.uid()`; `UPDATE`/`DELETE` denied for all roles.
    -   `patient_contexts`, `prescription_sources`, `prescription_items`, `medication_stacks`, `medication_stack_items`, `analysis_runs`, `risk_findings`: `SELECT` via `has_patient_access(patient_id, 'read_only')`; writes (`INSERT`/`UPDATE`) require `owner_user_id = auth.uid()` or `confirm_and_review` scope (with `UPDATE`/`DELETE` denied on immutable `analysis_runs` and `risk_findings`).
    -   `medication_confirmations`: `SELECT` via `has_patient_access(..., 'read_only')`; `INSERT` requires `actor_user_id = auth.uid()` and owner or `confirm_and_review` scope; `UPDATE`/`DELETE` denied.
    -   `safety_rules`, `evidence_sources`, `rule_evidence`, `medications`: read-only reference tables for authenticated users; writes restricted strictly to administrative migration roles.

## 6. Important implementation notes

1.  Use UUID primary keys, foreign-key constraints, and `CHECK` constraints for all status/enum columns.
2.  Add indexes on `patients.owner_user_id`, `clinician_patient_consents(patient_id, grantee_user_id, consent_chain_id, created_at)`, `prescription_sources.patient_id`, `prescription_items.source_id`, `medication_confirmations.prescription_item_id`, `medication_stacks.patient_id`, `analysis_runs.patient_id`, `risk_findings.analysis_id`, and `(safety_rules.rule_code, safety_rules.version)`.
3.  Store all timestamps in UTC (`TIMESTAMPTZ`).
4.  Never expose `storage_reference` internal bucket keys publicly; use short-lived private signed access strictly after RLS authorization.
5.  Enforce an application and DB-level constraint preventing `reviewed_clinical` rules from becoming `active` without linked `reviewed` evidence.

## 7. Open decisions for implementation

-   Exact Supabase Auth sign-in UX for the hackathon demo (single pre-seeded synthetic demo account vs. email/magic-link login for two demo personas: patient + clinician).
-   Retention and deletion schedule for private prescription files in Supabase Storage.
-   Target external medication reference dataset (e.g., RxNorm) for post-hackathon production normalization beyond the approved synthetic catalogue.

## 8. Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial proposed schema |
| 0.2 | Added `patient_contexts`, `medication_confirmations`, `medication_stacks`, `medication_stack_items`, canonical enums, `rule_origin` / `evidence_tier` gating, and RLS ownership fields |
| 0.3 | Added append-only `clinician_patient_consents`, non-null `owner_user_id`, zero-`service_role` RLS model, nullable `risk_findings.rule_id`, `previous_stack_id` / `previous_analysis_id` / `trigger_source_id`, `ingredient_components`, upload metadata, and re-extraction tracking |
