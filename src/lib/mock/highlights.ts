import { NEW_DAYS, OPEN_DAYS } from "../data/places";
import { places } from "./catalog";
import type { StoredPlace } from "./store/model";

// Home map highlights (GET /discovery/map-highlights). The store decides NEW
// and the OPEN window here, as the server will; the screen only displays them.

const DAY = 86_400_000;
const place = (id: string) => places.find((p) => p.id === id)!;

/** A review and its place, as NEW reads them. */
type Entry = { place: StoredPlace; review: { id: string; createdAt: string } };

/** A highlight before its place is shown to the viewer (API: MapHighlight). */
export type StoredHighlight =
  | { kind: "new"; place: StoredPlace; reviewId: string; reviewCreatedAt: string }
  | { kind: "open"; place: StoredPlace; openedOn: string }
  | { kind: "hot"; place: StoredPlace; weeklySaves: number };

/**
 * NEW: reviews first written in the last NEW_DAYS (168 hours; an edit does
 * not renew them), most recently written first, ties by review ID
 * descending. Future or unreadable dates are left out.
 */
export function newReviews<T extends Entry>(entries: T[], now: number): T[] {
  const cutoff = now - NEW_DAYS * DAY;
  return entries
    .filter(({ review }) => {
      const time = Date.parse(review.createdAt);
      return Number.isFinite(time) && time >= cutoff && time <= now;
    })
    .sort((a, b) => Date.parse(b.review.createdAt) - Date.parse(a.review.createdAt) || descending(a.review.id, b.review.id));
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
export function mapHighlights(now = Date.now(), followingReviews: Entry[] = []): StoredHighlight[] {
  const byPlace = new Map<string, Entry>();
  // One NEW per place: its most recently written review (newReviews' order).
  for (const entry of newReviews(followingReviews, now))
    if (!byPlace.has(entry.place.id)) byPlace.set(entry.place.id, entry);
  const fresh: StoredHighlight[] = [...byPlace.values()].map((latest) =>
    ({ kind: "new", place: latest.place, reviewId: latest.review.id, reviewCreatedAt: latest.review.createdAt }));

  // Opening dates are relative so the demo always has fresh openings.
  const opened = (id: string, daysAgo: number) => ({
    kind: "open" as const,
    place: place(id),
    openedOn: new Date(now - daysAgo * DAY).toISOString().slice(0, 10),
  });
  // OPEN: latest opening first; HOT: most saves first; ties by place ID descending.
  const openings = [opened("p9", 4), opened("p10", 9), opened("p13", 2), opened("p15", 10)]
    .filter((item) => isOpenNow(item.openedOn, now))
    .sort((a, b) => descending(a.openedOn, b.openedOn) || descending(a.place.id, b.place.id));
  const trending = [
    { kind: "hot" as const, place: place("p11"), weeklySaves: 42 },
    { kind: "hot" as const, place: place("p12"), weeklySaves: 35 },
    { kind: "hot" as const, place: place("p2"), weeklySaves: 28 },
    { kind: "hot" as const, place: place("p5"), weeklySaves: 51 },
  ].sort((a, b) => b.weeklySaves - a.weeklySaves || descending(a.place.id, b.place.id));
  return [...fresh, ...openings, ...trending];
}
