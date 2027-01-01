# The Third Prescription --- Frontend Screen Specifications

> Version 0.1 --- implementation preparation draft. The exported Stitch
> screens are the visual reference. Keep the UI informational,
> accessible, and explicit about uncertainty.

## Product-wide UI requirements

-   Use the existing Stitch design direction as the starting point.
-   Frontend: Next.js + React.
-   Use consistent typography, spacing, buttons, cards, tables, and
    status indicators.
-   Support desktop-first judging demo while keeping layouts responsive.
-   Use accessible labels, keyboard navigation, visible focus states,
    and sufficient contrast.
-   Never use color alone to communicate a risk state.
-   Show source attribution and confirmation status wherever medication
    entries appear.
-   Never present "no configured rule triggered" as proof that a
    medication stack is safe.
-   Do not offer medication start, stop, or dose-change instructions.

## Screen 1 --- Dashboard

**Goal:** Give a quick overview of the consolidated medication stack and
recent analysis.

Required elements: - Page title and synthetic patient/demo label. -
Count of medication entries and source documents. - Summary of active,
historical, OTC, leftover, and uncertain entries. - Recent analysis
status. - Clear action to add a prescription source. - Third
Prescription timeline / stack progression component.

Signature interaction: 1. Show the stack after Source A. 2. Add Source B
and show the updated stack. 3. Add Source C and trigger a full-stack
re-analysis. 4. Compare the before and after findings. 5. Make clear
that the change is a newly detected potential concern, not a treatment
instruction.

States: - Empty stack - Loading - Analysis complete - Insufficient
information - Analysis error

## Screen 2 --- Prescription Intake

**Goal:** Add prescription information from fragmented sources.

Required elements: - Upload area for image or PDF. - Typed-text entry
option. - Source type selector. - Optional source label and prescription
date. - Extraction progress state. - Extracted medication review list. -
Visible uncertainty and missing-field indicators. - Confirm/correct
action before entries are eligible for applicable rule evaluation.

States: - No file selected - Uploading - Extraction in progress -
Extraction complete - Unreadable or unsupported document - Needs
confirmation - Upload or extraction failure

## Screen 3 --- Medication Stack

**Goal:** Show all medication entries together with provenance and
status.

Required elements: - Consolidated list of medication entries. -
Brand/source wording and normalized ingredient, when verified. -
Strength, dose, frequency, duration, and route as available. - Source
document / provider label. - Entry status: active, discontinued,
historical, leftover, OTC, or uncertain. - Confirmation status. -
Filters by source and status. - Clear indication when normalization is
unverified or ambiguous.

Do not silently merge entries. Preserve each source entry even when
multiple entries map to one ingredient.

## Screen 4 --- Compound Risk Analysis

**Goal:** Present findings from deterministic, versioned rules applied
to the complete eligible stack.

Required elements: - Analysis timestamp and engine version. - Overall
analysis status. - Finding categories: - Duplicate active ingredient -
Cumulative exposure - Multi-agent medication concern - Timing conflict -
Insufficient information - For each finding: contributing entries,
source attribution, rule ID/version, inputs, units, time window,
calculation (where applicable), evidence reference, limitations, and
missing context. - Link to the evidence detail.

Allowed status language: - `Potential concern detected` -
`No configured rule triggered` - `Insufficient information` -
`Needs confirmation`

Never label the whole stack "safe" based only on an absence of findings.

## Screen 5 --- Evidence Explorer

**Goal:** Make each finding explainable and auditable.

Required elements: - Rule title, stable ID, and version. - Evidence
source title and issuing organization. - Exact relevant section, page,
or table. - Publication date and access date. - Inputs and calculation
details. - Required patient/context conditions. - Evidence limitations
and review status. - Clear distinction between source evidence and
application interpretation.

Do not fabricate citations or display unreviewed sources as validated
clinical guidance.

## Screen 6 --- Clinician Review Report

**Goal:** Provide a concise, structured review artifact.

Required elements: - Synthetic patient/demo identifier. - Analysis date
and engine version. - Medication entries with source and status. -
Findings and supporting rule/evidence references. - Missing or uncertain
information. - Explicit informational-only disclaimer. - Print/export
action only if implemented and tested.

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

  Version   Change
  --------- ---------------------------------------
  0.1       Initial frontend screen specification
