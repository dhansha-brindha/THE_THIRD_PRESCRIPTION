export type SourceType = "image" | "pdf" | "typed_text" | "patient_reported";

export type ExtractionStatus =
  | "pending"
  | "extracted"
  | "needs_confirmation"
  | "unreadable"
  | "failed";

export type MedicationStatus =
  | "active"
  | "discontinued"
  | "historical"
  | "leftover"
  | "otc"
  | "uncertain";

export type NormalizationStatus = "verified" | "unverified" | "ambiguous";

export type PatientConsentStatus =
  | "synthetic_demo"
  | "pending"
  | "granted"
  | "withdrawn";

export type ConsentAction = "grant" | "revoke";

export type ClinicianConsentStatus =
  | "pending"
  | "granted"
  | "revoked"
  | "expired";

export type GranteeRole = "clinician" | "caregiver";

export type ConsentScope = "read_only" | "confirm_and_review";

export type ConfirmedByRole =
  | "patient"
  | "caregiver"
  | "clinician"
  | "demo_reviewer";

export type RuleOrigin = "reviewed_clinical" | "synthetic_test_only";

export type RuleMode = "reviewed_clinical_only" | "synthetic_demo_only";

export type AnalysisStatus =
  | "completed"
  | "insufficient_information"
  | "needs_confirmation"
  | "failed";

export type FindingStatus =
  | "potential_concern"
  | "no_configured_rule_triggered"
  | "insufficient_information"
  | "needs_confirmation";

export interface HealthResponse {
  status: string;
  app_name: string;
  app_version: string;
  engine_version: string;
  environment: string;
  informational_only: boolean;
  disclaimer: string;
  timestamp: string;
}

export interface ApiV1StatusResponse {
  api_version: string;
  status: string;
  mounted_routers: string[];
  informational_only: boolean;
}

