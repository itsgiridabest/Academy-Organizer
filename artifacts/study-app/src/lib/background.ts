import type { CSSProperties } from "react";

export type BackgroundFit = "cover" | "contain" | "stretch" | "tile";
export type BackgroundPosition =
  | "center"
  | "top"
  | "right"
  | "bottom"
  | "left"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export const BACKGROUND_FIT_OPTIONS: {
  id: BackgroundFit;
  label: string;
  description: string;
}[] = [
  { id: "cover", label: "Fill", description: "Fill the screen, cropping the edges" },
  { id: "contain", label: "Fit", description: "Show the whole image" },
  { id: "stretch", label: "Stretch", description: "Stretch to fill the screen" },
  { id: "tile", label: "Tile", description: "Repeat the image" },
];

// Ordered for a 3x3 grid (top row → bottom row).
export const BACKGROUND_POSITION_OPTIONS: {
  id: BackgroundPosition;
  label: string;
}[] = [
  { id: "top-left", label: "Top left" },
  { id: "top", label: "Top" },
  { id: "top-right", label: "Top right" },
  { id: "left", label: "Left" },
  { id: "center", label: "Center" },
  { id: "right", label: "Right" },
  { id: "bottom-left", label: "Bottom left" },
  { id: "bottom", label: "Bottom" },
  { id: "bottom-right", label: "Bottom right" },
];

const FIT_TO_SIZE: Record<BackgroundFit, string> = {
  cover: "cover",
  contain: "contain",
  stretch: "100% 100%",
  tile: "auto",
};

const POSITION_TO_CSS: Record<BackgroundPosition, string> = {
  center: "50% 50%",
  top: "50% 0%",
  right: "100% 50%",
  bottom: "50% 100%",
  left: "0% 50%",
  "top-left": "0% 0%",
  "top-right": "100% 0%",
  "bottom-left": "0% 100%",
  "bottom-right": "100% 100%",
};

/** Maps fit + position settings to the CSS used by the background layer. */
export function backgroundStyle(
  fit: BackgroundFit,
  position: BackgroundPosition,
): CSSProperties {
  return {
    backgroundSize: FIT_TO_SIZE[fit],
    backgroundPosition: POSITION_TO_CSS[position],
    backgroundRepeat: fit === "tile" ? "repeat" : "no-repeat",
  };
}

export function isValidBackgroundFit(value: unknown): value is BackgroundFit {
  return BACKGROUND_FIT_OPTIONS.some((o) => o.id === value);
}

export function isValidBackgroundPosition(
  value: unknown,
): value is BackgroundPosition {
  return BACKGROUND_POSITION_OPTIONS.some((o) => o.id === value);
}
