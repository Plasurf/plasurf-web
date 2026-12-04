import { NEW_DAYS, OPEN_DAYS } from "../data/places";
import type { MapHighlight, ReviewEntry } from "../data/types";
import { places } from "./catalog";

// Home map highlights (places.highlights()). The store decides NEW and the
// OPEN window here, as the server will; the screen only displays them.

const DAY = 86_400_000;
const place = (id: string) => places.find((p) => p.id === id)!;

/**
 * NEW: reviews first written in the last NEW_DAYS (an edit does not renew
 * them), newest change first. Future or unreadable dates are left out.
 */
export function newReviews(entries: ReviewEntry[], now: number): ReviewEntry[] {
  const cutoff = now - NEW_DAYS * DAY;
  return entries
    .filter(({ record }) => {
      const time = Date.parse(record.writtenAt);
      return Number.isFinite(time) && time >= cutoff && time <= now;
    })
    .sort((a, b) => Date.parse(b.record.updatedAt) - Date.parse(a.record.updatedAt));
}

/** OPEN lasts OPEN_DAYS from the confirmed opening date. */
export function isOpenNow(openedAt: string, now: number) {
  const time = Date.parse(openedAt);
  return Number.isFinite(time) && time <= now && time >= now - OPEN_DAYS * DAY;
}

/** Highlights for a viewer, given the reviews of the profiles they follow. */
export function mapHighlights(now = Date.now(), followingReviews: ReviewEntry[] = []): MapHighlight[] {
  const byPlace = new Map<string, ReviewEntry[]>();
  for (const entry of newReviews(followingReviews, now))
    byPlace.set(entry.place.id, [...(byPlace.get(entry.place.id) ?? []), entry]);
  // One NEW per place: the review first written most recently (ties: higher id).
  const fresh: MapHighlight[] = [...byPlace.values()].map((reviews) => {
    const [latest] = [...reviews].sort((a, b) =>
      Date.parse(b.record.writtenAt) - Date.parse(a.record.writtenAt) || b.record.id.localeCompare(a.record.id));
    return { kind: "new", place: latest.place, reviewId: latest.record.id, reviewCreatedAt: latest.record.writtenAt };
  });

  // Opening dates are relative so the demo always has fresh openings.
  const opened = (id: string, daysAgo: number): MapHighlight => ({
    kind: "opened",
    place: place(id),
    openedOn: new Date(now - daysAgo * DAY).toISOString().slice(0, 10),
  });
  const openings = [opened("p9", 4), opened("p10", 9), opened("p13", 2), opened("p15", 10)]
    .filter((item) => item.kind === "opened" && isOpenNow(item.openedOn, now));
  return [
    ...fresh,
    ...openings,
    { kind: "trending", place: place("p11"), weeklySaves: 42 },
    { kind: "trending", place: place("p12"), weeklySaves: 35 },
    { kind: "trending", place: place("p2"), weeklySaves: 28 },
    { kind: "trending", place: place("p5"), weeklySaves: 51 },
  ];
}
