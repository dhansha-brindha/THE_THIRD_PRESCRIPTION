# The Third Prescription --- Database Schema Specification

> Preparation document only. This is a proposed schema for review before
> the hackathon. Do not store real patient data in the demo. Use
> synthetic data.

## 1. Design principles

-   Preserve every prescription source and its original content
    reference.
-   Do not silently overwrite earlier medication entries.
-   Keep extracted values, confirmed values, and normalized medication
    identity distinguishable.
-   Track medication status: `active`, `discontinued`, `historical`,
    `leftover`, `otc`, or `uncertain`.
-   Store rule versions and evidence references with every analysis
    finding.
-   Record timestamps and provenance for important changes.
-   Apply access controls and data minimization before handling any real
    patient information.

## 2. Proposed tables

### `patients`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  `id`                    UUID, primary key       Internal patient
                                                  identifier

  `display_label`         TEXT                    Demo-safe label; avoid
                                                  unnecessary personal
                                                  identifiers

  `created_at`            TIMESTAMPTZ             Creation time
  -----------------------------------------------------------------------

### `prescription_sources`

  -----------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- -----------------------
  `id`                    UUID, primary key       Source identifier

  `patient_id`            UUID, foreign key       References
                                                  `patients.id`

  `source_type`           TEXT                    `image`, `pdf`,
                                                  `typed_text`,
                                                  `patient_reported`

  `source_label`          TEXT                    Human-readable source
                                                  description

  `prescriber_label`      TEXT, nullable          As provided; may be
                                                  unknown

  `prescription_date`     DATE, nullable          Date shown on source

  `storage_reference`     TEXT, nullable          Private storage key,
                                                  not a public URL

  `original_text`         TEXT, nullable          Original
                                                  typed/transcribed text
                                                  when applicable

  `created_at`            TIMESTAMPTZ             Ingestion time
  -----------------------------------------------------------------------

### `medications`

  ---------------------------------------------------------------------------
  Column                      Type                    Notes
  --------------------------- ----------------------- -----------------------
  `id`                        UUID, primary key       Canonical medication
                                                      record

  `display_name`              TEXT                    Display name

  `active_ingredient`         TEXT, nullable          Verified ingredient
                                                      identity

  `strength_value`            NUMERIC, nullable       Strength number

  `strength_unit`             TEXT, nullable          Strength unit

  `dosage_form`               TEXT, nullable          Tablet, capsule,
                                                      liquid, etc.

  `route`                     TEXT, nullable          Route when verified

  `normalization_source_id`   TEXT, nullable          Reference used for
                                                      mapping

  `normalization_status`      TEXT                    `verified`,
                                                      `unverified`,
                                                      `ambiguous`
  ---------------------------------------------------------------------------

### `prescription_items`

  ---------------------------------------------------------------------------------------------------------
  Column                    Type                    Notes
  ------------------------- ----------------------- -------------------------------------------------------
  `id`                      UUID, primary key       Prescription item identifier

  `source_id`               UUID, foreign key       References `prescription_sources.id`

  `medication_id`           UUID, foreign key,      References `medications.id` after normalization
                            nullable                

  `source_text`             TEXT                    Exact extracted wording

  `brand_name`              TEXT, nullable          As written

  `strength_text`           TEXT, nullable          Preserve original wording

  `dose_text`               TEXT, nullable          Preserve original wording

  `frequency_text`          TEXT, nullable          Preserve original wording

  `duration_text`           TEXT, nullable          Preserve original wording

  `status`                  TEXT                    Active/discontinued/historical/leftover/OTC/uncertain

  `extraction_confidence`   NUMERIC, nullable       AI extraction confidence only

  `needs_confirmation`      BOOLEAN                 Whether human confirmation is required

  `confirmed_at`            TIMESTAMPTZ, nullable   Confirmation time

  `created_at`              TIMESTAMPTZ             Record creation time
  ---------------------------------------------------------------------------------------------------------

### `safety_rules`

  ------------------------------------------------------------------------
  Column                   Type                    Notes
  ------------------------ ----------------------- -----------------------
  `id`                     UUID, primary key       Rule record identifier

  `rule_code`              TEXT                    Stable unique code

  `version`                TEXT                    Explicit rule version

  `title`                  TEXT                    Rule title

  `category`               TEXT                    Duplicate, cumulative
                                                   exposure, multi-agent,
                                                   timing

  `logic_reference`        TEXT                    Code/config identifier;
                                                   do not store executable
                                                   user-supplied code

  `context_requirements`   JSONB                   Required context fields

  `limitations`            TEXT                    Known limitations

  `status`                 TEXT                    `draft`, `reviewed`,
                                                   `active`, `retired`

  `reviewed_at`            TIMESTAMPTZ, nullable   Review timestamp
  ------------------------------------------------------------------------

