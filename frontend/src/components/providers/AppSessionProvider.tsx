"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { isValidUuid } from "@/lib/utils";

const STORAGE_TOKEN_KEY = "ttp_session_bearer_token";
const STORAGE_PATIENT_KEY = "ttp_active_patient_id";
const STORAGE_PREVIEW_KEY = "ttp_offline_preview_mode";
const STORAGE_MODE_KEY = "ttp_session_mode";
const STORAGE_LABEL_KEY = "ttp_session_label";
const STORAGE_REMEMBER_KEY = "ttp_remember_session";
const SESSION_CHANGE_EVENT = "ttp-session-store-change";

export type SessionMode =
  | "unauthenticated"
  | "demo"
  | "jwt"
  | "offline_preview";

export function isDemoToken(token: string | null | undefined): boolean {
  return Boolean(token && token.trim().startsWith("demo:"));
}

export function getConfiguredDemoUserId(): string {
  const demoUuid = process.env.NEXT_PUBLIC_DEMO_USER_ID?.trim();
  if (demoUuid && isValidUuid(demoUuid)) {
    return demoUuid;
  }
  return "00000000-0000-0000-0000-000000000001";
}

export function getConfiguredDemoToken(): string {
  return `demo:${getConfiguredDemoUserId()}`;
}

export function maskTokenForDisplay(token: string | null): string {
  if (!token) return "None";
  const trimmed = token.trim();
  if (trimmed.startsWith("demo:")) {
    const id = trimmed.slice(5);
    return `demo:${id.slice(0, 8)}…${id.slice(-4)}`;
  }
  if (trimmed.length <= 16) {
    return `${trimmed.slice(0, 4)}…`;
  }
  return `${trimmed.slice(0, 8)}…${trimmed.slice(-6)}`;
}

function subscribeSessionStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(SESSION_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SESSION_CHANGE_EVENT, handler);
  };
}

function notifySessionStore() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
  }
}

