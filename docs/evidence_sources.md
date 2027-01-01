# The Third Prescription --- Evidence Sources Registry

> **Purpose:** Record and govern the references used to support
> deterministic medication-safety rules.
>
> **Safety boundary:** This registry is a preparation template, not a
> validated clinical knowledge base. Do not use it to make patient-care
> decisions. No real clinical threshold, interaction, or conclusion may
> be activated until it has been verified against an authoritative,
> current source and reviewed by a qualified clinician.

## 1. Evidence Tiers & Rule Activation Policy

Every record in `evidence_sources` and every rule in `safety_rules` must
explicitly declare its tier (`evidence_tier` / `rule_origin`):

| Tier (`evidence_tier`) | Allowed `review_status` | Activation Policy |
| --- | --- | --- |
| `reviewed_clinical` | `unreviewed`, `reviewed`, `rejected` | **Strict gate:** Clinical rules may become `active` **only** when linked evidence has `review_status = reviewed` and `safety_rules.reviewed_at` is populated. `unreviewed` or `rejected` evidence **must never** support an active rule. |
| `synthetic_test_only` | `synthetic_fixture` | Permitted **only** in explicitly labeled `synthetic_demo_only` / automated test runs using fictional thresholds and fictional ingredient IDs. Must never be represented as validated clinical guidance. |

## 2. Source evaluation requirements

For every `reviewed_clinical` source, record:

-   Full title and issuing organization
-   URL or publication identifier
-   Publication date and date accessed
-   Relevant section, table, or page
-   Jurisdiction and population to which it applies
-   Evidence type and limitations
-   Which safety rule(s) it supports
-   Reviewer and review date

Prefer current, authoritative sources such as government health
agencies, official product information, recognized clinical guidelines,
and peer-reviewed primary literature. A search result snippet or an
AI-generated summary is not sufficient evidence.

## 3. Clinical Evidence Registry (Template — Unreviewed)

| Source ID | Evidence tier | Full source title | Issuing organization / authors | URL / identifier | Publication date | Date accessed | Relevant section / page | Rule IDs supported | Limitations / notes | Review status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `EVD-001` | `reviewed_clinical` | | | | | | | | | `unreviewed` |
| `EVD-002` | `reviewed_clinical` | | | | | | | | | `unreviewed` |
| `EVD-003` | `reviewed_clinical` | | | | | | | | | `unreviewed` |

## 4. Synthetic Demonstration Evidence Registry (Test-Only Fixtures)

Used strictly for hackathon demonstration and automated testing of
Scenarios 1–5 in `synthetic_demo_scenarios.md`. All thresholds and
identifiers are fictional placeholders.

| Source ID | Evidence tier | Title | Organization | Identifier | Relevant section | Rule codes supported | Limitations | Review status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SYNTH-EVD-001` | `synthetic_test_only` | Synthetic Duplicate Ingredient Test Reference | Synthetic Test Fixture | `FIXTURE-DUP-001` | Section 1 (Placeholder duplicate rule) | `SYNTH-DUP-001` | Fictional demonstration fixture; not clinical guidance | `synthetic_fixture` |
| `SYNTH-EVD-002` | `synthetic_test_only` | Synthetic Cumulative Exposure Test Reference | Synthetic Test Fixture | `FIXTURE-CUM-001` | Section 2 (Placeholder daily ceiling arithmetic) | `SYNTH-CUM-001` | Fictional placeholder threshold; not clinical guidance | `synthetic_fixture` |
| `SYNTH-EVD-003` | `synthetic_test_only` | Synthetic Multi-Agent Context Test Reference | Synthetic Test Fixture | `FIXTURE-MA-001` | Section 3 (Context-prerequisite demonstration) | `SYNTH-MA-001` | Fictional context-dependent fixture; not clinical guidance | `synthetic_fixture` |
| `SYNTH-EVD-004` | `synthetic_test_only` | Synthetic Timing Conflict Test Reference | Synthetic Test Fixture | `FIXTURE-TIME-001` | Section 4 (Schedule conflict demonstration) | `SYNTH-TIME-001` | Fictional schedule fixture; not clinical guidance | `synthetic_fixture` |

## 5. Rule-to-evidence mapping

| Rule ID | Rule origin | Safety topic | Evidence source IDs | Exact supporting section | Required patient/context conditions | Reviewer |
| --- | --- | --- | --- | --- | --- | --- |
| | `reviewed_clinical` | Duplicate active ingredients | | | | |
| | `reviewed_clinical` | Cumulative exposure | | | | |
| | `reviewed_clinical` | Multi-agent medication concerns | | | | |
| | `reviewed_clinical` | Timing conflicts | | | | |

## 6. Review checklist

-   [ ] Source is authoritative and applicable to the intended jurisdiction.
-   [ ] Source is current; updates and withdrawals have been checked.
-   [ ] Exact supporting section has been recorded.
-   [ ] Units, dose form, route, and time window are captured where relevant.
-   [ ] Patient-context requirements and contraindications are recorded.
-   [ ] Conflicting evidence and limitations are documented.
-   [ ] A qualified clinician has reviewed the proposed interpretation.
-   [ ] `evidence_tier` and `review_status` are set accurately (`synthetic_test_only` fixtures are visibly labeled in UI and reports).
-   [ ] The rule is versioned and covered by tests before activation.

## 7. Important implementation notes

1.  Keep source records separate from the application's safety rules.
2.  Never invent a source, quotation, dose ceiling, interaction, or evidence grade.
3.  Never activate a `reviewed_clinical` rule whose evidence is `unreviewed` or `rejected`.
4.  Do not treat absence of a finding as proof that a medication combination is safe.
5.  If the available information is incomplete or ambiguous, return `insufficient_information` or `needs_confirmation`.
6.  Show the source, `evidence_tier`, rule version, relevant calculation, and limitations alongside every finding.
7.  Use synthetic scenarios for demonstrations; do not enter real patient data into unapproved services.

## 8. Change log

| Version / Date | Change | Author / reviewer |
| --- | --- | --- |
| 0.1 | Initial registry template created | |
| 0.2 | Added `evidence_tier` (`reviewed_clinical` vs. `synthetic_test_only`), explicit unreviewed-clinical activation prohibition, and `SYNTH-EVD-*` test-only fixture section | |
