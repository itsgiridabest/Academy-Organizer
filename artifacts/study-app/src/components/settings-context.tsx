import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode, type CSSProperties } from "react";
import { getSettings, updateSettings } from "@workspace/api-client-react";
import { isValidBackgroundFit, isValidBackgroundPosition, type BackgroundFit, type BackgroundPosition } from "@/lib/background";

export type DashboardStyle = "default" | "compact" | "focus" | "wide";
export type ThemeMode = "light" | "dark";
export type TextColorId = "default" | "ocean" | "forest" | "berry" | "ember" | "slate";

export interface TextColorPreset {
  id: TextColorId;
  label: string;
  light: string | null;
  dark: string | null;
}

// Light/dark pairs are chosen to stay readable on the app's light (#FAF9F5) and dark (#191919) backgrounds.
export const TEXT_COLOR_PRESETS: TextColorPreset[] = [
  { id: "default", label: "Default", light: null, dark: null },
  { id: "ocean", label: "Ocean", light: "#1D4E89", dark: "#9CC3E8" },
  { id: "forest", label: "Forest", light: "#2E6B34", dark: "#8FD19B" },
  { id: "berry", label: "Berry", light: "#7B2E5E", dark: "#E3A7C9" },
  { id: "ember", label: "Ember", light: "#9A4A0D", dark: "#F0A868" },
  { id: "slate", label: "Slate", light: "#41454E", dark: "#C8CCD6" },
];

// CSS variables that control the main text color across the app.
const TEXT_FOREGROUND_VARS = [
  "--foreground",
  "--card-foreground",
  "--popover-foreground",
  "--sidebar-foreground",
] as const;

export function textColorStyleVars(
  id: TextColorId,
  theme: ThemeMode,
): CSSProperties | undefined {
  const preset = TEXT_COLOR_PRESETS.find((p) => p.id === id);
  const color = preset ? (theme === "dark" ? preset.dark : preset.light) : null;
  if (!color) return undefined;

  const vars: Record<string, string> = {};
  for (const v of TEXT_FOREGROUND_VARS) vars[v] = color;
  return vars as CSSProperties;
}

export interface Settings {
  canvasUrl: string;
  canvasToken: string;
  dashboardStyle: DashboardStyle;
  theme: ThemeMode;
  textColor: TextColorId;
  background: string;
  customBackground: string;
  backgroundFit: BackgroundFit;
  backgroundPosition: BackgroundPosition;
  autoSyncEnabled: boolean;
  lastSyncAt: string | null;
}

const DEFAULTS: Settings = {
  canvasUrl: "",
  canvasToken: "",
  dashboardStyle: "default",
  theme: "light",
  textColor: "default",
  background: "none",
  customBackground: "",
  backgroundFit: "cover",
  backgroundPosition: "center",
  autoSyncEnabled: true,
  lastSyncAt: null,
};

interface SettingsContextValue {
  settings: Settings;
  setCanvasCredentials: (url: string, token: string) => void;
  clearCanvasCredentials: () => void;
  setDashboardStyle: (style: DashboardStyle) => void;
  setTheme: (theme: ThemeMode) => void;
  setTextColor: (textColor: TextColorId) => void;
  setBackground: (background: string) => void;
  setCustomBackground: (dataUrl: string) => void;
  setBackgroundFit: (fit: BackgroundFit) => void;
  setBackgroundPosition: (position: BackgroundPosition) => void;
  setAutoSyncEnabled: (enabled: boolean) => void;
  setLastSyncAt: (iso: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

const STORAGE_KEY = "studyforge-settings";
const LEGACY_THEME_KEY = "theme";

function getSystemTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function isValidTheme(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

function isValidTextColor(value: unknown): value is TextColorId {
  return TEXT_COLOR_PRESETS.some((p) => p.id === value);
}

function isValidDashboardStyle(value: unknown): value is DashboardStyle {
  return value === "default" || value === "compact" || value === "focus" || value === "wide";
}

function sanitizeSettings(raw: unknown): Settings | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.canvasUrl !== "string" ||
    typeof r.canvasToken !== "string" ||
    !isValidDashboardStyle(r.dashboardStyle) ||
    !isValidTheme(r.theme) ||
    !isValidTextColor(r.textColor)
  ) {
    return null;
  }
  return {
    canvasUrl: r.canvasUrl,
    canvasToken: r.canvasToken,
    dashboardStyle: r.dashboardStyle,
    theme: r.theme,
    textColor: r.textColor,
    background: typeof r.background === "string" ? r.background : "none",
    customBackground: typeof r.customBackground === "string" ? r.customBackground : "",
    backgroundFit: isValidBackgroundFit(r.backgroundFit) ? r.backgroundFit : "cover",
    backgroundPosition: isValidBackgroundPosition(r.backgroundPosition) ? r.backgroundPosition : "center",
    autoSyncEnabled: typeof r.autoSyncEnabled === "boolean" ? r.autoSyncEnabled : true,
    lastSyncAt: typeof r.lastSyncAt === "string" ? r.lastSyncAt : null,
  };
}

function loadSettings(): Settings {
  if (typeof window === "undefined") return { ...DEFAULTS };

  let legacyTheme: ThemeMode | null = null;
  try {
    const legacy = window.localStorage.getItem(LEGACY_THEME_KEY);
    if (isValidTheme(legacy)) legacyTheme = legacy;
  } catch {
    // ignore
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeSettings(JSON.parse(raw));
      if (parsed) {
        return {
          ...parsed,
          theme: isValidTheme(parsed.theme) ? parsed.theme : (legacyTheme ?? getSystemTheme()),
        };
      }
    }
  } catch {
    // corrupted data, fall back to defaults
  }
  return { ...DEFAULTS, theme: legacyTheme ?? getSystemTheme() };
}

