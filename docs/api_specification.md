# The Third Prescription --- API Specification

> Version 0.1 --- preparation draft. These are proposed contracts for
> implementation, not deployed endpoints. Use synthetic data in the
> hackathon demo.

## API conventions

-   Base path: `/api/v1`
-   Request and response bodies: JSON unless noted otherwise.
-   Use UUIDs for resource identifiers.
-   Return clear validation errors; never silently discard ambiguous
    medication information.
-   Do not expose secrets, private storage paths, or unnecessary patient
    information.
-   Analysis results are informational and require clinician review.

## 1. Register a prescription source

`POST /sources`

Purpose: Create a source record for an uploaded or manually entered
prescription artifact.

Example request:

``` json
{
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "source_type": "typed_text",
  "source_label": "Example clinic prescription",
  "prescription_date": null,
  "original_text": "Illustrative placeholder text only"
}
```

Example response:

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "status": "created"
}
```

## 2. Extract medication information

`POST /extract`

Purpose: Submit a source for AI-assisted extraction. Extraction must not
produce clinical safety conclusions.

Example request:

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101"
}
```

Example response:

``` json
{
  "source_id": "00000000-0000-0000-0000-000000000101",
  "extraction_status": "needs_confirmation",
  "medications": [],
  "document_warnings": [
    "Illustrative response: no real document was processed"
  ]
}
```

## 3. Confirm or correct extracted medication information

`POST /medications/confirm`

Purpose: Save a user- or clinician-confirmed correction. Preserve the
original extracted value and record the confirmation event.

Example request:

``` json
{
  "prescription_item_id": "00000000-0000-0000-0000-000000000201",
  "confirmed_fields": {
    "brand_name": null,
    "active_ingredient": null,
    "strength_text": null,
    "dose_text": null,
    "frequency_text": null,
    "duration_text": null,
    "status": "uncertain"
  },
  "confirmed_by_role": "demo_reviewer"
}
```

Example response:

``` json
{
  "prescription_item_id": "00000000-0000-0000-0000-000000000201",
  "status": "saved",
  "needs_confirmation": true
}
```

## 4. Create or update a medication stack

`POST /stacks`

Purpose: Create a stack from confirmed and explicitly classified
medication entries. Do not treat uncertain entries as confirmed active
medicines.

Example request:

``` json
{
  "patient_id": "00000000-0000-0000-0000-000000000001",
  "prescription_item_ids": [
    "00000000-0000-0000-0000-000000000201"
  ]
}
```

Example response:

``` json
{
  "stack_id": "00000000-0000-0000-0000-000000000301",
  "included_items": 1,
  "excluded_uncertain_items": 0
}
```

## 5. Retrieve a medication stack

`GET /stacks/{stack_id}`

Purpose: Return the consolidated medication entries with their source
attribution, status, and confirmation state.

Response should include: - Stack identifier - Medication entries -
Original source identifiers and labels - Medication status -
Confirmation state - Last updated timestamp

## 6. Analyze the complete stack

`POST /analyze`

Purpose: Evaluate the complete eligible stack using deterministic,
versioned, evidence-backed rules.

Example request:

``` json
{
  "stack_id": "00000000-0000-0000-0000-000000000301"
}
```

Example response:

``` json
{
  "analysis_id": "00000000-0000-0000-0000-000000000401",
  "status": "insufficient_information",
  "findings": [],
  "message": "Illustrative response: required verified medication details are unavailable."
}
```

The engine must not return a reassuring safe conclusion when required
data or evidence is missing.

## 7. Retrieve analysis findings

`GET /analyses/{analysis_id}`

Purpose: Return the immutable analysis snapshot and findings.

Each finding should include: - Finding code and status - Rule identifier
and exact version - Contributing medication entry identifiers -
Calculation inputs, units, and time window when applicable - Evidence
source identifiers and relevant sections - Limitations and missing
context - Timestamp and engine version

## 8. Retrieve evidence

`GET /evidence/{evidence_id}`

Purpose: Return the registered evidence source metadata and exact
supporting section. Do not fabricate excerpts or citations.

## 9. Generate a clinician review report

`GET /reports/{analysis_id}`

Purpose: Generate a review-oriented summary of the medication stack and
its findings. The report must not prescribe changes or replace clinician
judgment.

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

Suggested HTTP status codes: - `200` successful retrieval or analysis -
`201` resource created - `400` malformed request - `401`
unauthenticated - `403` unauthorized - `404` resource not found - `422`
schema or field validation failure - `500` unexpected server error

## Implementation checklist

-   [ ] Define Pydantic request and response models.
-   [ ] Validate UUIDs, enums, required fields, and numeric ranges.
-   [ ] Add authentication and authorization before handling real
    patient data.
-   [ ] Enforce Supabase Row Level Security.
-   [ ] Keep extraction separate from safety evaluation.
-   [ ] Keep analysis snapshots immutable.
-   [ ] Return `insufficient_information` when inputs or evidence are
    inadequate.
-   [ ] Add automated tests for success, validation errors, and
    authorization failures.
-   [ ] Use synthetic fixtures for the hackathon demonstration.

## Change log

  Version   Change
  --------- -------------------------------
  0.1       Initial proposed API contract
