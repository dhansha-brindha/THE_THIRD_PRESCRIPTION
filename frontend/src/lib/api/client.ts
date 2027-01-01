import type { ApiErrorBody, ApiErrorDetail, ApiErrorResponse } from "./types";

const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";

export function getBackendBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_BACKEND_URL;
  return base.replace(/\/+$/, "");
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];
  public readonly isNetworkError: boolean;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = "ApiClientError";
    this.status = params.status;
    this.code = params.code;
    this.details = params.details ?? [];
    this.isNetworkError = params.isNetworkError ?? false;
  }
}

export function isPermissionOrAuthError(err: unknown): err is ApiClientError {
  return (
    err instanceof ApiClientError &&
    (err.status === 401 || err.status === 403)
  );
}

export function formatApiError(err: unknown): string {
  if (err instanceof ApiClientError) {
    if (err.isNetworkError) {
      return `Unable to reach the FastAPI backend at ${getBackendBaseUrl()}. Verify the server is running and CORS allows this origin.`;
    }
    if (err.details.length > 0) {
      const firstDetail = err.details[0];
      if (firstDetail?.issue) {
        return `${err.message} (${firstDetail.issue})`;
      }
    }
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "An unexpected communication error occurred.";
}

export function buildAuthorizationHeader(token: string | null): string | null {
  if (!token) return null;
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase().startsWith("bearer ")) {
    return trimmed;
  }
  return `Bearer ${trimmed}`;
}

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const payload = (await response.json()) as Partial<ApiErrorResponse> & {
        detail?: unknown;
        proxy_network_error?: boolean;
      };
      if (payload.proxy_network_error) {
        return new ApiClientError({
          status: 0,
          code: "NETWORK_UNREACHABLE",
          message:
            payload.error?.message ??
            `Unable to reach the FastAPI backend at ${getBackendBaseUrl()}.`,
          isNetworkError: true,
        });
      }
      if (payload.error && typeof payload.error === "object") {
        const errBody = payload.error as Partial<ApiErrorBody>;
        return new ApiClientError({
          status: response.status,
          code: errBody.code ?? `HTTP_${response.status}`,
          message: errBody.message ?? `Request failed with status ${response.status}.`,
          details: Array.isArray(errBody.details) ? errBody.details : [],
        });
      }
      if (typeof payload.detail === "string") {
        return new ApiClientError({
          status: response.status,
          code: `HTTP_${response.status}`,
          message: payload.detail,
        });
      }
    } catch {
      // Fallback to status text below
    }
  }

  return new ApiClientError({
    status: response.status,
    code: `HTTP_${response.status}`,
    message: response.statusText || `Request failed with status ${response.status}.`,
  });
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  token?: string | null;
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", token = null, body, formData, signal } = options;
  const url = `${getBackendBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers();
  headers.set("Accept", "application/json");

  const authHeader = buildAuthorizationHeader(token);
  if (authHeader) {
    headers.set("Authorization", authHeader);
  }

  let requestBody: BodyInit | undefined;
  if (formData) {
    requestBody = formData;
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    requestBody = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal,
    });
  } catch (error) {
    // If direct browser fetch fails (e.g., localhost vs 127.0.0.1 CORS mismatch),
    // try the same-origin Next.js proxy route which still surfaces real network failures.
    if (typeof window !== "undefined") {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const proxyUrl = `/api/backend${normalizedPath}`;
      try {
        response = await fetch(proxyUrl, {
          method,
          headers,
          body: requestBody,
          signal,
        });
      } catch {
        throw new ApiClientError({
          status: 0,
          code: "NETWORK_UNREACHABLE",
          message:
            error instanceof Error
              ? error.message
              : "Network request to backend failed.",
          isNetworkError: true,
        });
      }
    } else {
      throw new ApiClientError({
        status: 0,
        code: "NETWORK_UNREACHABLE",
        message:
          error instanceof Error
            ? error.message
            : "Network request to backend failed.",
        isNetworkError: true,
      });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as T;
}
