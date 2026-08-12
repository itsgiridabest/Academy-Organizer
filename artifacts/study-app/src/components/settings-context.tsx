import { createContext, useContext, useState, useEffect, useCallback, type ReactNode, type CSSProperties } from "react";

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
}

const DEFAULTS: Settings = {
  canvasUrl: "",
  canvasToken: "",
  dashboardStyle: "default",
  theme: "light",
  textColor: "default",
};

interface SettingsContextValue {
  settings: Settings;
  setCanvasCredentials: (url: string, token: string) => void;
  clearCanvasCredentials: () => void;
  setDashboardStyle: (style: DashboardStyle) => void;
  setTheme: (theme: ThemeMode) => void;
  setTextColor: (textColor: TextColorId) => void;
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
      const parsed = JSON.parse(raw);
      return {
        canvasUrl: typeof parsed.canvasUrl === "string" ? parsed.canvasUrl : DEFAULTS.canvasUrl,
        canvasToken: typeof parsed.canvasToken === "string" ? parsed.canvasToken : DEFAULTS.canvasToken,
        dashboardStyle:
          parsed.dashboardStyle === "default" ||
          parsed.dashboardStyle === "compact" ||
          parsed.dashboardStyle === "focus" ||
          parsed.dashboardStyle === "wide"
            ? parsed.dashboardStyle
            : DEFAULTS.dashboardStyle,
        theme: isValidTheme(parsed.theme)
          ? parsed.theme
          : (legacyTheme ?? getSystemTheme()),
        textColor: isValidTextColor(parsed.textColor)
          ? parsed.textColor
          : DEFAULTS.textColor,
      };
    }
  } catch {
    // corrupted data, fall back to defaults
  }
  return { ...DEFAULTS, theme: legacyTheme ?? getSystemTheme() };
}

function saveSettings(settings: Settings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState<Settings>(loadSettings);

  // Re-load from localStorage on mount (handles page refresh and other tabs)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setSettingsState(loadSettings());
      }
    };
    window.addEventListener("storage", handleStorage);
    // Always reload on mount to pick up any external changes
    setSettingsState(loadSettings());
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const setCanvasCredentials = useCallback(
    (canvasUrl: string, canvasToken: string) => updateSettings({ canvasUrl, canvasToken }),
    [updateSettings],
  );

  const clearCanvasCredentials = useCallback(
    () => updateSettings({ canvasUrl: "", canvasToken: "" }),
    [updateSettings],
  );

  const setDashboardStyle = useCallback(
    (dashboardStyle: DashboardStyle) => updateSettings({ dashboardStyle }),
    [updateSettings],
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => updateSettings({ theme }),
    [updateSettings],
  );

  const setTextColor = useCallback(
    (textColor: TextColorId) => updateSettings({ textColor }),
    [updateSettings],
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
