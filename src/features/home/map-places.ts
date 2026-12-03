import { containsPosition, type MapArea } from "@/features/places/map-area";
import type { MapHighlight } from "@/lib/data/types";
import type { Place, PlaceDetail, ReviewFeedEntry } from "@/lib/api/types";

/** Why a place is on the home map, strongest signal first. */
export type MapReason =
  | { kind: "search"; query: string }
  | { kind: "review"; entries: ReviewFeedEntry[] }
  | { kind: "trending"; weeklySaves: number; rank: number; rankScope: string }
  | { kind: "opened"; openedAt: string }
  | { kind: "saved" };

export type MapReasonKind = MapReason["kind"];

// In search mode the keyword match leads. Otherwise activity from people I
// follow beats editorial signals; a plain save by someone I follow is the
// baseline pin.
export const REASON_PRIORITY: MapReasonKind[] = ["search", "review", "trending", "opened", "saved"];

export const REASON_BADGE: Partial<Record<MapReasonKind, string>> = {
  review: "NEW",
  trending: "HOT",
  opened: "OPEN",
};

/** A following review this recent makes a place NEW. */
export const RECENT_DAYS = 7;
/** A place opened this recently is OPEN. */
export const OPENED_DAYS = 30;

export type HomeMapFilter = "all" | "review" | "trending" | "opened";

const FILTER_PARAM: Record<string, HomeMapFilter> = { new: "review", hot: "trending", open: "opened" };

export function parseHomeMapFilter(value: string | null): HomeMapFilter {
  return FILTER_PARAM[value ?? ""] ?? "all";
}

export function homeMapFilterParam(filter: HomeMapFilter): string | null {
  return Object.entries(FILTER_PARAM).find(([, value]) => value === filter)?.[0] ?? null;
}

/** Following reviews from the last RECENT_DAYS, newest first. */
/**
 * NEW: reviews first written in the last 7 days by profiles I follow
 * (policy: an edit does not renew it), newest change first.
 */
export function recentReviews(entries: ReviewFeedEntry[], now: number): ReviewFeedEntry[] {
  const cutoff = now - RECENT_DAYS * 86_400_000;
  return entries
    .filter(({ record }) => {
      const time = Date.parse(record.writtenAt);
      return Number.isFinite(time) && time >= cutoff && time <= now;
    })
    .sort((a, b) => Date.parse(b.record.updatedAt) - Date.parse(a.record.updatedAt));
}

/** Reasons for a place the map knows nothing special about. */
export const DEFAULT_REASONS: MapReason[] = [{ kind: "saved" }];

/** Most pins drawn at once; the strongest reasons win. */
export const MAX_PINS = 60;

export type HomeMapPlaces = {
  /** Places to draw for the current filter, in card order (capped). */
  places: Place[];
  /** Places matching the filter that the cap left off the map. */
  hidden: number;
  /** Every known place regardless of the filter. */
  all: Place[];
  /** Reasons per place id, sorted by REASON_PRIORITY. */
  reasons: Map<string, MapReason[]>;
  /** The strongest reason for a place (what its pin badge and card lead with). */
  primary: (id: string) => MapReason | undefined;
  counts: Record<HomeMapFilter, number>;
};

