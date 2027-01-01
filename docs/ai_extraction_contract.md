# The Third Prescription --- AI Extraction Contract

## Purpose

Define the structured output expected from the
prescription-understanding AI. The AI extracts what is visible or
explicitly stated; it does not decide whether a medication combination
is safe.

## Required behavior

-   Do not guess missing medication names, strengths, doses, routes,
    frequencies, or durations.
-   Use `null` when a field is absent or unreadable.
-   Preserve the exact source text for each extracted medication.
-   Mark uncertain fields for human confirmation.
-   Keep each medication tied to its source document.
-   Do not infer that a medicine is currently being taken merely because
    it appears in a prescription.
-   Do not calculate clinical risk or recommend medication changes.

## Example output

``` json
{
  "source_id": "SOURCE-001",
  "source_type": "prescription_image",
  "prescriber_name": null,
  "prescription_date": null,
  "medications": [
    {
      "source_text": "Example medicine 500 mg",
      "brand_name": null,
      "active_ingredient": null,
      "strength": {"value": 500, "unit": "mg"},
      "dose_text": "1 tablet",
      "frequency_text": "twice daily",
      "duration_text": "5 days",
      "route": "oral",
      "status": "uncertain",
      "confidence": 0.0,
      "needs_confirmation": true,
      "uncertainty_reasons": ["Illustrative placeholder; not a real prescription"]
    }
  ],
  "document_warnings": []
}
```

This is illustrative placeholder data, not a real prescription or
validated clinical instruction.

## Field definitions

  ------------------------------------------------------------------------------
  Field                   Type              Requirement       Notes
  ----------------------- ----------------- ----------------- ------------------
  `source_id`             string            Required          Stable ID assigned
                                                              by the application

  `source_type`           string            Required          Image, PDF, typed
                                                              text, or
                                                              patient-reported

  `prescriber_name`       string or null    Optional          Do not invent a
                                                              name

  `prescription_date`     string or null    Optional          ISO date when
                                                              confidently
                                                              readable

  `medications`           array             Required          May be empty if
                                                              none can be
                                                              extracted

  `source_text`           string            Required per item Exact visible or
                                                              supplied wording

  `brand_name`            string or null    Optional          Preserve as
                                                              written

  `active_ingredient`     string or null    Optional          Only populate when
                                                              reliably
                                                              identified

  `strength`              object or null    Optional          Numeric value and
                                                              unit when clear

  `dose_text`             string or null    Optional          Preserve original
                                                              wording

  `frequency_text`        string or null    Optional          Preserve original
                                                              wording

  `duration_text`         string or null    Optional          Preserve original
                                                              wording

  `route`                 string or null    Optional          Only when stated
                                                              or unambiguous

  `status`                string            Required          `active`,
                                                              `discontinued`,
                                                              `historical`,
                                                              `leftover`, `otc`,
                                                              or `uncertain`

  `confidence`            number            Required          Extraction
                                                              confidence, not
                                                              clinical certainty

  `needs_confirmation`    boolean           Required          True when an
                                                              important field is
                                                              unclear

  `uncertainty_reasons`   array             Required          Explain what needs
                                                              confirmation

  `document_warnings`     array             Required          Note illegibility,
                                                              missing pages, or
                                                              ambiguity
  ------------------------------------------------------------------------------

## Validation rules

1.  Validate the response against a strict Pydantic model before storing
    it.
2.  Reject unexpected fields or malformed types.
3.  Require `confidence` to be between 0 and 1.
4.  Require `needs_confirmation = true` when clinically important fields
    are missing or ambiguous.
5.  Never silently convert units or rewrite dose instructions during
    extraction.
6.  Store the original document and extracted record subject to privacy
    and retention controls.
7.  Require user or clinician confirmation before uncertain data is used
    in rule evaluation.

## Separation of responsibilities

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  AI extraction                       Read and structure source
                                      information

  Validation layer                    Check schema and data types

  Human confirmation                  Resolve uncertain or missing
                                      details

  Medication normalization            Map verified names and ingredients
                                      using an approved reference

  Deterministic safety engine         Evaluate versioned, evidence-backed
                                      rules

  Explanation layer                   Present verified findings without
                                      changing their meaning
  -----------------------------------------------------------------------

## Out of scope for the extraction AI

-   Declaring a medication combination safe or unsafe
-   Inventing dose ceilings or interaction rules
-   Diagnosing a patient
-   Advising a patient to start, stop, or change a medicine
-   Treating OCR confidence as proof that the extracted medicine is
    correct

## Change log

  Version   Change
  --------- --------------------------------------
  0.1       Initial extraction contract template