function readFromStores(key: string): string | null {
  try {
    const sessionVal = window.sessionStorage.getItem(key);
    if (sessionVal !== null) return sessionVal;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Write a session key to either sessionStorage (default/secure) or localStorage.
 * Security invariant: Bearer JWT tokens (any non-`demo:` token) and JWT mode
 * metadata are NEVER written to localStorage, regardless of `persistent`.
 */
function writeToActiveStore(
  key: string,
  value: string | null,
  persistent: boolean
) {
  try {
    window.sessionStorage.removeItem(key);
    window.localStorage.removeItem(key);
    if (value !== null) {
      const forbidPersistent =
        (key === STORAGE_TOKEN_KEY && !isDemoToken(value)) ||
        (key === STORAGE_MODE_KEY && value === "jwt");
      const target =
        persistent && !forbidPersistent
          ? window.localStorage
          : window.sessionStorage;
      target.setItem(key, value);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Detect and clean up any legacy Bearer JWT previously persisted in localStorage.
 * Migrates it to tab-scoped sessionStorage when sessionStorage has no token,
 * then unconditionally deletes the localStorage copy and Remember-me flag.
 */
function migrateLegacyLocalStorageJwt(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const legacyToken = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    const legacyMode = window.localStorage.getItem(STORAGE_MODE_KEY);
    const hasLegacyJwt =
      (legacyToken !== null && !isDemoToken(legacyToken)) ||
      legacyMode === "jwt";

    if (!hasLegacyJwt) {
      return false;
    }

    const sessionToken = window.sessionStorage.getItem(STORAGE_TOKEN_KEY);
    if (
      sessionToken === null &&
      legacyToken !== null &&
      !isDemoToken(legacyToken)
    ) {
      window.sessionStorage.setItem(STORAGE_TOKEN_KEY, legacyToken);
      window.sessionStorage.setItem(STORAGE_MODE_KEY, "jwt");

      const legacyLabel = window.localStorage.getItem(STORAGE_LABEL_KEY);
      if (legacyLabel !== null) {
        window.sessionStorage.setItem(STORAGE_LABEL_KEY, legacyLabel);
      }
      const legacyPatient = window.localStorage.getItem(STORAGE_PATIENT_KEY);
      if (legacyPatient !== null && isValidUuid(legacyPatient)) {
        window.sessionStorage.setItem(STORAGE_PATIENT_KEY, legacyPatient);
      }
      const legacyPreview = window.localStorage.getItem(STORAGE_PREVIEW_KEY);
      if (legacyPreview !== null) {
        window.sessionStorage.setItem(STORAGE_PREVIEW_KEY, legacyPreview);
      }
    }

    // Never leave an old JWT or JWT session metadata in localStorage.
    window.localStorage.removeItem(STORAGE_TOKEN_KEY);
    window.localStorage.removeItem(STORAGE_MODE_KEY);
    window.localStorage.removeItem(STORAGE_LABEL_KEY);
    window.localStorage.removeItem(STORAGE_PATIENT_KEY);
    window.localStorage.removeItem(STORAGE_PREVIEW_KEY);
    window.localStorage.removeItem(STORAGE_REMEMBER_KEY);
    return true;
  } catch {
    return false;
  }
}

function readTokenSnapshot(): string | null {
  return readFromStores(STORAGE_TOKEN_KEY);
}

function readPreviewSnapshot(): boolean {
  return readFromStores(STORAGE_PREVIEW_KEY) === "true";
}

function readModeSnapshot(): SessionMode {
  if (readPreviewSnapshot()) return "offline_preview";
  const stored = readFromStores(STORAGE_MODE_KEY);
  const tok = readTokenSnapshot();
  if (!tok) return "unauthenticated";
  if (stored === "jwt" || !isDemoToken(tok)) return "jwt";
  if (stored === "demo") return "demo";
  return "demo";
}

function readRememberSnapshot(): boolean {
  try {
    const mode = readModeSnapshot();
    if (mode !== "demo") return false;
    return window.localStorage.getItem(STORAGE_REMEMBER_KEY) === "true";
  } catch {
    return false;
  }
}

function readPatientSnapshot(): string | null {
  const saved = readFromStores(STORAGE_PATIENT_KEY);
  return saved && isValidUuid(saved) ? saved : null;
}

function readLabelSnapshot(): string | null {
  return readFromStores(STORAGE_LABEL_KEY);
}

function canPersistDemoSession(): boolean {
  try {
    const tok = readTokenSnapshot();
    return (
      isDemoToken(tok) &&
      window.localStorage.getItem(STORAGE_REMEMBER_KEY) === "true"
    );
  } catch {
    return false;
  }
}

interface SessionActivationOptions {
  rememberMe?: boolean;
  label?: string | null;
}

interface AppSessionContextValue {
  token: string | null;
  setToken: (next: string | null) => void;
  activePatientId: string | null;
  setActivePatientId: (id: string | null) => void;
  offlinePreview: boolean;
  setOfflinePreview: (enabled: boolean) => void;
  sessionMode: SessionMode;
  sessionLabel: string | null;
  rememberMe: boolean;
  hydrated: boolean;
  isAuthenticated: boolean;
  activateDemoSession: (
    token: string,
    options?: SessionActivationOptions
  ) => void;
  activateJwtSession: (
    token: string,
    options?: Pick<SessionActivationOptions, "label">
  ) => void;
  activateOfflinePreview: () => void;
  clearSession: () => void;
}

const AppSessionContext = createContext<AppSessionContextValue | undefined>(
  undefined
);

export function AppSessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (migrateLegacyLocalStorageJwt()) {
      notifySessionStore();
    }
  }, []);

  const hydrated = useSyncExternalStore(
    subscribeSessionStore,
    () => true,
    () => false
  );
  const token = useSyncExternalStore(
    subscribeSessionStore,
    readTokenSnapshot,
    () => null
  );
  const activePatientId = useSyncExternalStore(
    subscribeSessionStore,
    readPatientSnapshot,
    () => null
  );
  const offlinePreview = useSyncExternalStore(
    subscribeSessionStore,
    readPreviewSnapshot,
    () => false
  );
  const sessionMode = useSyncExternalStore(
    subscribeSessionStore,
    readModeSnapshot,
    () => "unauthenticated" as SessionMode
  );
  const sessionLabel = useSyncExternalStore(
    subscribeSessionStore,
    readLabelSnapshot,
    () => null
  );
  const rememberMe = useSyncExternalStore(
    subscribeSessionStore,
    readRememberSnapshot,
    () => false
  );

  const setToken = useCallback((next: string | null) => {
    const cleaned = next?.trim() ? next.trim() : null;
    const isDemo = isDemoToken(cleaned);

    if (!isDemo) {
      try {
        window.localStorage.removeItem(STORAGE_REMEMBER_KEY);
      } catch {
        // Ignore
      }
    }

    const persistent =
      isDemo &&
      (() => {
        try {
          return window.localStorage.getItem(STORAGE_REMEMBER_KEY) === "true";
        } catch {
          return false;
        }
      })();

    writeToActiveStore(STORAGE_TOKEN_KEY, cleaned, persistent);
    if (cleaned) {
      writeToActiveStore(
        STORAGE_MODE_KEY,
        isDemo ? "demo" : "jwt",
        persistent
      );
      if (!isDemo) {
        // Ensure associated session metadata also stays strictly in sessionStorage
        const existingPatient = readPatientSnapshot();
        if (existingPatient) {
          writeToActiveStore(STORAGE_PATIENT_KEY, existingPatient, false);
        }
        const existingLabel = readLabelSnapshot();
        if (existingLabel) {
          writeToActiveStore(STORAGE_LABEL_KEY, existingLabel, false);
        }
      }
    } else {
      writeToActiveStore(STORAGE_MODE_KEY, null, false);
    }
    notifySessionStore();
  }, []);

  const setActivePatientId = useCallback((id: string | null) => {
    const cleaned = id?.trim() && isValidUuid(id) ? id.trim() : null;
    const persistent = canPersistDemoSession();
    writeToActiveStore(STORAGE_PATIENT_KEY, cleaned, persistent);
    notifySessionStore();
  }, []);

  const setOfflinePreview = useCallback((enabled: boolean) => {
    const persistent = !enabled && canPersistDemoSession();
    writeToActiveStore(
      STORAGE_PREVIEW_KEY,
      enabled ? "true" : "false",
      persistent
    );
    if (enabled) {
      writeToActiveStore(STORAGE_MODE_KEY, "offline_preview", false);
    } else {
      const tok = readTokenSnapshot();
      const isDemo = isDemoToken(tok);
      writeToActiveStore(
        STORAGE_MODE_KEY,
        tok ? (isDemo ? "demo" : "jwt") : null,
        isDemo && persistent
      );
    }
    notifySessionStore();
  }, []);

  const activateDemoSession = useCallback(
    (nextToken: string, options?: SessionActivationOptions) => {
      const cleaned = nextToken.trim();
      const isDemo = isDemoToken(cleaned);
      // Only development demo tokens may persist via Remember Me
      const persistent = isDemo && Boolean(options?.rememberMe);
      try {
        if (persistent) {
          window.localStorage.setItem(STORAGE_REMEMBER_KEY, "true");
        } else {
          window.localStorage.removeItem(STORAGE_REMEMBER_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
      writeToActiveStore(STORAGE_PREVIEW_KEY, "false", persistent);
      writeToActiveStore(STORAGE_TOKEN_KEY, cleaned, persistent);
      writeToActiveStore(
        STORAGE_MODE_KEY,
        isDemo ? "demo" : "jwt",
        persistent
      );
      writeToActiveStore(
        STORAGE_LABEL_KEY,
        options?.label?.trim() || "Demonstration Reviewer",
        persistent
      );
      notifySessionStore();
    },
    []
  );

  const activateJwtSession = useCallback(
    (nextToken: string, options?: Pick<SessionActivationOptions, "label">) => {
      // Security rule: Bearer JWT sessions ALWAYS live in sessionStorage only,
      // regardless of Remember Me settings.
      try {
        window.localStorage.removeItem(STORAGE_REMEMBER_KEY);
      } catch {
        // Ignore storage restrictions
      }
      writeToActiveStore(STORAGE_PREVIEW_KEY, "false", false);
      writeToActiveStore(STORAGE_TOKEN_KEY, nextToken.trim(), false);
      writeToActiveStore(STORAGE_MODE_KEY, "jwt", false);
      writeToActiveStore(
        STORAGE_LABEL_KEY,
        options?.label?.trim() || "Authenticated Bearer Session",
        false
      );
      notifySessionStore();
    },
    []
  );

  const activateOfflinePreview = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_REMEMBER_KEY);
    } catch {
      // Ignore
    }
    writeToActiveStore(STORAGE_TOKEN_KEY, null, false);
    writeToActiveStore(STORAGE_PREVIEW_KEY, "true", false);
    writeToActiveStore(STORAGE_MODE_KEY, "offline_preview", false);
    writeToActiveStore(STORAGE_LABEL_KEY, "Offline Static Preview", false);
    notifySessionStore();
  }, []);

  const clearSession = useCallback(() => {
    const keys = [
      STORAGE_TOKEN_KEY,
      STORAGE_PATIENT_KEY,
      STORAGE_PREVIEW_KEY,
      STORAGE_MODE_KEY,
      STORAGE_LABEL_KEY,
      STORAGE_REMEMBER_KEY,
    ];
    try {
      for (const k of keys) {
        window.sessionStorage.removeItem(k);
        window.localStorage.removeItem(k);
      }
    } catch {
      // Ignore storage access restrictions
    }
    notifySessionStore();
  }, []);

  const isAuthenticated =
    offlinePreview || (Boolean(token) && sessionMode !== "unauthenticated");

  const value = useMemo(
    () => ({
      token,
      setToken,
      activePatientId,
      setActivePatientId,
      offlinePreview,
      setOfflinePreview,
      sessionMode,
      sessionLabel,
      rememberMe,
      hydrated,
      isAuthenticated,
      activateDemoSession,
      activateJwtSession,
      activateOfflinePreview,
      clearSession,
    }),
    [
      token,
      setToken,
      activePatientId,
      setActivePatientId,
      offlinePreview,
      setOfflinePreview,
      sessionMode,
      sessionLabel,
      rememberMe,
      hydrated,
      isAuthenticated,
      activateDemoSession,
      activateJwtSession,
      activateOfflinePreview,
      clearSession,
    ]
  );

  return (
    <AppSessionContext.Provider value={value}>
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession() {
  const ctx = useContext(AppSessionContext);
  if (!ctx) {
    throw new Error("useAppSession must be used within AppSessionProvider");
  }
  return ctx;
}
