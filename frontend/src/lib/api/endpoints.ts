import { apiRequest } from "./client";
import type {
  AnalysisDetailResponse,
  AnalysisListResponse,
  AnalyzeRequest,
  ApiV1StatusResponse,
  ConsentEventResponse,
  ConsentGrantRequest,
  ConsentListResponse,
  ConsentRevokeRequest,
  EvidenceDetailResponse,
  ExtractRequest,
  ExtractResponse,
  HealthResponse,
  MedicationConfirmRequest,
  MedicationConfirmResponse,
  PatientContextResponse,
  PatientContextUpdateRequest,
  PatientCreateRequest,
  PatientListResponse,
  PatientMedicationsResponse,
  PatientResponse,
  PatientSummaryResponse,
  ReportResponse,
  SourceCreateRequest,
  SourceCreateResponse,
  SourceDetailResponse,
  SourceListResponse,
  StackCreateRequest,
  StackCreateResponse,
  StackDetailResponse,
  StackListResponse,
} from "./types";

const API_V1 = "/api/v1";

export const apiEndpoints = {
  getHealth: () => apiRequest<HealthResponse>("/health"),

  getV1Status: () => apiRequest<ApiV1StatusResponse>(`${API_V1}/status`),

  listPatients: (token: string | null) =>
    apiRequest<PatientListResponse>(`${API_V1}/patients`, { token }),

  createPatient: (token: string | null, payload: PatientCreateRequest) =>
    apiRequest<PatientResponse>(`${API_V1}/patients`, {
      method: "POST",
      token,
      body: payload,
    }),

  getPatient: (token: string | null, patientId: string) =>
    apiRequest<PatientSummaryResponse>(`${API_V1}/patients/${patientId}`, {
      token,
    }),

  getPatientContext: (token: string | null, patientId: string) =>
    apiRequest<PatientContextResponse>(
      `${API_V1}/patients/${patientId}/context`,
      { token }
    ),

  updatePatientContext: (
    token: string | null,
    patientId: string,
    payload: PatientContextUpdateRequest
  ) =>
    apiRequest<PatientContextResponse>(
      `${API_V1}/patients/${patientId}/context`,
      {
        method: "PUT",
        token,
        body: payload,
      }
    ),

  listPatientConsents: (token: string | null, patientId: string) =>
    apiRequest<ConsentListResponse>(
      `${API_V1}/patients/${patientId}/consents`,
      { token }
    ),

  withdrawPatientConsent: (token: string | null, patientId: string) =>
    apiRequest<PatientResponse>(
      `${API_V1}/patients/${patientId}/consent/withdraw`,
      {
        method: "POST",
        token,
      }
    ),

  grantClinicianConsent: (
    token: string | null,
    patientId: string,
    payload: ConsentGrantRequest
  ) =>
    apiRequest<ConsentEventResponse>(
      `${API_V1}/patients/${patientId}/consents`,
      {
        method: "POST",
        token,
        body: payload,
      }
    ),

  revokeClinicianConsent: (
    token: string | null,
    patientId: string,
    consentChainId: string,
    payload?: ConsentRevokeRequest
  ) =>
    apiRequest<ConsentEventResponse>(
      `${API_V1}/patients/${patientId}/consents/${consentChainId}/revoke`,
      {
        method: "POST",
        token,
        body: payload ?? {},
      }
    ),

  listPatientSources: (token: string | null, patientId: string) =>
    apiRequest<SourceListResponse>(`${API_V1}/patients/${patientId}/sources`, {
      token,
    }),

  getSourceDetail: (token: string | null, sourceId: string) =>
    apiRequest<SourceDetailResponse>(`${API_V1}/sources/${sourceId}`, {
      token,
    }),

  createTextSource: (token: string | null, payload: SourceCreateRequest) =>
    apiRequest<SourceCreateResponse>(`${API_V1}/sources`, {
      method: "POST",
      token,
      body: payload,
    }),

  uploadSourceFile: (
    token: string | null,
    params: {
      patientId: string;
      sourceType: "image" | "pdf";
      sourceLabel: string;
      prescriberLabel?: string;
      prescriptionDate?: string;
      file: File;
    }
  ) => {
    const formData = new FormData();
    formData.append("patient_id", params.patientId);
    formData.append("source_type", params.sourceType);
    formData.append("source_label", params.sourceLabel);
    if (params.prescriberLabel?.trim()) {
      formData.append("prescriber_label", params.prescriberLabel.trim());
    }
    if (params.prescriptionDate?.trim()) {
      formData.append("prescription_date", params.prescriptionDate.trim());
    }
    formData.append("file", params.file);

    return apiRequest<SourceCreateResponse>(`${API_V1}/sources/upload`, {
      method: "POST",
      token,
      formData,
    });
  },

  extractSource: (token: string | null, payload: ExtractRequest) =>
    apiRequest<ExtractResponse>(`${API_V1}/extract`, {
      method: "POST",
      token,
      body: payload,
    }),

  listPatientMedications: (token: string | null, patientId: string) =>
    apiRequest<PatientMedicationsResponse>(
      `${API_V1}/patients/${patientId}/medications`,
      { token }
    ),

  confirmMedication: (
    token: string | null,
    payload: MedicationConfirmRequest
  ) =>
    apiRequest<MedicationConfirmResponse>(`${API_V1}/medications/confirm`, {
      method: "POST",
      token,
      body: payload,
    }),

  listPatientStacks: (token: string | null, patientId: string) =>
    apiRequest<StackListResponse>(`${API_V1}/patients/${patientId}/stacks`, {
      token,
    }),

  getStackDetail: (token: string | null, stackId: string) =>
    apiRequest<StackDetailResponse>(`${API_V1}/stacks/${stackId}`, { token }),

  createStack: (token: string | null, payload: StackCreateRequest) =>
    apiRequest<StackCreateResponse>(`${API_V1}/stacks`, {
      method: "POST",
      token,
      body: payload,
    }),

  listPatientAnalyses: (token: string | null, patientId: string) =>
    apiRequest<AnalysisListResponse>(
      `${API_V1}/patients/${patientId}/analyses`,
      { token }
    ),

  getAnalysisDetail: (token: string | null, analysisId: string) =>
    apiRequest<AnalysisDetailResponse>(`${API_V1}/analyses/${analysisId}`, {
      token,
    }),

  runAnalysis: (token: string | null, payload: AnalyzeRequest) =>
    apiRequest<AnalysisDetailResponse>(`${API_V1}/analyze`, {
      method: "POST",
      token,
      body: payload,
    }),

  getEvidence: (token: string | null, evidenceId: string) =>
    apiRequest<EvidenceDetailResponse>(`${API_V1}/evidence/${evidenceId}`, {
      token,
    }),

  getReport: (token: string | null, analysisId: string) =>
    apiRequest<ReportResponse>(`${API_V1}/reports/${analysisId}`, { token }),
};