// The home map shows places people I follow saved in the visible area plus
// highlighted places (new following reviews, trending, newly opened) inside
// it. Counts describe that area; only the strongest MAX_PINS are drawn.
// `keep` (the selected or open place) is always drawn.
export function buildHomeMap(
  areaPlaces: Place[],
  reviews: ReviewFeedEntry[],
  highlights: MapHighlight[],
  filter: HomeMapFilter,
  now: number,
  { area, keep = [], maxPins = MAX_PINS }: { area?: MapArea; keep?: (string | undefined)[]; maxPins?: number } = {},
): HomeMapPlaces {
  const byId = new Map<string, Place>();
  const reasons = new Map<string, MapReason[]>();
  const add = (place: Place, reason: MapReason) => {
    if (!byId.has(place.id)) byId.set(place.id, place);
    const list = reasons.get(place.id) ?? [];
    if (!list.some((item) => item.kind === reason.kind)) list.push(reason);
    reasons.set(place.id, list);
  };

  const reviewsByPlace = new Map<string, ReviewFeedEntry[]>();
  for (const entry of reviews) {
    reviewsByPlace.set(entry.place.id, [...(reviewsByPlace.get(entry.place.id) ?? []), entry]);
  }
  for (const entries of reviewsByPlace.values()) add(entries[0].place, { kind: "review", entries });

  const openedCutoff = now - OPENED_DAYS * 86_400_000;
  for (const highlight of highlights) {
    if (highlight.kind === "opened") {
      if (Date.parse(highlight.openedAt) >= openedCutoff) add(highlight.place, { kind: "opened", openedAt: highlight.openedAt });
    } else {
      const { weeklySaves, rank, rankScope } = highlight;
      add(highlight.place, { kind: "trending", weeklySaves, rank, rankScope });
    }
  }
  for (const place of areaPlaces) add(place, { kind: "saved" });
  for (const place of byId.values()) if (place.savedByFollowing) add(place, { kind: "saved" });
  for (const list of reasons.values()) list.sort((a, b) => REASON_PRIORITY.indexOf(a.kind) - REASON_PRIORITY.indexOf(b.kind));

  const kept = new Set(keep.filter(Boolean));
  // Before the first area loads, everything counts (so the map can fit it).
  const inArea = (place: Place) => !area || kept.has(place.id) || containsPosition(area, place.position);
  const all = [...byId.values()]
    .filter(inArea)
    .sort((a, b) => compareReasons(reasons.get(a.id)![0], reasons.get(b.id)![0]));
  const has = (kind: MapReasonKind) => (place: Place) => reasons.get(place.id)!.some((reason) => reason.kind === kind);
  const counts: Record<HomeMapFilter, number> = {
    all: all.length,
    review: all.filter(has("review")).length,
    trending: all.filter(has("trending")).length,
    opened: all.filter(has("opened")).length,
  };
  const matching = filter === "all" ? all : all.filter(has(filter));
  const places = matching.slice(0, maxPins);
  for (const place of matching.slice(maxPins)) if (kept.has(place.id)) places.push(place);
  const primary = (id: string) => reasons.get(id)?.[0];
  return { places, hidden: matching.length - places.length, all, reasons, primary, counts };
}

function compareReasons(a: MapReason, b: MapReason) {
  const byKind = REASON_PRIORITY.indexOf(a.kind) - REASON_PRIORITY.indexOf(b.kind);
  if (byKind) return byKind;
  if (a.kind === "review" && b.kind === "review")
    return Date.parse(b.entries[0].record.updatedAt) - Date.parse(a.entries[0].record.updatedAt);
  if (a.kind === "trending" && b.kind === "trending") return b.weeklySaves - a.weeklySaves;
  if (a.kind === "opened" && b.kind === "opened") return Date.parse(b.openedAt) - Date.parse(a.openedAt);
  return 0;
}

/**
 * Reasons for a search result: the match first, then any curated reason
 * (NEW/HOT/OPEN) as secondary chips. "Saved by people I follow" is left out;
 * it says nothing extra next to a search match.
 */
export function searchReasons(query: string, curated: MapReason[] | undefined): MapReason[] {
  return [{ kind: "search", query }, ...(curated ?? []).filter((reason) => reason.kind !== "saved")];
}

/** A map summary for a place opened by link before it appears on the map. */
export function summaryFromDetail(detail: PlaceDetail): Place {
  const { id, name, address, position, primaryType, businessStatus, photo } = detail.place;
  return {
    id, name, address, position, primaryType, businessStatus, photo,
    savedByMe: detail.myRecord?.saved ?? false,
    savedByFollowing: false,
    savedMemberCount: detail.savedMemberCount,
  };
}

/** Straight-line distance in metres. */
export function distanceMeters(from: Place["position"], to: Place["position"]) {
  const rad = Math.PI / 180;
  const dLat = (to.latitude - from.latitude) * rad;
  const dLng = (to.longitude - from.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(from.latitude * rad) * Math.cos(to.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export function formatDistance(meters: number) {
  return meters < 1000 ? `${Math.round(meters / 10) * 10}m` : `${(meters / 1000).toFixed(1)}km`;
}

/** Calendar days in the viewer's time zone: yesterday evening is "어제". */
export function relativeDays(iso: string, now: number) {
  const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(now) - startOfDay(Date.parse(iso))) / 86_400_000);
  return days <= 0 ? "오늘" : days === 1 ? "어제" : `${days}일 전`;
}

/** `at=lat,lng` in a home map link; invalid values are ignored. */
export function parseCenter(value: string | null): Place["position"] | undefined {
  const [latitude, longitude] = (value ?? "").split(",").map(Number);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { latitude, longitude };
}

/** The home map opened around a position (place detail, place feed). */
export function nearbyMapHref({ latitude, longitude }: Place["position"]) {
  return `/?view=map&at=${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}