function saveToLocalStorage(settings: Settings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore (private mode / storage unavailable)
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  // Tracks whether the user has made a change before the initial server read resolves.
  const dirtyRef = useRef(false);

  const applySettings = useCallback((next: Settings) => {
    settingsRef.current = next;
    setSettingsState(next);
  }, []);

  const persist = useCallback((next: Settings) => {
    saveToLocalStorage(next);
    // Fire-and-forget: the DB is the source of truth, but localStorage keeps
    // the UI working instantly (and offline) if the API is unreachable.
    updateSettings(next).catch(() => {
      // API unavailable — the value remains cached in localStorage.
    });
  }, []);

  // Hydrate from the database once on mount.
  useEffect(() => {
    let cancelled = false;
    getSettings()
      .then((remote) => {
        if (cancelled) return;
        const clean = sanitizeSettings(remote);
        if (!clean) return;
        if (dirtyRef.current) {
          // User already changed settings locally; push those up instead.
          persist(settingsRef.current);
          return;
        }
        // Preserve locally-saved Canvas credentials if the server has none,
        // so a saved API key isn't wiped when the DB hasn't stored it yet.
        const local = settingsRef.current;
        const hasLocalCreds = !!(local.canvasUrl || local.canvasToken);
        const remoteMissingCreds = !clean.canvasUrl && !clean.canvasToken;
        const merged: Settings = {
          ...clean,
          canvasUrl: clean.canvasUrl || local.canvasUrl,
          canvasToken: clean.canvasToken || local.canvasToken,
        };
        applySettings(merged);
        saveToLocalStorage(merged);
        if (hasLocalCreds && remoteMissingCreds) {
          // Push saved credentials to the DB so Canvas turn-in (which reads from
          // the DB) can find them.
          persist(merged);
        }
      })
      .catch(() => {
        // API unavailable — keep the localStorage/defaults value.
      });
    return () => {
      cancelled = true;
    };
  }, [applySettings, persist]);

  // Keep other tabs in sync via localStorage (best-effort).
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        applySettings(loadSettings());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [applySettings]);

  const updateSettingsState = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settingsRef.current, ...patch };
      dirtyRef.current = true;
      applySettings(next);
      persist(next);
    },
    [applySettings, persist],
  );

  const setCanvasCredentials = useCallback(
    (canvasUrl: string, canvasToken: string) => updateSettingsState({ canvasUrl, canvasToken }),
    [updateSettingsState],
  );

  const clearCanvasCredentials = useCallback(
    () => updateSettingsState({ canvasUrl: "", canvasToken: "" }),
    [updateSettingsState],
  );

  const setDashboardStyle = useCallback(
    (dashboardStyle: DashboardStyle) => updateSettingsState({ dashboardStyle }),
    [updateSettingsState],
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => updateSettingsState({ theme }),
    [updateSettingsState],
  );

  const setTextColor = useCallback(
    (textColor: TextColorId) => updateSettingsState({ textColor }),
    [updateSettingsState],
  );

  const setBackground = useCallback(
    (background: string) => updateSettingsState({ background }),
    [updateSettingsState],
  );

  const setCustomBackground = useCallback(
    (customBackground: string) => updateSettingsState({ background: "custom", customBackground }),
    [updateSettingsState],
  );

  const setBackgroundFit = useCallback(
    (backgroundFit: BackgroundFit) => updateSettingsState({ backgroundFit }),
    [updateSettingsState],
  );

  const setBackgroundPosition = useCallback(
    (backgroundPosition: BackgroundPosition) => updateSettingsState({ backgroundPosition }),
    [updateSettingsState],
  );

  const setAutoSyncEnabled = useCallback(
    (autoSyncEnabled: boolean) => updateSettingsState({ autoSyncEnabled }),
    [updateSettingsState],
  );

  const setLastSyncAt = useCallback(
    (lastSyncAt: string) => updateSettingsState({ lastSyncAt }),
    [updateSettingsState],
  );

  return (
    <SettingsContext.Provider
      value={{
        settings,
        setCanvasCredentials,
        clearCanvasCredentials,
        setDashboardStyle,
        setTheme,
        setTextColor,
        setBackground,
        setCustomBackground,
        setBackgroundFit,
        setBackgroundPosition,
        setAutoSyncEnabled,
        setLastSyncAt,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
