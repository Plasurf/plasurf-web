import type { ReviewFeedEntry } from "@/lib/api/types";

export const RECENT_DAYS = 7;

export function recentPlaces(entries: ReviewFeedEntry[], now: number) {
  const cutoff = now - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const byPlace = new Map<string, { entry: ReviewFeedEntry; timestamp: number }>();

  for (const entry of entries) {
    const timestamp = Date.parse(entry.record.updatedAt);
    if (!Number.isFinite(timestamp) || timestamp < cutoff || timestamp > now) continue;

    const previous = byPlace.get(entry.place.id);
    if (!previous || timestamp > previous.timestamp) {
      byPlace.set(entry.place.id, { entry, timestamp });
    }
  }

  return [...byPlace.values()]
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(({ entry }) => entry);
}
