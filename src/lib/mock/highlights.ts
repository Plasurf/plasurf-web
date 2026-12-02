import type { Place } from "../api/types";
import { places } from "./catalog";

// Local editorial highlights for the home map. The contract has no
// "new place" or "trending" data yet; see discoverySource.highlights.
export type MapHighlight =
  | { kind: "opened"; place: Place; openedAt: string }
  | { kind: "trending"; place: Place; weeklySaves: number; rank: number; rankScope: string };

const DAY = 86_400_000;
const place = (id: string) => places.find((p) => p.id === id)!;

export function mapHighlights(now = Date.now()): MapHighlight[] {
  // Opening dates are relative so the demo always has fresh openings.
  const opened = (id: string, daysAgo: number): MapHighlight => ({
    kind: "opened",
    place: place(id),
    openedAt: new Date(now - daysAgo * DAY).toISOString(),
  });
  return [
    opened("p9", 4),
    opened("p10", 9),
    opened("p13", 2),
    { kind: "trending", place: place("p11"), weeklySaves: 42, rank: 1, rankScope: "성수 음식점" },
    { kind: "trending", place: place("p12"), weeklySaves: 35, rank: 1, rankScope: "성수 공원" },
    { kind: "trending", place: place("p2"), weeklySaves: 28, rank: 2, rankScope: "성수 카페" },
    { kind: "trending", place: place("p5"), weeklySaves: 51, rank: 2, rankScope: "성수 공원" },
  ];
}
