import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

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
  {
    id: "marble",
    label: "Marble",
    url: "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=1920&q=80",
    overlay: "light",
  },
];

interface BackgroundContextValue {
  background: BackgroundPreset;
  setBackground: (preset: BackgroundPreset) => void;
}

const BackgroundContext = createContext<BackgroundContextValue | null>(null);

export function BackgroundProvider({ children }: { children: ReactNode }) {
  const [background, setBackgroundState] = useState<BackgroundPreset>(() => {
    if (typeof window === "undefined") return PRESETS[0];
    const saved = window.localStorage.getItem("dashboard-bg");
    if (saved) {
      const found = PRESETS.find((p) => p.id === saved);
      if (found) return found;
    }
    return PRESETS[0];
  });

  useEffect(() => {
    window.localStorage.setItem("dashboard-bg", background.id);
  }, [background]);

  const setBackground = (preset: BackgroundPreset) => {
    setBackgroundState(preset);
  };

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
