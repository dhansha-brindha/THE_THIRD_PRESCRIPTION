# Testing Specifications

## 1. Purpose

Define the minimum test plan for **The Third Prescription** before implementation. Tests should verify reliable data handling, deterministic analysis, traceable findings, and safe behavior when information is missing or ambiguous.

This document is an implementation specification. It does not establish clinical thresholds, validate medical rules, or authorize clinical use.

## 2. Safety and Test Principles

- Use synthetic patient and prescription data only.
- Keep clinical rule definitions separate from test fixtures.
- Use mock or explicitly test-only rule values; never present them as real clinical thresholds.
- Never treat missing, ambiguous, or unconfirmed information as proof of safety.
- Every generated finding must be traceable to its input records, rule identifier, rule version, and evidence reference.
- Preserve the original source and extracted values; confirmation should create a traceable update rather than erase provenance.
- Tests must verify that the system does not recommend starting, stopping, or changing medication.
- A passing software test does not establish clinical validity.

## 3. Unit Tests

### 3.1 Prescription extraction contract

Test that:
- Valid extraction output matches the agreed schema.
- Required fields are checked.
- Unknown or unreadable fields remain explicitly unknown.
- Confidence and uncertainty fields are preserved.
- Invalid JSON or malformed output is rejected safely.
- The system does not silently invent a dose, frequency, duration, route, or prescriber.
- Original extracted text and source identifiers remain linked to the result.

### 3.2 Medication normalization

Test that:
- Known brand names map to the expected generic ingredient in the test catalogue.
- Equivalent ingredient names normalize consistently.
- Strength, dose, and units are parsed without losing the original value.
- Different strengths are not treated as identical.
- Combination products retain all listed active ingredients.
- Ambiguous names or strengths produce `needs_confirmation`.
- Unknown medicines remain unresolved rather than being guessed.
- Normalization preserves the original brand and source text.

### 3.3 Source provenance and medication status

Test that:
- Each medication entry retains its source identifier.
- Entries can be classified as active, discontinued, historical, leftover, OTC, or uncertain.
- A discontinued or historical item is not silently treated as active.
- Uncertain status is visible to the analysis layer.
- Adding a new source does not overwrite earlier source records.
- Corrections and confirmations are auditable.

### 3.4 Stack consolidation

Test that:
- Entries from multiple sources can be represented in one stack.
- Duplicate ingredient candidates are surfaced for review.
- Distinct medicines are not merged merely because their names look similar.
- Dose and schedule details remain attached to the correct source entry.
- The stack can be reconstructed from its source records.
- A new prescription triggers a new analysis snapshot rather than mutating an old result.

### 3.5 Deterministic safety engine

Use mock rules and test-only values. Test that:
- The same input snapshot and rule version produce the same result.
- Cumulative calculations include only entries eligible under the test rule.
- Unit conversions are explicit and tested.
- Duplicate-ingredient logic detects the configured test cases.
- Multi-agent rules evaluate the complete eligible stack, not only pairs.
- Timing rules use the schedule data supplied to the rule.
- Findings include the rule identifier and version.
- Findings include the calculation inputs and result where applicable.
- The engine does not generate a clinical conclusion when required inputs are missing.
- The engine does not invent a rule or threshold.
- A rule with missing evidence metadata cannot produce a fully supported finding.

### 3.6 Insufficient information and uncertainty

Test that:
- Missing strength, dose, frequency, duration, or timing is represented explicitly.
- Ambiguous extraction results require confirmation.
- Conflicting source values are not silently resolved.
- Missing data can produce `insufficient_information`.
- The interface never labels an incomplete analysis as definitively safe.
- The user can identify which fields need confirmation.

### 3.7 Evidence and auditability

Test that:
- Each rule-based finding references an existing evidence record.
- Evidence references retain source title, organization, URL or identifier, and review metadata where available.
- The exact rule version used by an analysis remains retrievable.
- Analysis snapshots are immutable after creation.
- Re-analysis creates a new run with a new timestamp and version references.
- A report can be traced back to the analysis run that generated it.

