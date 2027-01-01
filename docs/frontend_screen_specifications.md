# The Third Prescription --- Frontend Screen Specifications

> Version 0.3 --- Final pre-implementation specification. The exported
> Stitch screens are the visual reference. Keep the UI informational,
> accessible, explicit about uncertainty, and resilient to page reload
> and navigation.

## Product-wide UI requirements

-   Use the existing Stitch design direction as the starting point.
-   Frontend: Next.js + React + Tailwind CSS v4 (`@theme` tokens in
    `globals.css`).
-   Use consistent typography, spacing, buttons, cards, tables, and
    status indicators.
-   Support desktop-first judging demo while keeping layouts responsive.
-   Use accessible labels, keyboard navigation, visible focus states,
    and sufficient contrast.
-   Never use color alone to communicate a risk state.
-   Show source attribution and confirmation status wherever medication
    entries appear.
-   Never present `no_configured_rule_triggered` as proof that a
    medication stack is safe.
-   Do not offer medication start, stop, or dose-change instructions.
-   **Refresh & navigation hydration:** Every screen must hydrate from
    backend `GET` endpoints (using URL query/route IDs or active
    `patient_id` selection) rather than relying solely on transient
    in-memory React state.

## Screen 1 --- Dashboard

**Goal:** Give a quick overview of the consolidated medication stack and
recent analysis.

Data hydration: `GET /patients`, `GET /patients/{patient_id}`,
`GET /patients/{patient_id}/sources`,
`GET /patients/{patient_id}/stacks`,
`GET /patients/{patient_id}/analyses`, and `GET /analyses/{analysis_id}`
(supporting `previous_analysis_id` and `trigger_source_id` comparison).

Required elements: - Page title and synthetic patient/demo label. -
Count of medication entries and source documents. - Summary of active,
historical, OTC, leftover, and uncertain entries. - Recent analysis
status. - Clear action to add a prescription source. - Third
Prescription timeline / stack progression component.

Signature interaction: 1. Show the stack after Source A. 2. Add Source B
and show the updated stack. 3. Add Source C and trigger a full-stack
re-analysis. 4. Compare the before and after findings via
`previous_analysis_id`. 5. Make clear that the change is a newly
detected potential concern, not a treatment instruction.

States: - Empty stack - Loading - Analysis complete - Insufficient
information - Analysis error

## Screen 2 --- Prescription Intake

**Goal:** Add prescription information from fragmented sources.

Data hydration & actions: `POST /sources` (JSON for `typed_text` /
`patient_reported`), `POST /sources/upload` (`multipart/form-data` for
`image` / `pdf`), `POST /extract`, `GET /patients/{patient_id}/sources`,
`GET /sources/{source_id}` (reloads extraction items and warnings after
navigation/refresh), and `POST /medications/confirm`.

Required elements: - Upload area for image (`image/png`, `image/jpeg`)
or PDF (`application/pdf`). - Typed-text (`typed_text`) and
patient-reported (`patient_reported`) entry options. - Canonical source
type selector (`image`, `pdf`, `typed_text`, `patient_reported`). -
Optional source label, prescriber label, and prescription date. -
Extraction progress state. - Extracted medication review list. - Visible
uncertainty (`uncertainty_reasons`) and missing-field indicators. -
Confirm/correct action (`POST /medications/confirm`) recorded with audit
provenance before entries are eligible for definitive rule evaluation.

States: - No file selected - Uploading - Extraction in progress -
Extraction complete - Unreadable or unsupported document - Needs
confirmation - Upload or extraction failure

## Screen 3 --- Medication Stack

**Goal:** Show all medication entries together with provenance and
status.

Data hydration & actions: `GET /patients/{patient_id}/medications`,
`GET /patients/{patient_id}/stacks`, `GET /stacks/{stack_id}`, and
`POST /stacks`.

Required elements: - Consolidated list of medication entries (including
unconfirmed items marked `included_in_evaluation = false`). -
Brand/source wording and normalized ingredient(s), including
`ingredient_components` for combination products when verified. -
Strength, dose, frequency, duration, and route as available. - Source
document / prescriber label. - Entry status: `active`, `discontinued`,
`historical`, `leftover`, `otc`, or `uncertain`. - Confirmation status. -
Filters by source and status. - Clear indication when normalization is
`unverified` or `ambiguous`.

