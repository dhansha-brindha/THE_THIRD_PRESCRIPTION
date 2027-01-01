# The Third Prescription --- Backend Module Specifications

> Version 0.1 --- preparation draft. Proposed backend: Python + FastAPI.
> This document is an implementation plan, not a clinically validated
> system.

## Backend responsibilities

-   Accept prescription source metadata and document references.
-   Run AI-assisted extraction into a strict structured schema.
-   Validate and preserve extracted data and uncertainty.
-   Support human confirmation and correction.
-   Normalize medication identity only through an approved reference
    source.
-   Build a consolidated medication stack while preserving provenance.
-   Evaluate the complete eligible stack using deterministic, versioned
    rules.
-   Return explainable findings, evidence references, and limitations.
-   Store immutable analysis snapshots.

## Suggested project structure

``` text
backend/
  app/
    main.py
    api/
      routes/
        sources.py
        extraction.py
        medications.py
        stacks.py
        analysis.py
        evidence.py
        reports.py
    core/
      config.py
      security.py
    schemas/
      source.py
      extraction.py
      medication.py
      stack.py
      analysis.py
    services/
      extraction_service.py
      normalization_service.py
      stack_service.py
      analysis_service.py
      report_service.py
    safety/
      engine.py
      rule_registry.py
      rules/
    repositories/
      source_repository.py
      medication_repository.py
      analysis_repository.py
    tests/
  requirements.txt
  .env.example
  README.md
```

## Module specifications

### 1. Source ingestion

Responsibilities: - Validate source type and metadata. - Create a
`prescription_sources` record. - Store uploaded files in private
storage, not a public bucket. - Enforce file type and size limits. -
Return a source identifier.

Must not: - Treat OCR output as confirmed medication data. - Expose
private file URLs or secrets.

### 2. AI extraction service

Responsibilities: - Send supported document content to the configured
extraction model. - Request the structured contract defined in
`ai_extraction_contract.md`. - Parse and validate the model response
with Pydantic. - Preserve original text and uncertainty reasons. - Mark
missing or ambiguous clinically important fields for confirmation.

Must not: - Decide whether the medication stack is safe. - Invent
missing strengths, doses, frequencies, ingredients, or thresholds. -
Turn extraction confidence into clinical certainty.

### 3. Medication normalization service

Responsibilities: - Map brand and ingredient names using an approved,
traceable medication reference. - Preserve the original name and the
normalized identity separately. - Record the reference and mapping
status. - Return `ambiguous` or `unverified` when a mapping is not
reliable.

Must not: - Guess a generic ingredient from a similar-looking brand
name. - Merge entries solely because their display names look similar.

### 4. Stack service

Responsibilities: - Gather entries across all registered sources. -
Preserve each entry's source, status, and confirmation state. -
Distinguish active, discontinued, historical, leftover, OTC, and
uncertain entries. - Build a reproducible stack snapshot for analysis.

Must not: - Silently discard or overwrite earlier entries. - Assume
every listed medicine is currently being taken.

### 5. Deterministic safety engine

Responsibilities: - Evaluate the complete eligible stack against
reviewed, versioned rules. - Check required patient/context fields
before evaluating a rule. - Use explicit units and time windows for
calculations. - Return structured findings with rule version, inputs,
evidence, and limitations. - Return `insufficient_information` when
prerequisites are missing.

Must not: - Ask an LLM to invent or execute clinical rules. - Claim the
absence of findings proves safety. - Recommend starting, stopping, or
changing medication.

Suggested internal interface:

``` python
def analyze_stack(stack_snapshot, context, rule_registry):
    # Validate inputs and rule prerequisites.
    # Evaluate only reviewed and active rules.
    # Return findings with provenance and limitations.
    ...
```

### 6. Evidence service

Responsibilities: - Retrieve source metadata and exact relevant
sections. - Ensure findings point to the evidence used by their rule
version. - Expose review status and limitations.

Must not: - Generate fabricated citations or unsupported evidence
summaries.

### 7. Report service

Responsibilities: - Assemble the medication stack, findings, evidence
references, and uncertainty. - Include analysis timestamp and engine
version. - Include an informational-only disclaimer. - Generate a report
only from stored analysis data.

Must not: - Prescribe treatment or suggest medication changes.

## Cross-cutting requirements

-   Use Pydantic request and response models.
-   Keep secrets in environment variables.
-   Add authentication and authorization before any real patient data is
    used.
-   Configure Supabase Row Level Security.
-   Log operational events without leaking sensitive health information.
-   Use stable error codes and structured error responses.
-   Add automated tests for validation, authorization, uncertainty, and
    rule behavior.
-   Use synthetic fixtures for the hackathon demonstration.

## Build order for the solo sprint

1.  FastAPI app, health endpoint, configuration.
2.  Pydantic schemas and synthetic in-memory fixtures.
3.  Source and medication CRUD needed for the demo.
4.  Stack consolidation and provenance.
5.  Deterministic test-rule engine with synthetic placeholders.
6.  Evidence-linked analysis response.
7.  Gemini extraction integration and confirmation workflow.
8.  Database persistence and deployment hardening, time permitting.

## Change log

  Version   Change
  --------- --------------------------------------
  0.1       Initial backend module specification
