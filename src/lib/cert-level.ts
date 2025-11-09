// src/lib/cert-level.ts
export type Level = "Silver" | "Gold" | "Trainer" | "Others" | "All";

// Keywords that should be treated as "Trainer"
export const trainerKeywords = ["trainer", "atp", "atep", "instructor"];

/** Normalize raw DB "type" -> UI Level */
export function mapCertType(t?: string | null): Exclude<Level, "All"> {
  if (!t) return "Others";
  const s = t.trim().toLowerCase();
  if (s.includes("gold")) return "Gold";
  if (s.includes("silver")) return "Silver";
  if (trainerKeywords.some((k) => s.includes(k))) return "Trainer";
  return "Others";
}
