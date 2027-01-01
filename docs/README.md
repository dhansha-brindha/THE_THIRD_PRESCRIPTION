# GitHub README — The Third Prescription

## Project Overview

**The Third Prescription** is a prototype that explores how fragmented medication information from multiple care providers can be consolidated into one reviewable medication stack.

A medicine list can look reasonable when each prescription is viewed separately. When prescriptions, over-the-counter medicines, and other reported use are considered together, duplicate ingredients or cumulative exposure may become harder to notice. This project aims to make the combined picture easier to review.

> **Safety notice:** This is an informational prototype, not a medical device or clinical decision system. It does not diagnose, prescribe, recommend medication changes, or replace a qualified healthcare professional. Demo scenarios use synthetic data.

## Problem

Medication information may be spread across:
- Prescriptions from different clinics or providers
- Pharmacy labels and printed documents
- Typed notes or patient-reported information
- Over-the-counter or leftover medicines

Fragmentation can make it difficult to understand the complete medication stack and the source or certainty of each entry.

## Proposed Solution

The prototype is designed to:
1. Accept prescription information from supported document or text inputs.
2. Use AI-assisted extraction to identify medication details.
3. Normalize medication names and preserve uncertain matches for confirmation.
4. Consolidate entries into a source-aware medication stack.
5. Run deterministic, versioned checks against an explicitly defined demonstration rule set.
6. Present findings with their source, calculation, evidence reference, and limitations.

The system must return `insufficient_information` or `needs_confirmation` when required information is missing or ambiguous. It must not silently treat unknown information as safe.

## Signature Demonstration

The **Third Prescription Alert** demonstrates a full-stack re-evaluation: after another prescription is added, the complete medication stack is analyzed again and any newly surfaced rule-based finding is shown with its supporting calculation and evidence reference.

All demonstration inputs and rules must be synthetic and clearly labeled. Do not present unvalidated demonstration rules as clinical guidance.

## Architecture

```text
Prescription document / typed text
              |
              v
       AI-assisted extraction
              |
              v
    Validation and confirmation
              |
              v
 Medication normalization
              |
              v
   Source-aware medication stack
              |
              v
 Deterministic safety-rule engine
              |
              v
 Findings + evidence + limitations
              |
              v
       Review dashboard
```

AI is used for extracting and interpreting source content. The safety evaluation is performed by deterministic application logic using explicit, versioned rules. The AI model must not invent clinical thresholds, interactions, or safety conclusions.

## Technology Stack

- **Frontend:** Next.js, React
- **Backend:** Python, FastAPI
- **Database:** Supabase / PostgreSQL
- **Deployment:** Vercel (frontend), Render (backend)
- **AI-assisted extraction:** Gemini API, subject to configured access and validation

## Main Product Areas

- Dashboard
- Prescription Intake
- Medication Stack
- Compound Risk Analysis
- Evidence Explorer
- Clinician Review Report

## Repository Structure (planned)

```text
THE_THIRD_PRESCRIPTION/
├── frontend/
├── backend/
├── docs/
│   ├── medication_safety_rules.md
│   ├── evidence_sources.md
│   ├── ai_extraction_contract.md
│   ├── database_schema.md
│   ├── api_specification.md
│   ├── synthetic_demo_scenarios.md
│   ├── frontend_screen_specifications.md
│   ├── backend_module_specifications.md
│   ├── testing_specifications.md
│   └── demo_storyboard.md
└── README.md
```

The actual repository layout may change during implementation. Update this section to match the final structure.

## Local Development

Setup instructions will be completed once the implementation and dependency files are in place.

### Prerequisites

- Node.js and npm
- Python 3
- A Supabase project
- Required API credentials, if AI extraction is enabled

### Environment variables

Create local environment files from the templates added during implementation. Never commit real credentials.

Expected variable names may include:

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
BACKEND_URL=
```

Only expose browser-safe values to the frontend. Keep service-role and AI provider keys on the server. Do not place actual values in this README, screenshots, commits, or logs.

## Safety and Privacy Boundaries

- The prototype is for demonstration and educational purposes only.
- Use synthetic patient and prescription data in development and demos.
- Do not upload real patient information to unverified services or workflows.
- Preserve source provenance and uncertainty for extracted medication entries.
- Distinguish active, discontinued, historical, leftover, over-the-counter, and uncertain entries.
- Do not infer missing dose, strength, frequency, duration, or route.
- Do not generate medication-change instructions.
- Every finding should identify the rule version and evidence used.
- If the available information is inadequate, state that clearly instead of producing a reassuring result.
- Clinical content and rules require qualified review before any real-world use.

## AI Use and Transparency

AI-assisted tools may be used for document extraction, development, debugging, and documentation. Their outputs must be reviewed. AI-generated extraction is not treated as verified medication truth until confirmed. The deterministic rule engine—not a free-form model response—produces prototype findings.

Add the hackathon-required AI disclosure and tool attribution here before submission.

## Testing

Testing should cover:
- Extraction schema validation and uncertain fields
- Medication normalization and ambiguous matches
- Source provenance and medication status
- Deterministic rule evaluation and versioning
- Missing-information handling
- Evidence references and auditability
- End-to-end ingestion-to-analysis workflow
- UI loading, error, empty, and uncertainty states
- Authentication, authorization, and secret handling

Use synthetic fixtures and test-only rule values. Do not interpret passing software tests as clinical validation.

## Project Status

Hackathon prototype in development. Features, supported medicines, and rule coverage are limited to what is explicitly implemented and documented.

## Contribution

This is a solo hackathon project. Contributions and generated code will be reviewed and understood by the project author before inclusion.

## License

Add a license before public release. Until then, no license is granted by this README.
