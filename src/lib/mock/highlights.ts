import { NEW_DAYS, OPEN_DAYS } from "../data/places";
import type { MapHighlight, ReviewEntry } from "../data/types";
import { places } from "./catalog";

// Home map highlights (places.highlights()). The store decides NEW and the
// OPEN window here, as the server will; the screen only displays them.

const DAY = 86_400_000;
const place = (id: string) => places.find((p) => p.id === id)!;

/**
 * NEW: reviews first written in the last NEW_DAYS (168 hours; an edit does
 * not renew them), most recently written first, ties by review ID
 * descending. Future or unreadable dates are left out.
 */
export function newReviews(entries: ReviewEntry[], now: number): ReviewEntry[] {
  const cutoff = now - NEW_DAYS * DAY;
  return entries
    .filter(({ record }) => {
      const time = Date.parse(record.writtenAt);
      return Number.isFinite(time) && time >= cutoff && time <= now;
    })
    .sort((a, b) => Date.parse(b.record.writtenAt) - Date.parse(a.record.writtenAt) || descending(a.record.id, b.record.id));
}

/**
 * OPEN lasts from OPEN_DAYS before today to today, in Korean dates
 * (Asia/Seoul, UTC+9 all year); openings yet to come are left out.
 */
export function isOpenNow(openedOn: string, now: number) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(openedOn)) return false;
  const day = openedOn.slice(0, 10);
  const today = new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
  const first = new Date(Date.parse(today) - OPEN_DAYS * DAY).toISOString().slice(0, 10);
  return day >= first && day <= today;
}

const descending = (a: string, b: string) => (b < a ? -1 : b > a ? 1 : 0);

/** Highlights for a viewer, given the reviews of the profiles they follow. */
export function mapHighlights(now = Date.now(), followingReviews: ReviewEntry[] = []): MapHighlight[] {
  const byPlace = new Map<string, ReviewEntry>();
  // One NEW per place: its most recently written review (newReviews' order).
  for (const entry of newReviews(followingReviews, now))
    if (!byPlace.has(entry.place.id)) byPlace.set(entry.place.id, entry);
  const fresh: MapHighlight[] = [...byPlace.values()].map((latest) =>
    ({ kind: "new", place: latest.place, reviewId: latest.record.id, reviewCreatedAt: latest.record.writtenAt }));

  // Opening dates are relative so the demo always has fresh openings.
  const opened = (id: string, daysAgo: number) => ({
    kind: "opened" as const,
    place: place(id),
    openedOn: new Date(now - daysAgo * DAY).toISOString().slice(0, 10),
  });
  // OPEN: latest opening first; HOT: most saves first; ties by place ID descending.
  const openings = [opened("p9", 4), opened("p10", 9), opened("p13", 2), opened("p15", 10)]
    .filter((item) => isOpenNow(item.openedOn, now))
    .sort((a, b) => descending(a.openedOn, b.openedOn) || descending(a.place.id, b.place.id));
  const trending = [
    { kind: "trending" as const, place: place("p11"), weeklySaves: 42 },
    { kind: "trending" as const, place: place("p12"), weeklySaves: 35 },
    { kind: "trending" as const, place: place("p2"), weeklySaves: 28 },
    { kind: "trending" as const, place: place("p5"), weeklySaves: 51 },
  ].sort((a, b) => b.weeklySaves - a.weeklySaves || descending(a.place.id, b.place.id));
  return [...fresh, ...openings, ...trending];
}
