# Documentation Index — The Third Prescription

> For the project overview, problem statement, architecture diagram, planned repository layout, and setup prerequisites, see the root [README.md](../README.md).

## Specification Documents

| Document | Version | Purpose |
| --- | --- | --- |
| [database_schema.md](./database_schema.md) | 0.3 | PostgreSQL / Supabase tables, append-only `clinician_patient_consents` and `medication_confirmations`, non-null `owner_user_id`, zero-`service_role` RLS, `medication_stacks`, `patient_contexts`, `ingredient_components`, nullable `risk_findings.rule_id`, and immutable `analysis_runs` snapshots |
| [ai_extraction_contract.md](./ai_extraction_contract.md) | 0.2 | Strict Pydantic v2 contract for server-side Gemini extraction, canonical `source_type` values, uncertainty invariants, and DB field mappings |
| [api_specification.md](./api_specification.md) | 0.3 | REST API `/api/v1` request/response contracts, consent grant/revoke/withdraw/list routes, `POST /sources/upload`, `GET` refresh/list endpoints, extraction idempotency, `rule_mode` protection, and error envelopes |
| [medication_safety_rules.md](./medication_safety_rules.md) | 0.2 | Deterministic rule categories, canonical finding statuses, explicit uncertainty handling, AI boundaries, and `reviewed_clinical` vs. `synthetic_test_only` governance |
| [evidence_sources.md](./evidence_sources.md) | 0.2 | Evidence registry distinguishing `reviewed_clinical` sources from `synthetic_test_only` (`SYNTH-EVD-*`) demonstration fixtures and blocking unreviewed clinical rule activation |
| [backend_module_specifications.md](./backend_module_specifications.md) | 0.3 | FastAPI module architecture, `consent_service.py`, zero-`service_role` RLS, cross-patient stack validation, deterministic rule/evidence IDs, and solo-sprint build order |
| [frontend_screen_specifications.md](./frontend_screen_specifications.md) | 0.3 | Six UI screen requirements aligned with the Stitch prototypes, shared components, allowed status language, and full `GET` refresh/navigation hydration |
| [synthetic_demo_scenarios.md](./synthetic_demo_scenarios.md) | 0.2 | Five fictional test and demonstration scenarios, including the Third Prescription re-evaluation flow and missing-context guards |
| [testing_specifications.md](./testing_specifications.md) | 0.3 | Unit, contract, integration, UI refresh, append-only consent, patient-isolation/RLS, and CI verification requirements |
| [demo_storyboard.md](./demo_storyboard.md) | — | Timed 3-minute hackathon demo script and recording safety checklist |