Do not silently merge entries. Preserve each source entry even when
multiple entries map to one ingredient.

## Screen 4 --- Compound Risk Analysis

**Goal:** Present findings from deterministic, versioned rules applied
to the complete eligible stack.

Data hydration & actions: `POST /analyze`,
`GET /patients/{patient_id}/analyses`, and `GET /analyses/{analysis_id}`.

Required elements: - Analysis timestamp, `engine_version`, and
`rule_mode` (visibly labeling `synthetic_test_only` demo findings so
they are never mistaken for clinical guidance). - Overall analysis
status. - Finding categories: `duplicate_ingredient`,
`cumulative_exposure`, `multi_agent`, `timing_conflict`,
`missing_information`. - For each finding: contributing entries, source
attribution, rule ID/version/origin (nullable `rule_id` for stack-level
uncertainty findings), inputs, units, time window, calculation (where
applicable), evidence reference, `context_requirements`,
`rule_limitations`, and `missing_context`. - Link to Evidence Explorer.

Allowed canonical status codes & labels: - `potential_concern`
(`Potential concern detected`) - `no_configured_rule_triggered`
(`No configured rule triggered`) - `insufficient_information`
(`Insufficient information`) - `needs_confirmation`
(`Needs confirmation`)

Never label the whole stack "safe" based only on an absence of findings.

## Screen 5 --- Evidence Explorer

**Goal:** Make each finding explainable and auditable.

Data hydration: `GET /analyses/{analysis_id}` (for exact rule
`context_requirements`, `rule_limitations`, and `calculation_details`)
and `GET /evidence/{evidence_id}` (supports UUID or `source_code`).

Required elements: - Rule title, stable ID, version, and `rule_origin`
(`reviewed_clinical` vs. `synthetic_test_only`). - Evidence source
title, `evidence_tier`, and issuing organization. - Exact relevant
section, page, or table. - Publication date and access date. - Inputs
and calculation details. - Required patient/context conditions. -
Evidence limitations and `review_status`. - Clear distinction between
source evidence and application interpretation.

Do not fabricate citations or display unreviewed sources as validated
clinical guidance.

## Screen 6 --- Clinician Review Report

**Goal:** Provide a concise, structured review artifact.

Data hydration: `GET /patients/{patient_id}/analyses` and
`GET /reports/{analysis_id}` (derived strictly from stored immutable
`analysis_runs` snapshots).

Required elements: - Synthetic patient/demo identifier. - Analysis date,
`engine_version`, and `rule_mode`. - Medication entries with source and
status. - Findings and supporting rule/evidence references. - Missing or
uncertain information (`excluded_uncertain_items`, `missing_context`). -
Explicit informational-only disclaimer. - Print/export action only if
implemented and tested.

The report must not recommend medication changes or replace clinician
judgment.

## Shared components

-   `AppShell` --- navigation and responsive page frame.
-   `PageHeader` --- title, description, primary action.
-   `SourceBadge` --- prescription source label.
-   `MedicationStatusBadge` --- active / historical / OTC / leftover /
    uncertain.
-   `ConfirmationIndicator` --- confirmed / needs confirmation.
-   `FindingCard` --- finding status and summary.
-   `EvidenceReference` --- source and relevant section.
-   `CalculationPanel` --- inputs, units, time window, and arithmetic.
-   `EmptyState` --- no data guidance.
-   `LoadingState` --- progress feedback.
-   `ErrorState` --- actionable non-clinical error message.
-   `Disclaimer` --- informational-only notice.

## Suggested build priority

1.  App shell and navigation.
2.  Prescription intake and manual typed entry.
3.  Medication review and confirmation UI.
4.  Medication stack with source attribution.
5.  Compound analysis results.
6.  Evidence detail.
7.  Dashboard timeline.
8.  Clinician report.

## Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial frontend screen specification |
| 0.2 | Aligned canonical `source_type`, `finding_status` codes, `rule_mode` / `evidence_tier` labeling, and confirmation audit flow |
| 0.3 | Mapped every screen to `GET` hydration/list/detail endpoints for refresh and navigation resilience, plus `POST /sources/upload` and `ingredient_components` |
