import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type DashboardStyle = "default" | "compact" | "focus" | "wide";

export interface Settings {
  canvasUrl: string;
  canvasToken: string;
  dashboardStyle: DashboardStyle;
}

const DEFAULTS: Settings = {
  canvasUrl: "",
  canvasToken: "",
  dashboardStyle: "default",
};

interface SettingsContextValue {
  settings: Settings;
  setCanvasCredentials: (url: string, token: string) => void;
  clearCanvasCredentials: () => void;
  setDashboardStyle: (style: DashboardStyle) => void;
}

const STORAGE_KEY = "studyforge-settings";

const SettingsContext = createContext<SettingsContextValue | null>(null);

function loadSettings(): Settings {
  if (typeof window === "undefined") return { ...DEFAULTS };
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
      };
    }
  } catch {
    // corrupted data, fall back to defaults
  }
  return { ...DEFAULTS };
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

  const setCanvasCredentials = useCallback((canvasUrl: string, canvasToken: string) => {
    setSettingsState((prev) => {
      const next = { ...prev, canvasUrl, canvasToken };
      saveSettings(next);
      return next;
    });
  }, []);

  const clearCanvasCredentials = useCallback(() => {
    setSettingsState((prev) => {
      const next = { ...prev, canvasUrl: "", canvasToken: "" };
      saveSettings(next);
      return next;
    });
  }, []);

  const setDashboardStyle = useCallback((style: DashboardStyle) => {
    setSettingsState((prev) => {
      const next = { ...prev, dashboardStyle: style };
      saveSettings(next);
      return next;
    });
  }, []);

  return (
    <SettingsContext.Provider
      value={{ settings, setCanvasCredentials, clearCanvasCredentials, setDashboardStyle }}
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