### `evidence_sources`

  Column                Type                    Notes
  --------------------- ----------------------- --------------------------------------
  `id`                  UUID, primary key       Evidence record identifier
  `source_code`         TEXT                    Stable source code
  `title`               TEXT                    Full title
  `organization`        TEXT                    Issuer/authors
  `url_or_identifier`   TEXT                    URL, DOI, or publication identifier
  `publication_date`    DATE, nullable          Publication date
  `accessed_at`         TIMESTAMPTZ, nullable   Date checked
  `relevant_section`    TEXT                    Exact section/page/table
  `limitations`         TEXT                    Applicability and caveats
  `review_status`       TEXT                    `unreviewed`, `reviewed`, `rejected`

### `rule_evidence`

  Column                 Type                         Notes
  ---------------------- ---------------------------- -----------------------------------
  `rule_id`              UUID, foreign key            References `safety_rules.id`
  `evidence_id`          UUID, foreign key            References `evidence_sources.id`
  `supporting_section`   TEXT                         Exact supporting passage location
  Primary key            (`rule_id`, `evidence_id`)   Many-to-many mapping

### `analysis_runs`

  Column             Type                Notes
  ------------------ ------------------- ---------------------------------------------------
  `id`               UUID, primary key   Analysis identifier
  `patient_id`       UUID, foreign key   References `patients.id`
  `stack_snapshot`   JSONB               Immutable snapshot of evaluated entries
  `engine_version`   TEXT                Safety engine version
  `status`           TEXT                `completed`, `insufficient_information`, `failed`
  `created_at`       TIMESTAMPTZ         Analysis time

### `risk_findings`

  ---------------------------------------------------------------------------------
  Column                  Type                    Notes
  ----------------------- ----------------------- ---------------------------------
  `id`                    UUID, primary key       Finding identifier

  `analysis_id`           UUID, foreign key       References `analysis_runs.id`

  `rule_id`               UUID, foreign key       Exact rule version used

  `finding_code`          TEXT                    Stable finding code

  `severity_label`        TEXT, nullable          Only if defined by reviewed rule

  `status`                TEXT                    `potential_concern`,
                                                  `no_configured_rule_triggered`,
                                                  `insufficient_information`,
                                                  `needs_confirmation`

  `calculation_details`   JSONB                   Inputs, units, time window,
                                                  calculation

  `explanation`           TEXT                    Constrained explanation of the
                                                  finding

  `limitations`           TEXT                    Context and evidence limitations

  `created_at`            TIMESTAMPTZ             Finding time
  ---------------------------------------------------------------------------------

## 3. Relationships

-   One patient can have many prescription sources.
-   One prescription source can have many prescription items.
-   A prescription item may link to one normalized medication record.
-   One analysis run belongs to one patient and stores an immutable
    stack snapshot.
-   One analysis run can have many risk findings.
-   One safety rule version can link to many evidence sources, and vice
    versa.

## 4. Important implementation notes

1.  Use UUID primary keys and foreign-key constraints.
2.  Add indexes to foreign keys and frequently filtered columns such as
    patient, status, and rule code.
3.  Use database constraints or application validation for allowed
    status values.
4.  Store timestamps in UTC.
5.  Never expose private storage references or patient records publicly.
6.  Configure Supabase Row Level Security before any real user data is
    introduced.
7.  Keep rule versions immutable once used in an analysis; create a new
    version for changes.
8.  Store an analysis snapshot so later edits do not rewrite what was
    evaluated.
9.  Do not store AI confidence as clinical certainty.
10. For the hackathon demo, seed only synthetic examples.

## 5. Open decisions for implementation

-   Authentication approach and user-to-patient access model.
-   Whether source files will use Supabase Storage or another private
    storage service.
-   Retention and deletion policy.
-   Exact normalized medication reference source.
-   Whether audit events require a separate append-only table.

## 6. Change log

  Version   Change
  --------- -------------------------
  0.1       Initial proposed schema
