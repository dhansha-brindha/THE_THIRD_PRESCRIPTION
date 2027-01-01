# The Third Prescription — Medication Safety Rule Specification

> Version 0.2 — Aligned deterministic safety rule specification. Informational prototype only; not clinically validated.

## 1. Purpose

Detect potential medication risks caused by combining prescriptions, over-the-counter (OTC) products, and other reported medicines from multiple healthcare providers or sources using deterministic, versioned, evidence-linked rules.

## 2. Detection Categories

- `duplicate_ingredient` — Duplicate active ingredients across separate sources
- `cumulative_exposure` — Cumulative daily medication exposure over an explicit time window
- `multi_agent` — Multi-agent medication concerns across the complete eligible stack
- `timing_conflict` — Medication timing conflicts based on verified schedule data
- `missing_information` — Missing, ambiguous, or unconfirmed medication or patient-context information

## 3. Safety Requirements

- **No false reassurance:** Never declare a medication combination safe without sufficient evidence; `no_configured_rule_triggered` means only that no configured rule matched the verified inputs.
- **No prescribing or treatment advice:** Never recommend stopping, starting, or changing a medication or dose.
- **Explicit uncertainty:** Flag unclear, incomplete, or unconfirmed information (`needs_confirmation` or `insufficient_information`) for human confirmation or clinician review.
- **Full provenance:** Preserve the original prescription source and wording for every medication entry.
- **Evidence traceability:** Show the exact rule version, calculation inputs, supporting evidence reference, and limitations behind every finding.
- **Unverified rule prohibition:** Never activate an unreviewed clinical rule (`rule_origin = 'reviewed_clinical'` with `unreviewed` evidence or missing clinician review). Synthetic demonstration rules (`rule_origin = 'synthetic_test_only'`) may run only in explicitly labeled synthetic demo/test modes and must never be presented as validated clinical guidance.

## 4. Rule Definition Requirements

Every safety rule registered in `safety_rules` and evaluated by the deterministic engine must specify:

- `rule_id` and stable `rule_code`
- `version` (immutable once used in an analysis)
- `category` (`duplicate_ingredient`, `cumulative_exposure`, `multi_agent`, `timing_conflict`)
- `rule_origin` (`reviewed_clinical` or `synthetic_test_only`)
- `status` (`draft`, `reviewed`, `active`, `retired`)
- Medications or canonical active ingredient identifiers involved
- `context_requirements` (required `patient_contexts` and item fields, e.g., strength, dose, frequency, route, timing, renal/hepatic status)
- Deterministic `evaluation_logic` (`logic_reference` in application code/config—never arbitrary LLM-generated code)
- Explicit `units` and `time_window`
- Linked `evidence_ids` with exact `supporting_section`
- Known `limitations`

## 5. Canonical Finding Output Statuses

All backend schemas, database records, rules, and UI surfaces must use these canonical finding status codes and aligned labels:

| Canonical Code | Display Label | Meaning & Required Behavior |
| --- | --- | --- |
| `potential_concern` | **Potential concern detected** | A configured, active rule matched verified inputs; display contributing entries, calculation, evidence reference, and limitations for clinician review. |
| `no_configured_rule_triggered` | **No configured rule triggered** | All prerequisites were met and no configured rule fired; must explicitly state coverage limits and never label the stack "safe". |
| `insufficient_information` | **Insufficient information** | Required medication fields, patient context, or verified evidence are missing; list `missing_context` and withhold any definitive safety or threshold conclusion. |
| `needs_confirmation` | **Needs confirmation** | Extracted fields, normalization mappings, medication status (`uncertain`), or timing instructions require human/clinician confirmation before definitive rule calculation. |

## 6. Explicit Uncertainty Handling

1. **Unconfirmed items:** Entries with `needs_confirmation = true`, `status = 'uncertain'`, or `normalization_status` in (`unverified`, `ambiguous`) are excluded from definitive threshold calculations and surfaced under `needs_confirmation`.
2. **Inactive / historical items:** Entries marked `discontinued` or `historical` are preserved in the stack with provenance and must not be silently counted as active daily exposure.
3. **Missing dose, strength, frequency, or timing:** Rules requiring those fields must return `insufficient_information` with the exact missing fields listed rather than assuming standard doses or schedules.
4. **Missing patient context:** Context-dependent rules must verify `patient_contexts` prerequisites first and return `insufficient_information` when required context is absent.

## 7. AI Safety Boundary

- Gemini AI extracts and structures prescription source content into the strict extraction schema only.
- A deterministic Python safety engine evaluates versioned rules against confirmed, normalized inputs.
- AI must never invent clinical thresholds, interactions, dose conversions, or safety conclusions.

## 8. Auditability

Every finding stored in `risk_findings` within an immutable `analysis_runs` snapshot must preserve:

- Contributing `prescription_items` IDs and original source prescriptions
- Stack snapshot and `patient_contexts` snapshot
- Calculation inputs, units, time window, and result (`calculation_details`)
- Exact `rule_id`, `rule_code`, `version`, and `rule_origin`
- Linked `evidence_sources` metadata and `supporting_section`
- Missing context, uncertainty reasons, and limitations

## 9. Clinical Disclaimer

This application is informational only. It does not diagnose, prescribe, recommend medication changes, or replace qualified professional clinical judgment.

## 10. Change Log

| Version | Change |
| --- | --- |
| 0.1 | Initial safety rule specification (RTF draft) |
| 0.2 | Converted to plain Markdown; standardized canonical finding statuses (`potential_concern`, `no_configured_rule_triggered`, `insufficient_information`, `needs_confirmation`); added explicit uncertainty handling and `reviewed_clinical` vs. `synthetic_test_only` activation guardrails |
