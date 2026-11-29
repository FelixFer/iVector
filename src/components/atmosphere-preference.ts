export type Lighting = "day" | "night";
export const atmosphereKey = "ivector-atmosphere-v1";

// Legacy records store the last manual choice in lighting, including in Automatic mode.
export function readAtmosphere(value: string | null): Lighting {
  try {
    const saved = JSON.parse(value || "null");
    if (saved?.version === 1 && (saved.lighting === "day" || saved.lighting === "night")) {
      return saved.lighting;
    }
  } catch {}
  return "day";
}
