// Seed times move with today so the demo stays fresh (NEW lasts a week).
// The seeds were written as of SEEDED_AS_OF; every seed time shifts by the
// whole days since then, keeping its time of day and its distance to the
// others, and staying in the past.

const DAY = 86_400_000;
const SEEDED_AS_OF = Date.parse("2026-12-03T00:00:00Z");

/** How far seed times move: whole days since SEEDED_AS_OF, never backwards. */
export const SEED_SHIFT = Math.max(0, Math.floor((Date.now() - SEEDED_AS_OF) / DAY)) * DAY;

/** A seed time written as of SEEDED_AS_OF, moved to today. */
export function seedTime(iso: string) {
  return new Date(Date.parse(iso) + SEED_SHIFT).toISOString();
}
