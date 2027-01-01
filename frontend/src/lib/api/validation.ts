import { z } from "zod";

export const patientCreateSchema = z.object({
  display_label: z
    .string()
    .trim()
    .min(2, "Provide a descriptive synthetic profile label (at least 2 characters).")
    .max(120, "Profile label must be 120 characters or fewer."),
  consent_status: z.enum(["synthetic_demo", "granted", "pending"]),
});

export const textSourceSchema = z.object({
  source_type: z.enum(["typed_text", "patient_reported"]),
  source_label: z
    .string()
    .trim()
    .min(2, "Provide a source label so provenance remains traceable.")
    .max(150, "Source label must be 150 characters or fewer."),
  prescriber_label: z
    .string()
    .trim()
    .max(150, "Prescriber label must be 150 characters or fewer.")
    .optional()
    .or(z.literal("")),
  prescription_date: z.string().optional().or(z.literal("")),
  original_text: z
    .string()
    .trim()
    .min(3, "Enter the medication wording from the prescription or label.")
    .max(10000, "Text exceeds the 10,000-character intake limit."),
});

export const fileUploadMetadataSchema = z.object({
  source_type: z.enum(["image", "pdf"]),
  source_label: z
    .string()
    .trim()
    .min(2, "Provide a clear label for this uploaded document.")
    .max(150, "Source label must be 150 characters or fewer."),
  prescriber_label: z
    .string()
    .trim()
    .max(150)
    .optional()
    .or(z.literal("")),
  prescription_date: z.string().optional().or(z.literal("")),
});

export const MAX_CLIENT_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "application/pdf",
]);

export function validateUploadFile(
  file: File | null,
  sourceType: "image" | "pdf"
): string | null {
  if (!file) {
    return "Select a PNG, JPEG, or PDF file before uploading.";
  }
  const mime = file.type.toLowerCase();
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(mime)) {
    return `Unsupported file type "${file.type || "unknown"}". Allowed: PNG, JPEG, PDF.`;
  }
  if (sourceType === "image" && mime === "application/pdf") {
    return "Selected file is a PDF. Switch the document type to PDF or upload a PNG/JPEG image.";
  }
  if (sourceType === "pdf" && mime.startsWith("image/")) {
    return "Selected file is an image. Switch the document type to Image or upload a PDF.";
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
    return "File exceeds the 5 MB configured upload limit.";
  }
  return null;
}

export const ingredientComponentSchema = z.object({
  active_ingredient: z
    .string()
    .trim()
    .min(1, "Each ingredient component requires an active ingredient code."),
  strength_value: z
    .number()
    .finite("Component strength must be a valid number.")
    .positive("Component strength must be greater than 0."),
  strength_unit: z
    .string()
    .trim()
    .min(1, "Each ingredient component requires a strength unit (e.g., mg)."),
});

export const confirmationSchema = z.object({
  brand_name: z.string().trim().optional().or(z.literal("")),
  active_ingredient: z.string().trim().optional().or(z.literal("")),
  strength_value: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || (!Number.isNaN(Number(val)) && Number(val) > 0),
      "Strength value must be a positive number."
    ),
  strength_unit: z.string().trim().optional().or(z.literal("")),
  ingredient_components: z
    .array(ingredientComponentSchema)
    .optional()
    .nullable(),
  dose_text: z.string().trim().optional().or(z.literal("")),
  frequency_text: z.string().trim().optional().or(z.literal("")),
  duration_text: z.string().trim().optional().or(z.literal("")),
  route_text: z.string().trim().optional().or(z.literal("")),
  timing_text: z.string().trim().optional().or(z.literal("")),
  status: z.enum([
    "active",
    "discontinued",
    "historical",
    "leftover",
    "otc",
    "uncertain",
  ]),
  confirmed_by_role: z.enum([
    "patient",
    "caregiver",
    "clinician",
    "demo_reviewer",
  ]),
  confirmation_notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const patientContextSchema = z.object({
  age_years: z
    .string()
    .trim()
    .refine(
      (val) =>
        val === "" ||
        (!Number.isNaN(Number(val)) &&
          Number.isInteger(Number(val)) &&
          Number(val) >= 0 &&
          Number(val) <= 130),
      "Age must be a whole number between 0 and 130."
    ),
  renal_status: z.string().trim().max(64).optional().or(z.literal("")),
  hepatic_status: z.string().trim().max(64).optional().or(z.literal("")),
  pregnancy_status: z.string().trim().max(64).optional().or(z.literal("")),
});

export const loginCredentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .email("Enter a valid email address."),
  password: z
    .string()
    .min(1, "Enter your password.")
    .min(8, "Password must be at least 8 characters."),
});

export const consentGrantSchema = z.object({
  grantee_user_id: z
    .string()
    .trim()
    .regex(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      "Enter a valid UUID for the clinician or caregiver account."
    ),
  grantee_role: z.enum(["clinician", "caregiver"]),
  consent_scope: z.enum(["read_only", "confirm_and_review"]),
  expiry_window: z.enum(["none", "24h", "7d", "30d"]),
  reason: z
    .string()
    .trim()
    .max(300, "Reason must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
});
