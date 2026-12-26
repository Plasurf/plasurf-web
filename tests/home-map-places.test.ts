import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHomeMap,
  formatDistance,
  homeMapFilterParam,
  nearbyMapHref,
  parseCenter,
  parseHomeMapFilter,
  relativeDays,
  selectionEnds,
  summaryFromDetail,
} from "../src/features/home/map-places";
import { keepPreviousInScope } from "../src/shared/query/account";
import type { MapArea } from "../src/features/places/map-area";
import { feed, friends, places } from "../src/lib/mock/data";
import { isOpenNow, mapHighlights as storeHighlights, newReviews } from "../src/lib/mock/highlights";
import { seedTime } from "../src/lib/mock/seed-time";
import { savedByProfile } from "../src/lib/mock/suggestions";
import { publicFields, type StoredPlace } from "../src/lib/mock/store/model";
import { toHighlight, toPlace } from "../src/lib/api/convert";
import type * as Api from "../src/lib/api/contract";
import type { PlaceDetail } from "../src/lib/data/types";

// Seed times follow today (seed-time.ts); so does this moment.
const now = Date.parse(seedTime("2026-12-02T09:00:00Z"));
const stored = (id: string) => places.find((p) => p.id === id)!;
// The seed as the demo profile (following the friends) sees it, in the screens' types.
const summary = (p: StoredPlace): Api.PlaceSummary => ({
  ...publicFields(p),
  viewer: { savedByMe: false, savedByFollowing: friends.some(({ id }) => savedByProfile(id, p.id)), savedProfileCount: p.savedProfileCount, visitStatus: null },
});
const place = (id: string) => toPlace(summary(stored(id)));
const entries = feed.map((review) => ({ place: stored(review.placeId), review }));
const mapHighlights = (at: number, reviews: typeof entries) =>
  storeHighlights(at, reviews).map((item) => toHighlight({ ...item, place: summary(item.place) }));

test("NEW reviews keep the last seven days, newest first", () => {
  const recent = newReviews(entries, now);
  assert.deepEqual(recent.map(({ review }) => review.id), ["r8", "r1", "r2", "r3", "r5", "r6"]);
});

test("NEW reviews skip future and unparseable dates", () => {
  const future = { ...entries[0], review: { ...entries[0].review, id: "future", createdAt: seedTime("2026-12-03T00:00:00Z") } };
  const invalid = { ...entries[0], review: { ...entries[0].review, id: "invalid", createdAt: "not a date" } };
  const ids = newReviews([future, invalid, ...entries], now).map(({ review }) => review.id);
  assert.ok(!ids.includes("future") && !ids.includes("invalid"));
});

test("NEW counts from when a review was first written; an edit does not renew it", () => {
  const edited = { ...entries[0], review: { ...entries[0].review, id: "edited", createdAt: seedTime("2026-11-01T00:00:00Z"), updatedAt: seedTime("2026-11-29T00:00:00Z") } };
  assert.ok(!newReviews([edited], now).some(({ review }) => review.id === "edited"));
});

test("reasons follow priority and places are ordered by their strongest reason", () => {
  const map = buildHomeMap([place("p2"), place("p6")], mapHighlights(now, entries), "all");
  // p5 has a new review and is trending: the review wins, HOT stays as a secondary reason.
  assert.deepEqual(map.reasons.get("p5")!.map((r) => r.kind), ["review", "trending", "saved"]);
  // p2 is saved by people I follow and trending: HOT leads.
  assert.deepEqual(map.reasons.get("p2")!.map((r) => r.kind), ["trending", "saved"]);
  assert.deepEqual(map.reasons.get("p6")!.map((r) => r.kind), ["saved"]);
  const kinds = map.places.map((p) => map.reasons.get(p.id)![0].kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => ["review", "trending", "opened", "saved"].indexOf(a) - ["review", "trending", "opened", "saved"].indexOf(b)));
  assert.equal(map.places[0].id, "p7");
  const review = map.reasons.get("p3")![0];
  assert.ok(review.kind === "review" && review.reviewCreatedAt);
});

test("filters keep places with that reason and counts cover every filter", () => {
  const opened = buildHomeMap([], mapHighlights(now, entries), "opened");
  assert.deepEqual(opened.places.map((p) => p.id), ["p13", "p9", "p10", "p15"]);
  assert.deepEqual(opened.counts, { all: 11, review: 4, trending: 4, opened: 4 });
  assert.equal(opened.all.length, 11);
  // OPEN lasts 30 days from the opening date.
  const day = 86_400_000;
  assert.equal(isOpenNow(new Date(now - 29 * day).toISOString(), now), true);
  assert.equal(isOpenNow(new Date(now - 31 * day).toISOString(), now), false, "openings older than 30 days drop off");
  assert.equal(isOpenNow(new Date(now + day).toISOString(), now), false);
});

test("an area keeps highlights inside it, counts describe it, and the cap keeps the strongest", () => {
  const area = { bounds: { south: 37.544, west: 127.04, north: 37.55, east: 127.05 }, center: { latitude: 37.547, longitude: 127.045 } };
  const inside = buildHomeMap([], mapHighlights(now, entries), "all", { area });
  assert.ok(inside.all.every(({ position: p }) => p.latitude >= 37.544 && p.latitude <= 37.55 && p.longitude >= 127.04 && p.longitude <= 127.05));
  assert.ok(!inside.all.some((p) => p.id === "p11"), "trending p11 lies south of the area");
  assert.equal(inside.counts.all, inside.all.length);

  const capped = buildHomeMap([], mapHighlights(now, entries), "all", { maxPins: 3 });
  assert.equal(capped.places.length, 3);
  assert.equal(capped.hidden, capped.counts.all - 3);
  assert.deepEqual(capped.places.map((p) => capped.reasons.get(p.id)![0].kind), ["review", "review", "review"]);

  const kept = buildHomeMap([], mapHighlights(now, entries), "all", { area, maxPins: 3, keep: ["p11"] });
  assert.ok(kept.places.some((p) => p.id === "p11"), "the selected place stays drawn outside the area and cap");
});

