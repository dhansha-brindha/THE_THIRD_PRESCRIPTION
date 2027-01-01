# The Third Prescription --- Synthetic Demo Scenarios

> All scenarios below are fictional test fixtures. They are not medical
> advice, real prescriptions, or validated clinical examples. Do not
> infer that any listed combination is safe or unsafe. Before
> implementing a clinical rule, verify it against current authoritative
> evidence and obtain qualified clinical review.

## Scenario 1 --- Third-source duplicate ingredient

**Purpose:** Demonstrate that the system consolidates entries from
different sources and can identify a possible duplicate ingredient only
after verified normalization.

-   Source A: fictional clinic prescription with one medication entry.
-   Source B: fictional clinic prescription with a differently named
    medication entry.
-   Source C: fictional OTC package text with another differently named
    entry.
-   Test setup: the test fixture's approved synthetic medication
    dictionary maps two entries to the same placeholder ingredient
    identifier, linked to `SYNTH-DUP-001` (`synthetic_test_only`) and
    `SYNTH-EVD-001`.
-   Expected system behavior:
    -   Preserve all three source records.
    -   Show the source of each entry.
    -   Display the normalization mapping and its reference.
    -   Trigger only the configured duplicate-ingredient test rule if
        its prerequisites are met.
    -   Do not recommend a medication change.

## Scenario 2 --- Cumulative exposure calculation

**Purpose:** Test arithmetic and data validation without embedding a
real medication threshold.

-   Create two fictional entries that share a synthetic ingredient
    identifier.
-   Give each entry a structured amount, unit, frequency, and time
    window.
-   Configure a test-only threshold using an obviously fictional
    placeholder value.
-   Expected system behavior:
    -   Normalize units only through an explicit, tested conversion.
    -   Calculate the combined exposure over the configured time window.
    -   Show the inputs, calculation, configured test threshold, and
        rule version.
    -   Return `insufficient_information` if any required dose or timing
        field is missing.
    -   Clearly label the fixture as synthetic and not clinically
        applicable.

## Scenario 3 --- Missing strength or frequency

**Purpose:** Verify the uncertainty guard.

-   Add a prescription item with a readable medicine name but missing
    strength or frequency.
-   Expected system behavior:
    -   Preserve the source text.
    -   Mark the missing field.
    -   Set `needs_confirmation` to true.
    -   Prevent rules requiring that field from producing a definitive
        calculation.
    -   Return `insufficient_information` where appropriate.

## Scenario 4 --- Multi-agent rule with missing context

**Purpose:** Verify that a context-dependent rule does not overstate a
conclusion.

-   Add two fictional, verified ingredient identifiers that a reviewed
    test rule references.
-   Omit a required field in `patient_contexts` (for example `renal_status`
    or `age_years`) via `PUT /patients/{patient_id}/context` or
    `POST /analyze`.
-   Expected system behavior:
    -   Identify the applicable rule as context-dependent.
    -   List the missing context in `missing_context`.
    -   Return `insufficient_information` or `needs_confirmation`.
    -   Do not label the combination safe or unsafe without satisfying
        the rule's conditions.

## Scenario 5 --- Conflicting timing instructions

**Purpose:** Test timing parsing and conflict handling.

-   Add two fictional medication entries with intentionally ambiguous
    timing text.
-   Expected system behavior:
    -   Preserve the original wording.
    -   Avoid guessing exact administration times.
    -   Mark the timing fields for confirmation.
    -   Do not claim a timing conflict unless a reviewed rule can
        establish one from verified inputs.

## Demo sequence

1.  Open a synthetic patient profile.
2.  Add Source A and Source B.
3.  Show the consolidated medication stack and source attribution.
4.  Add Source C.
5.  Re-run analysis on the entire stack.
6.  Show the newly surfaced finding only if the configured, reviewed
    test rule supports it.
7.  Open the evidence panel to show the rule version, inputs,
    calculation, source, and limitations.
8.  Demonstrate an uncertain entry and the `needs_confirmation` state.
9.  End with the clinician-review-only disclaimer.

## Acceptance checklist

-   [ ] All data is clearly fictional.
-   [ ] Every medication entry retains source attribution.
-   [ ] The whole stack is analyzed, not only the newest entry or pairs.
-   [ ] Duplicate detection requires verified ingredient normalization.
-   [ ] Cumulative calculations show units and time windows.
-   [ ] Missing required inputs produce an uncertainty state.
-   [ ] Findings identify their rule version and evidence.
-   [ ] No medication start/stop/change recommendation is displayed.
-   [ ] No absence of findings is described as proof of safety.

## Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial synthetic demo scenario set |
| 0.2 | Linked Scenario 1 & 4 to `SYNTH-*` test-only rule/evidence IDs and `patient_contexts` |
