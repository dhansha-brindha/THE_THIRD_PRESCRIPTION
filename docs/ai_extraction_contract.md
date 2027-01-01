# The Third Prescription --- AI Extraction Contract

> Version 0.2 --- Aligned with `database_schema.md` and `api_specification.md`.

## Purpose

Define the structured output expected from the
prescription-understanding AI (Gemini API, server-side only). The AI
extracts what is visible or explicitly stated; it does not decide
whether a medication combination is safe.

## Required behavior

-   Do not guess missing medication names, strengths, doses, routes,
    frequencies, or durations.
-   Use `null` when a field is absent or unreadable.
-   Preserve the exact source text (`source_text`) for each extracted
    medication.
-   Mark missing or ambiguous fields via `needs_confirmation = true` and
    explicit `uncertainty_reasons`.
-   Keep each medication tied to its `source_id`.
-   Follow data minimization: extract only `prescriber_label` (clinic or
    source label as written) without inventing or enriching personal
    identifiers.
-   Do not infer that a medicine is currently being taken merely because
    it appears in a prescription.
-   Do not calculate clinical risk, invent clinical thresholds, or
    recommend medication changes.

## Canonical `source_type` and `extraction_status` Values

-   `source_type`: `image`, `pdf`, `typed_text`, `patient_reported`
    (must match `prescription_sources.source_type` in
    `database_schema.md`).
-   `extraction_status` (assigned by the backend validation layer after
    schema checking): `extracted`, `needs_confirmation`, `unreadable`,
    `failed`.

## Example AI Extraction Payload (Model Output)

The model outputs strictly the extraction fields below; the validation
layer validates this payload with Pydantic v2, persists
`prescription_items`, and attaches `prescription_item_id` and
`extraction_status` in the `POST /extract` API response.

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "source_type": "image",
  "prescriber_label": null,
  "prescription_date": null,
  "medications": [
    {
      "source_text": "Example medicine 500 mg 1 tablet twice daily for 5 days",
      "brand_name": null,
      "active_ingredient": null,
      "strength": {"value": 500, "unit": "mg"},
      "strength_text": "500 mg",
      "dose_text": "1 tablet",
      "frequency_text": "twice daily",
      "duration_text": "5 days",
      "route": "oral",
      "status": "uncertain",
      "confidence": 0.0,
      "needs_confirmation": true,
      "uncertainty_reasons": [
        "Illustrative synthetic placeholder; medicine identity unconfirmed"
      ]
    }
  ],
  "document_warnings": []
}
```

This is illustrative placeholder data, not a real prescription or
validated clinical instruction.

## Field definitions

| Field | Type | Requirement | DB Mapping / Notes |
| --- | --- | --- | --- |
| `source_id` | string (UUID) | Required | `prescription_sources.id` |
| `source_type` | string enum | Required | `image`, `pdf`, `typed_text`, or `patient_reported` |
| `prescriber_label` | string or null | Optional | Maps to `prescription_sources.prescriber_label`; do not invent |
| `prescription_date` | string (ISO date) or null | Optional | Maps to `prescription_sources.prescription_date` when readable |
| `medications` | array | Required | May be empty if none can be extracted |
| `source_text` | string | Required per item | `prescription_items.source_text` (exact visible wording) |
| `brand_name` | string or null | Optional | `prescription_items.brand_name` (preserve as written) |
| `active_ingredient` | string or null | Optional | `prescription_items.active_ingredient_extracted` (only when stated/clear) |
| `strength` | object or null | Optional | `{"value": number|null, "unit": string|null}` -> `strength_value`, `strength_unit` |
| `strength_text` | string or null | Optional | `prescription_items.strength_text` (preserve original wording) |
| `dose_text` | string or null | Optional | `prescription_items.dose_text` |
| `frequency_text` | string or null | Optional | `prescription_items.frequency_text` |
| `duration_text` | string or null | Optional | `prescription_items.duration_text` |
| `route` | string or null | Optional | `prescription_items.route_text` (only when stated or unambiguous) |
| `status` | string enum | Required | `active`, `discontinued`, `historical`, `leftover`, `otc`, or `uncertain` |
| `confidence` | number | Required | `0.0` to `1.0`; extraction confidence only, not clinical certainty |
| `needs_confirmation` | boolean | Required | Forced `true` when any key field is missing, low-confidence, or ambiguous |
| `uncertainty_reasons` | array of strings | Required | `prescription_items.uncertainty_reasons` |
| `document_warnings` | array of strings | Required | `prescription_sources.document_warnings` (illegibility, missing pages, etc.) |

## Validation rules

1.  Validate the model response against a strict Pydantic v2 model
    (`extra="forbid"`) before storing or returning it.
2.  Reject unexpected fields, invalid enums, or malformed types; map
    malformed model outputs safely to `extraction_status = "failed"` or
    `"unreadable"` rather than partial unvalidated clinical claims.
3.  Require `confidence` to be between `0.0` and `1.0`.
4.  Enforce `needs_confirmation = true` whenever `brand_name` and
    `active_ingredient` are both absent, `strength` is missing/null,
    `dose_text` or `frequency_text` is missing, `status == "uncertain"`,
    or `confidence` is below the configured threshold.
5.  Never silently convert units or rewrite dose instructions during
    extraction.
6.  Store the original document and extracted record subject to privacy,
    consent, and retention controls.
7.  Require human/clinician confirmation (`POST /medications/confirm`)
    before uncertain entries are eligible for definitive rule thresholds.

## Separation of responsibilities

| Component | Responsibility |
| --- | --- |
| AI extraction (Gemini) | Read and structure source information |
| Validation layer (Pydantic v2) | Check schema, enums, ranges, and uncertainty invariants |
| Human confirmation | Resolve uncertain or missing details (recorded in `medication_confirmations`) |
| Medication normalization | Map verified names and ingredients using an approved reference |
| Deterministic safety engine | Evaluate versioned, evidence-backed rules against eligible stack & context |
| Explanation & report layer | Present verified findings and limitations without changing their meaning |

## Out of scope for the extraction AI

-   Declaring a medication combination safe or unsafe
-   Inventing dose ceilings or interaction rules
-   Diagnosing a patient
-   Advising a patient to start, stop, or change a medicine
-   Treating OCR/extraction confidence as proof that the extracted
    medicine is correct

## Change log

| Version | Change |
| --- | --- |
| 0.1 | Initial extraction contract template |
| 0.2 | Standardized `source_type` (`image|pdf|typed_text|patient_reported`), aligned `prescriber_label`, `strength_text`, `route`, `uncertainty_reasons`, and DB/API field mappings |