test("filter parameter round-trips and falls back to all", () => {
  for (const filter of ["all", "review", "trending", "opened"] as const)
    assert.equal(parseHomeMapFilter(homeMapFilterParam(filter)), filter);
  assert.equal(parseHomeMapFilter("bogus"), "all");
  assert.equal(parseHomeMapFilter(null), "all");
});

test("distance and relative day labels", () => {
  assert.equal(formatDistance(347), "350m");
  assert.equal(formatDistance(1520), "1.5km");
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const noon = at(2, 12);
  assert.equal(relativeDays(new Date(at(2, 1)).toISOString(), noon), "오늘");
  assert.equal(relativeDays(new Date(at(1, 23)).toISOString(), noon), "어제", "late last night is yesterday");
  assert.equal(relativeDays(new Date(at(1, 23)).toISOString(), at(2, 8)), "어제", "even within 24 hours");
  assert.equal(relativeDays(new Date(new Date(2026, 10, 28, 9).getTime()).toISOString(), noon), "4일 전");
});

test("a linked place detail becomes a map summary", () => {
  const p = places[0];
  const detail = {
    place: { ...p, locationDetail: null, additionalTypes: [], tags: [] },
    savedMemberCount: 9,
    myRecord: { saved: true },
  } as unknown as PlaceDetail;
  const summary = summaryFromDetail(detail);
  assert.equal(summary.id, p.id);
  assert.equal(summary.savedByMe, true);
  assert.equal(summary.savedMemberCount, 9);
});

test("home map links: nearby round-trips its centre", () => {
  const href = nearbyMapHref({ latitude: 37.54981234, longitude: 127.0452 });
  assert.equal(href, "/?view=map&at=37.54981,127.04520");
  assert.deepEqual(parseCenter(new URL(href, "http://x").searchParams.get("at")), { latitude: 37.54981, longitude: 127.0452 });
  assert.equal(parseCenter("abc"), undefined);
  assert.equal(parseCenter("91,10"), undefined);
  assert.equal(parseCenter(null), undefined);
});

// An area around one place's position, or one that leaves it out.
const around = ({ latitude, longitude }: { latitude: number; longitude: number }, d = 0.01): MapArea => ({
  bounds: { south: latitude - d, west: longitude - d, north: latitude + d, east: longitude + d },
  center: { latitude, longitude },
});
const awayFrom = ({ latitude, longitude }: { latitude: number; longitude: number }): MapArea =>
  around({ latitude: latitude + 1, longitude });

test("the selected place stays listed off screen but is not counted there", () => {
  const p2 = place("p2");
  const area = awayFrom(p2.position);
  const map = buildHomeMap([p2], [], "all", { area, keep: ["p2"] });
  assert.ok(map.all.some(({ id }) => id === "p2"), "listed for its card while the new area loads");
  assert.equal(map.counts.all, 0);
  assert.equal(buildHomeMap([p2], [], "all", { area: around(p2.position), keep: ["p2"] }).counts.all, 1);
});

test("a finished load keeps a selection on screen that fits the filter", () => {
  const p2 = place("p2");
  const area = around(p2.position);
  const map = buildHomeMap([p2], [], "all", { area, keep: ["p2"] });
  assert.equal(selectionEnds("p2", map, { area, filter: "all", truncated: false }), false);
});

test("a finished load ends a selection that left the screen", () => {
  const p2 = place("p2");
  const area = awayFrom(p2.position);
  const map = buildHomeMap([p2], [], "all", { area, keep: ["p2"] });
  assert.equal(selectionEnds("p2", map, { area, filter: "all", truncated: false }), true);
});

test("a finished load ends a selection that no longer fits the filter", () => {
  const p2 = place("p2");
  const area = around(p2.position);
  // Only a plain save now: not NEW any more.
  const map = buildHomeMap([p2], [], "review", { area, keep: ["p2"] });
  assert.equal(selectionEnds("p2", map, { area, filter: "review", truncated: false }), true);
});

test("a place missing from the results: kept only while capped results may have left it out on screen", () => {
  const p2 = place("p2");
  const area = around(p2.position);
  const empty = buildHomeMap([], [], "all", { area, keep: ["p2"] });
  assert.equal(selectionEnds("p2", empty, { area, filter: "all", truncated: true, lastPosition: p2.position }), false);
  assert.equal(selectionEnds("p2", empty, { area, filter: "all", truncated: false, lastPosition: p2.position }), true, "uncapped results without it: it no longer fits");
  assert.equal(selectionEnds("p2", empty, { area: awayFrom(p2.position), filter: "all", truncated: true, lastPosition: p2.position }), true, "off screen");
});

test("map placeholders keep only the same profile's previous results", () => {
  const keep = keepPreviousInScope("a1/p1");
  const previous = { items: [] };
  assert.equal(keep(previous, { queryKey: ["account", "a1/p1", "map-highlights", {}] }), previous);
  assert.equal(keep(previous, { queryKey: ["account", "a1/p2", "map-highlights", {}] }), undefined, "another profile");
  assert.equal(keepPreviousInScope(null)(previous, { queryKey: ["account", "a1/p1", "map-highlights", {}] }), undefined, "signed out");
  assert.equal(keep(previous, undefined), undefined);
});