export interface ApiErrorDetail {
  field: string | null;
  issue: string;
  error_type: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: ApiErrorDetail[];
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

export interface PatientCreateRequest {
  display_label: string;
  consent_status: PatientConsentStatus;
}

export interface PatientResponse {
  patient_id: string;
  display_label: string;
  consent_status: PatientConsentStatus;
  consent_recorded_at: string;
  consent_withdrawn_at: string | null;
  created_at: string;
}

export interface PatientSummaryResponse extends PatientResponse {
  source_count: number;
  medication_count: number;
  status_counts: Record<string, number>;
  needs_confirmation_count: number;
  latest_stack_id: string | null;
  latest_analysis_id: string | null;
}

export interface PatientListResponse {
  patients: PatientSummaryResponse[];
}

export interface PatientContextUpdateRequest {
  age_years?: number | null;
  renal_status?: string | null;
  hepatic_status?: string | null;
  pregnancy_status?: string | null;
  context_attributes?: Record<string, unknown>;
}

export interface PatientContextResponse {
  patient_id: string;
  age_years: number | null;
  renal_status: string | null;
  hepatic_status: string | null;
  pregnancy_status: string | null;
  context_attributes: Record<string, unknown>;
  updated_at: string | null;
}

export interface SourceCreateRequest {
  patient_id: string;
  source_type: "typed_text" | "patient_reported";
  source_label: string;
  prescriber_label?: string | null;
  prescription_date?: string | null;
  original_text: string;
}

export interface SourceCreateResponse {
  source_id: string;
  patient_id: string;
  source_type: SourceType;
  source_label: string;
  extraction_status: ExtractionStatus;
  status: string;
  file_mime_type: string | null;
  file_size_bytes: number | null;
}

export interface SourceSummaryResponse {
  source_id: string;
  patient_id: string;
  source_type: SourceType;
  source_label: string;
  prescriber_label: string | null;
  prescription_date: string | null;
  extraction_status: ExtractionStatus;
  extraction_version: number;
  document_warnings: string[];
  item_count: number;
  created_at: string;
}

export interface SourceListResponse {
  patient_id: string;
  sources: SourceSummaryResponse[];
}

export interface ExtractedStrength {
  value: number | null;
  unit: string | null;
}

export interface ExtractedMedicationResponseItem {
  prescription_item_id: string;
  source_text: string;
  brand_name: string | null;
  active_ingredient: string | null;
  strength: ExtractedStrength | null;
  strength_text: string | null;
  dose_text: string | null;
  frequency_text: string | null;
  duration_text: string | null;
  route: string | null;
  status: MedicationStatus;
  confidence: number | null;
  needs_confirmation: boolean;
  uncertainty_reasons: string[];
  normalization_status: NormalizationStatus;
}

export interface SourceDetailResponse {
  source_id: string;
  patient_id: string;
  source_type: SourceType;
  source_label: string;
  prescriber_label: string | null;
  prescription_date: string | null;
  original_text: string | null;
  file_mime_type: string | null;
  file_size_bytes: number | null;
  extraction_status: ExtractionStatus;
  extraction_version: number;
  document_warnings: string[];
  medications: ExtractedMedicationResponseItem[];
  created_at: string;
}

export interface ExtractRequest {
  source_id: string;
  force_reextract?: boolean;
}

export interface ExtractResponse {
  source_id: string;
  source_type: SourceType;
  extraction_status: ExtractionStatus;
  extraction_version: number;
  prescriber_label: string | null;
  prescription_date: string | null;
  medications: ExtractedMedicationResponseItem[];
  document_warnings: string[];
  synthetic_demo_extraction: boolean;
}

export interface IngredientComponent {
  active_ingredient: string;
  strength_value: number;
  strength_unit: string;
}

export interface MedicationItemWithProvenance {
  prescription_item_id: string;
  source_id: string;
  source_type: SourceType;
  source_label: string;
  prescriber_label: string | null;
  prescription_date: string | null;
  source_text: string;
  brand_name: string | null;
  active_ingredient: string | null;
  active_ingredients: string[];
  ingredient_components: IngredientComponent[];
  medication_id: string | null;
  normalization_status: NormalizationStatus;
  normalization_source_id: string | null;
  strength_value: number | null;
  strength_unit: string | null;
  strength_text: string | null;
  dose_text: string | null;
  frequency_text: string | null;
  duration_text: string | null;
  route_text: string | null;
  timing_text: string | null;
  status: MedicationStatus;
  extraction_confidence: number | null;
  needs_confirmation: boolean;
  uncertainty_reasons: string[];
  confirmed_by_role: string | null;
  confirmed_at: string | null;
}

export interface PatientMedicationsResponse {
  patient_id: string;
  medications: MedicationItemWithProvenance[];
}

export interface ConfirmedFieldsInput {
  brand_name?: string | null;
  active_ingredient?: string | null;
  strength_value?: number | null;
  strength_unit?: string | null;
  ingredient_components?: IngredientComponent[] | null;
  strength_text?: string | null;
  dose_text?: string | null;
  frequency_text?: string | null;
  duration_text?: string | null;
  route_text?: string | null;
  timing_text?: string | null;
  status: MedicationStatus;
}

export interface MedicationConfirmRequest {
  prescription_item_id: string;
  confirmed_fields: ConfirmedFieldsInput;
  confirmed_by_role: ConfirmedByRole;
  confirmation_notes?: string | null;
}

export interface MedicationConfirmResponse {
  confirmation_event_id: string;
  prescription_item_id: string;
  status: string;
  needs_confirmation: boolean;
  normalization_status: NormalizationStatus;
  medication_id: string | null;
  confirmed_at: string;
}

export interface StackEntrySnapshot {
  prescription_item_id: string;
  source_id: string;
  source_type: SourceType;
  source_label: string;
  prescriber_label: string | null;
  prescription_date: string | null;
  source_text: string;
  brand_name: string | null;
  medication_id: string | null;
  active_ingredient: string | null;
  active_ingredients: string[];
  ingredient_components: IngredientComponent[];
  normalization_status: NormalizationStatus;
  normalization_source_id: string | null;
  strength_value: number | null;
  strength_unit: string | null;
  strength_text: string | null;
  dose_text: string | null;
  frequency_text: string | null;
  duration_text: string | null;
  route_text: string | null;
  timing_text: string | null;
  status: MedicationStatus;
  needs_confirmation: boolean;
  uncertainty_reasons: string[];
  confirmed_at: string | null;
  included_in_evaluation: boolean;
  exclusion_reason: string | null;
}

export interface StackCreateRequest {
  patient_id: string;
  stack_label?: string | null;
  previous_stack_id?: string | null;
  trigger_source_id?: string | null;
  prescription_item_ids: string[];
}

export interface StackCreateResponse {
  stack_id: string;
  patient_id: string;
  previous_stack_id: string | null;
  trigger_source_id: string | null;
  stack_label: string | null;
  included_items: number;
  excluded_uncertain_items: number;
  created_at: string;
}

export interface StackListResponse {
  patient_id: string;
  stacks: StackCreateResponse[];
}

export interface StackDetailResponse {
  stack_id: string;
  patient_id: string;
  previous_stack_id: string | null;
  trigger_source_id: string | null;
  stack_label: string | null;
  included_items: number;
  excluded_uncertain_items: number;
  entries: StackEntrySnapshot[];
  created_at: string;
  updated_at: string;
}

export interface EvidenceReferenceSummary {
  evidence_id: string;
  source_code: string;
  evidence_tier: RuleOrigin;
  title: string;
  organization: string;
  supporting_section: string;
  review_status: string;
  limitations: string;
}

export interface CalculationDetails {
  inputs: Record<string, unknown>[];
  units: string | null;
  time_window: string | null;
  calculated_total: number | null;
  configured_threshold: number | null;
  threshold_label: string | null;
  notes: string | null;
}

export interface RiskFindingRecord {
  id: string;
  analysis_id: string;
  rule_id: string | null;
  rule_code: string | null;
  rule_version: string | null;
  rule_origin: RuleOrigin | null;
  finding_code: string;
  category: string;
  severity_label: string | null;
  status: FindingStatus;
  contributing_item_ids: string[];
  calculation_details: CalculationDetails;
  context_requirements: string[];
  rule_limitations: string | null;
  evidence_references: EvidenceReferenceSummary[];
  missing_context: string[];
  explanation: string;
  limitations: string;
  created_at: string;
}

export interface AnalyzeRequest {
  stack_id: string;
  rule_mode: RuleMode;
  previous_analysis_id?: string | null;
  trigger_source_id?: string | null;
  patient_context?: PatientContextUpdateRequest | null;
}

export interface AnalysisSummaryResponse {
  analysis_id: string;
  patient_id: string;
  stack_id: string;
  previous_analysis_id: string | null;
  trigger_source_id: string | null;
  engine_version: string;
  rule_mode: RuleMode;
  status: AnalysisStatus;
  finding_count: number;
  potential_concern_count: number;
  missing_context: string[];
  created_at: string;
}

export interface AnalysisListResponse {
  patient_id: string;
  analyses: AnalysisSummaryResponse[];
}

export interface AnalysisDetailResponse {
  analysis_id: string;
  patient_id: string;
  stack_id: string;
  previous_analysis_id: string | null;
  trigger_source_id: string | null;
  stack_snapshot: StackEntrySnapshot[];
  patient_context_snapshot: Record<string, unknown>;
  engine_version: string;
  rule_mode: RuleMode;
  status: AnalysisStatus;
  findings: RiskFindingRecord[];
  missing_context: string[];
  disclaimer: string;
  created_at: string;
}

export interface LinkedRuleMetadata {
  rule_id: string;
  rule_code: string;
  version: string;
  title: string;
  category: string;
  rule_origin: RuleOrigin;
  context_requirements: string[];
  limitations: string;
  supporting_section: string;
}

export interface EvidenceDetailResponse {
  evidence_id: string;
  source_code: string;
  evidence_tier: RuleOrigin;
  title: string;
  organization: string;
  url_or_identifier: string;
  publication_date: string | null;
  accessed_at: string | null;
  relevant_section: string;
  limitations: string;
  review_status: string;
  is_synthetic_demo_only: boolean;
  linked_rules: LinkedRuleMetadata[];
}

export interface ConsentGrantRequest {
  grantee_user_id: string;
  grantee_role: GranteeRole;
  consent_scope: ConsentScope;
  expires_at?: string | null;
  reason?: string | null;
}

export interface ConsentRevokeRequest {
  reason?: string | null;
}

export interface ConsentEventResponse {
  consent_id: string;
  consent_chain_id: string;
  supersedes_consent_id: string | null;
  patient_id: string;
  grantee_user_id: string;
  granted_by_user_id: string;
  grantee_role: GranteeRole;
  consent_scope: ConsentScope;
  event_action: ConsentAction;
  status: ClinicianConsentStatus;
  expires_at: string | null;
  revoked_at: string | null;
  reason: string | null;
  created_at: string;
}

export interface EffectiveConsentGrant {
  consent_chain_id: string;
  grantee_user_id: string;
  grantee_role: GranteeRole;
  consent_scope: ConsentScope;
  effective_status: ClinicianConsentStatus;
  expires_at: string | null;
  granted_at: string;
}

export interface ConsentListResponse {
  patient_id: string;
  patient_consent_status: PatientConsentStatus;
  effective_grants: EffectiveConsentGrant[];
  history: ConsentEventResponse[];
}

export interface ReportResponse {
  analysis_id: string;
  patient_id: string;
  patient_display_label: string;
  patient_consent_status: PatientConsentStatus;
  stack_id: string;
  previous_analysis_id: string | null;
  trigger_source_id: string | null;
  engine_version: string;
  rule_mode: RuleMode;
  analysis_status: AnalysisStatus;
  contains_synthetic_demo_data: boolean;
  generated_from_created_at: string;
  patient_context_snapshot: Record<string, unknown>;
  evaluated_entries: StackEntrySnapshot[];
  excluded_uncertain_items: StackEntrySnapshot[];
  findings: RiskFindingRecord[];
  missing_context: string[];
  disclaimer: string;
}
