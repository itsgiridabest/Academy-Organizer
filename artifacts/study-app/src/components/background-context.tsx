import { createContext, useContext, type ReactNode } from "react";
import { useSettings } from "@/components/settings-context";

export interface BackgroundPreset {
  id: string;
  label: string;
  url: string;
  overlay: "light" | "dark" | "medium";
}

export const PRESETS: BackgroundPreset[] = [
  {
    id: "none",
    label: "Default",
    url: "",
    overlay: "light",
  },
  {
    id: "cosmos",
    label: "Cosmos",
    url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1920&q=80",
    overlay: "dark",
  },
  {
    id: "ocean",
    label: "Ocean",
    url: "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?w=1920&q=80",
    overlay: "medium",
  },
  {
    id: "forest",
    label: "Forest",
    url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80",
    overlay: "dark",
  },
  {
    id: "mountains",
    label: "Mountains",
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80",
    overlay: "medium",
  },
  {
    id: "paper",
    label: "Paper",
    url: "https://images.unsplash.com/photo-1472289065668-ce650ac443d2?w=1920&q=80",
    overlay: "light",
  },
  {
    id: "abstract",
    label: "Abstract",
    url: "https://images.unsplash.com/photo-1557683316-973673baf926?w=1920&q=80",
    overlay: "medium",
  },
];

interface BackgroundContextValue {
  background: BackgroundPreset;
  setBackground: (preset: BackgroundPreset) => void;
}

const BackgroundContext = createContext<BackgroundContextValue | null>(null);

export function BackgroundProvider({ children }: { children: ReactNode }) {
  const { settings, setBackground: setBackgroundId } = useSettings();

  const background: BackgroundPreset =
    settings.background === "custom"
      ? {
          id: "custom",
          label: "Custom",
          url: settings.customBackground || "",
          overlay: "medium",
        }
      : (PRESETS.find((p) => p.id === settings.background) ?? PRESETS[0]);

  const setBackground = (preset: BackgroundPreset) => setBackgroundId(preset.id);

  return (
    <BackgroundContext.Provider value={{ background, setBackground }}>
      {children}
    </BackgroundContext.Provider>
  );
}

export function useBackground() {
  const ctx = useContext(BackgroundContext);
  if (!ctx) throw new Error("useBackground must be used within BackgroundProvider");
  return ctx;
}
