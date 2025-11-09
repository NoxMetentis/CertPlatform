// src/lib/slug.ts
const TRAINER_KEYS = ["trainer", "atp", "atep", "instructor"];

export function initials(name: string) {
  const stop = new Set(["and", "of", "the", "&"]);
  return (name || "")
    .split(/[^A-Za-z0-9]+/g)
    .filter(Boolean)
    .filter(w => !stop.has(w.toLowerCase()))
    .map(w => w[0]!.toUpperCase())
    .join("");
}

/**
 * Accepts either a normalized level ("silver" | "gold" | "trainer" | "others")
 * OR a raw type string from DB, and returns the single-letter suffix.
 */
export function levelSuffix(levelOrType?: string | null) {
  if (!levelOrType) return "O";
  const s = levelOrType.trim().toLowerCase();

  // normalized values first (lowercase!)
  if (s === "gold") return "G";
  if (s === "silver") return "S";
  if (s === "trainer") return "T";
  if (s === "others") return "O";

  // fallbacks for raw DB strings
  if (s.includes("gold")) return "G";
  if (s.includes("silver")) return "S";
  if (TRAINER_KEYS.some(k => s.includes(k))) return "T";
  return "O";
}

/** Build pretty code like CNES / CNET / CNEO from name + normalized level/type */
export function courseCode(name: string, levelOrType?: string | null) {
  return `${initials(name)}${levelSuffix(levelOrType)}`.toUpperCase();
}

/**
 * URL slug with id at the END:
 * "<code>-<id>"  e.g. "CNES-1"
 *
 * (Since id is unique, we don't need duplicate counters anymore.)
 */
export function courseSlug(
  id: number,
  name: string,
  levelOrType?: string | null,
  duplicateIndex = 1
) {
  const code = courseCode(name, levelOrType);
  const suffix = duplicateIndex > 1 ? `-${duplicateIndex}` : "";
  return `${code}-${id}${suffix}`;
}

/** Extract numeric id from "<code>-<id>" style slugs */
export function idFromSlug(slug: string) {
  const tail = slug.split("-").pop() ?? "";
  return Number(tail);
}
