"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiEndpoints } from "./endpoints";
import type {
  AnalyzeRequest,
  ConsentGrantRequest,
  ConsentRevokeRequest,
  ExtractRequest,
  MedicationConfirmRequest,
  PatientContextUpdateRequest,
  PatientCreateRequest,
  SourceCreateRequest,
  StackCreateRequest,
} from "./types";

export const queryKeys = {
  health: ["health"] as const,
  v1Status: ["v1Status"] as const,
  patients: (token: string | null) => ["patients", token] as const,
  patient: (patientId: string | null) => ["patient", patientId] as const,
  patientContext: (patientId: string | null) =>
    ["patientContext", patientId] as const,
  patientConsents: (patientId: string | null) =>
    ["patientConsents", patientId] as const,
  sources: (patientId: string | null) => ["sources", patientId] as const,
  sourceDetail: (sourceId: string | null) => ["sourceDetail", sourceId] as const,
  medications: (patientId: string | null) =>
    ["medications", patientId] as const,
  stacks: (patientId: string | null) => ["stacks", patientId] as const,
  stackDetail: (stackId: string | null) => ["stackDetail", stackId] as const,
  analyses: (patientId: string | null) => ["analyses", patientId] as const,
  analysisDetail: (analysisId: string | null) =>
    ["analysisDetail", analysisId] as const,
  evidence: (evidenceId: string | null) => ["evidence", evidenceId] as const,
  report: (analysisId: string | null) => ["report", analysisId] as const,
};

export function useHealthQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: () => apiEndpoints.getHealth(),
    enabled,
    retry: 1,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });
}

export function useV1StatusQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.v1Status,
    queryFn: () => apiEndpoints.getV1Status(),
    enabled,
    retry: 1,
    staleTime: 30_000,
  });
}

export function usePatientConsentsQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.patientConsents(patientId),
    queryFn: () => apiEndpoints.listPatientConsents(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function usePatientsQuery(token: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.patients(token),
    queryFn: () => apiEndpoints.listPatients(token),
    enabled: enabled && Boolean(token),
  });
}

export function usePatientSummaryQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.patient(patientId),
    queryFn: () => apiEndpoints.getPatient(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function usePatientContextQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.patientContext(patientId),
    queryFn: () => apiEndpoints.getPatientContext(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function usePatientSourcesQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.sources(patientId),
    queryFn: () => apiEndpoints.listPatientSources(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function useSourceDetailQuery(
  token: string | null,
  sourceId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.sourceDetail(sourceId),
    queryFn: () => apiEndpoints.getSourceDetail(token, sourceId!),
    enabled: enabled && Boolean(token && sourceId),
  });
}

export function usePatientMedicationsQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.medications(patientId),
    queryFn: () => apiEndpoints.listPatientMedications(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function usePatientStacksQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.stacks(patientId),
    queryFn: () => apiEndpoints.listPatientStacks(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function useStackDetailQuery(
  token: string | null,
  stackId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.stackDetail(stackId),
    queryFn: () => apiEndpoints.getStackDetail(token, stackId!),
    enabled: enabled && Boolean(token && stackId),
  });
}

export function usePatientAnalysesQuery(
  token: string | null,
  patientId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.analyses(patientId),
    queryFn: () => apiEndpoints.listPatientAnalyses(token, patientId!),
    enabled: enabled && Boolean(token && patientId),
  });
}

export function useAnalysisDetailQuery(
  token: string | null,
  analysisId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.analysisDetail(analysisId),
    queryFn: () => apiEndpoints.getAnalysisDetail(token, analysisId!),
    enabled: enabled && Boolean(token && analysisId),
  });
}

export function useEvidenceQuery(
  token: string | null,
  evidenceId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.evidence(evidenceId),
    queryFn: () => apiEndpoints.getEvidence(token, evidenceId!),
    enabled: enabled && Boolean(token && evidenceId),
  });
}

export function useReportQuery(
  token: string | null,
  analysisId: string | null,
  enabled = true
) {
  return useQuery({
    queryKey: queryKeys.report(analysisId),
    queryFn: () => apiEndpoints.getReport(token, analysisId!),
    enabled: enabled && Boolean(token && analysisId),
  });
}

export function useCreatePatientMutation(token: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PatientCreateRequest) =>
      apiEndpoints.createPatient(token, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.patients(token) });
    },
  });
}

export function useUpdatePatientContextMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: PatientContextUpdateRequest) =>
      apiEndpoints.updatePatientContext(token, patientId!, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: queryKeys.patientContext(patientId),
      });
    },
  });
}

export function useWithdrawPatientConsentMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiEndpoints.withdrawPatientConsent(token, patientId!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.patients(token) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
      void qc.invalidateQueries({
        queryKey: queryKeys.patientConsents(patientId),
      });
      void qc.invalidateQueries({ queryKey: queryKeys.sources(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.medications(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.stacks(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.analyses(patientId) });
    },
  });
}

export function useGrantClinicianConsentMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ConsentGrantRequest) =>
      apiEndpoints.grantClinicianConsent(token, patientId!, payload),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: queryKeys.patientConsents(patientId),
      });
    },
  });
}

export function useRevokeClinicianConsentMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      consentChainId: string;
      payload?: ConsentRevokeRequest;
    }) =>
      apiEndpoints.revokeClinicianConsent(
        token,
        patientId!,
        params.consentChainId,
        params.payload
      ),
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: queryKeys.patientConsents(patientId),
      });
    },
  });
}

export function useCreateTextSourceMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: SourceCreateRequest) =>
      apiEndpoints.createTextSource(token, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.sources(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
    },
  });
}

export function useUploadSourceMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      patientId: string;
      sourceType: "image" | "pdf";
      sourceLabel: string;
      prescriberLabel?: string;
      prescriptionDate?: string;
      file: File;
    }) => apiEndpoints.uploadSourceFile(token, params),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.sources(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
    },
  });
}

export function useExtractSourceMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: ExtractRequest) =>
      apiEndpoints.extractSource(token, payload),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: queryKeys.sources(patientId) });
      void qc.invalidateQueries({
        queryKey: queryKeys.sourceDetail(data.source_id),
      });
      void qc.invalidateQueries({ queryKey: queryKeys.medications(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
    },
  });
}

export function useConfirmMedicationMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MedicationConfirmRequest) =>
      apiEndpoints.confirmMedication(token, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.medications(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.sources(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
      void qc.invalidateQueries({ queryKey: ["sourceDetail"] });
    },
  });
}

export function useCreateStackMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: StackCreateRequest) =>
      apiEndpoints.createStack(token, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.stacks(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
    },
  });
}

export function useRunAnalysisMutation(
  token: string | null,
  patientId: string | null
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AnalyzeRequest) =>
      apiEndpoints.runAnalysis(token, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.analyses(patientId) });
      void qc.invalidateQueries({ queryKey: queryKeys.patient(patientId) });
    },
  });
}