## 4. Integration Tests

Test the end-to-end workflow using synthetic fixtures:

1. Upload or enter a synthetic prescription source.
2. Create an extraction result using a mocked extraction response.
3. Confirm or correct extracted medication details.
4. Normalize medication names and ingredients.
5. Add confirmed entries to a medication stack.
6. Run the deterministic analysis engine.
7. Retrieve findings and their evidence references.
8. Generate a clinician-review report.

Verify that:
- Source provenance is preserved throughout the workflow.
- Unconfirmed data remains visibly uncertain.
- Analysis results are linked to the correct stack snapshot.
- Failures at one stage do not create misleading successful results.
- Retrying a request does not create unintended duplicate records.
- Adding a third synthetic prescription causes a fresh full-stack evaluation.

## 5. User Interface Tests

Cover these states on the dashboard, intake, stack, analysis, evidence, and report screens:

- Empty state
- Loading state
- Successful state
- Partial extraction state
- Needs-confirmation state
- Insufficient-information state
- Error state
- No-findings state

Specific checks:
- The user can distinguish confirmed and unconfirmed medication entries.
- Source labels are visible beside relevant entries.
- Findings show their explanation and evidence reference.
- The interface does not use reassuring language when analysis is incomplete.
- The Stack Timeline clearly shows when the third source is added and that the entire stack is re-evaluated.
- The report contains a clear informational-use disclaimer.
- Important status indicators are not conveyed by color alone.

## 6. Security and Privacy Tests

- Verify authorization checks for every patient, source, stack, analysis, and report endpoint.
- Verify Supabase Row Level Security policies prevent cross-user access.
- Verify uploaded files are restricted by allowed type and configured size limit.
- Verify private prescription files are not publicly accessible.
- Verify secrets and API keys are read from environment variables.
- Verify `.env` files containing secrets are excluded from Git.
- Verify logs do not expose prescription text, personal identifiers, or other sensitive health information.
- Verify errors do not return internal stack traces or secrets to the client.
- Verify users cannot access another user's report by guessing an identifier.

## 7. Synthetic Test Fixtures

Create a small, clearly labelled synthetic fixture set containing:
- One prescription source with a clear single-ingredient medicine.
- Two sources with a repeated active ingredient under different test brand names.
- A combination product with multiple ingredients.
- A source with an unreadable or ambiguous strength.
- A source with missing frequency or timing.
- A discontinued or historical medication.
- A scenario where adding a third source changes the output under a mock compound rule.

All fixture names, people, prescriptions, and rule values must be fictional. Clearly mark all mock thresholds and outcomes as test-only.

## 8. Continuous Integration Checks

Recommended checks for each pull request or commit:
- Frontend lint
- Frontend type checking
- Frontend unit/component tests
- Backend formatting and lint checks
- Backend unit tests with `pytest`
- Backend integration tests using isolated test configuration
- API schema or contract validation
- Build verification

Do not connect CI to production patient data or production secrets.

## 9. Acceptance Criteria

The testing baseline is acceptable when:
- Core extraction and normalization contracts have automated tests.
- Ambiguous and missing information is handled safely.
- Deterministic engine behavior is reproducible for a fixed input and rule version.
- Findings preserve rule and evidence traceability.
- End-to-end synthetic workflow tests pass.
- The third-prescription scenario demonstrates full-stack re-analysis.
- Authorization and privacy checks pass.
- The application clearly communicates that outputs are informational and require qualified clinician review.

## 10. Release Gate

Do not describe the prototype as clinically validated or ready for clinical decision-making. Before any real-world clinical use, the medication catalogue, rule logic, evidence, thresholds, workflows, privacy controls, and intended use would require appropriate qualified clinical, regulatory, security, and legal review.
