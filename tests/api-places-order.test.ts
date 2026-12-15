import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { api, ok } from "../src/lib/api/client";
import { places as catalog } from "../src/lib/mock/data";
import { records } from "../src/lib/data/records";
import { DataError } from "../src/lib/data/errors";
import "../src/lib/data/mock";

// Orders, filters and check order of places and my records (API: 장소·기록, #20).

function useEngine() {
  const data = new Map<string, string>();
  const engine = new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
  engine.setLatency(0);
  setMockEngine(engine);
  forgetAccess();
  return engine;
}

const fails = (kind: DataError["kind"], code: string) => (error: unknown) =>
  error instanceof DataError && error.kind === kind && error.code === code;

const seoul = { south: 37.5, west: 126.9, north: 37.6, east: 127.1 };
const at = (id: string) => catalog.find((place) => place.id === id)!.position;

const patch = (placeId: string, body: object) =>
  ok(api.PATCH("/me/place-records/{placeId}", { params: { path: { placeId } }, body: body as never }));

test("my records: saved by when they were saved, the rest by the record's last change; q ignores case", async () => {
  const engine = useEngine();
  // Seed saves have no time; start both over.
  await records.update("p1", { saved: false });
  await records.update("p2", { saved: false });
  await records.update("p1", { saved: true });
  engine.shiftClock(1);
  await records.update("p2", { saved: true });
  engine.shiftClock(1);
  await records.update("p1", { memo: "다시 볼 곳" });

  const saved = await ok(api.GET("/me/place-records", { params: { query: { view: "saved" } } }));
  assert.deepEqual(saved.items.slice(0, 2).map(({ place }) => place.id), ["p2", "p1"], "a memo does not move a save");
  const all = await ok(api.GET("/me/place-records", { params: { query: { view: "all" } } }));
  assert.deepEqual(all.items.slice(0, 2).map(({ place }) => place.id), ["p1", "p2"]);
  const found = await ok(api.GET("/me/place-records", { params: { query: { view: "all", q: "  파운드 " } } }));
  assert.deepEqual(found.items.map(({ place }) => place.id), ["p2"]);
  setMockEngine(undefined);
});

test("record changes check the body, the place, the review version, the result, then images", async () => {
  useEngine();
  // The body comes first, even for a place that does not exist.
  await assert.rejects(patch("missing", {}), fails("invalid", "VALIDATION_FAILED"));
  await assert.rejects(patch("missing", { note: "x" }), fails("invalid", "VALIDATION_FAILED"));
  await assert.rejects(patch("missing", { visibility: "friends" }), fails("invalid", "VALIDATION_FAILED"));
  await assert.rejects(patch("missing", { memo: "가".repeat(501) }), fails("invalid", "VALIDATION_FAILED"));
  await assert.rejects(patch("missing", { representativeReview: { rating: 4 } }), fails("invalid", "VALIDATION_FAILED"),
    "a review change needs the review it is based on");
  await assert.rejects(patch("missing", { memo: "메모" }), fails("notFound", "NOT_FOUND"));

  // An unknown icon is a bad value; a known one needs the place saved after the change.
  await assert.rejects(patch("p4", { saved: true, savedPlaceIconCode: "rocket" }), fails("invalid", "VALIDATION_FAILED"));
  await assert.rejects(patch("p4", { savedPlaceIconCode: "heart" }), fails("invalid", "VALIDATION_FAILED"));
  assert.equal((await patch("p4", { saved: true, savedPlaceIconCode: "heart" })).savedPlaceIconCode, "heart");

  // A new review: empty is REVIEW_EMPTY before images are looked at; then a missing image is 400.
  await assert.rejects(patch("p4", { expectedReview: null, representativeReview: { photoIds: [] } }), fails("invalid", "REVIEW_EMPTY"));
  await assert.rejects(
    patch("p4", { memo: "같이 바뀌면 안 돼요", expectedReview: null, representativeReview: { rating: 4, photoIds: ["missing-image"] } }),
    fails("invalid", "VALIDATION_FAILED"),
  );
  assert.equal((await records.get("p4")).memo, null, "a failed change changes nothing");

  // A stale review is REVIEW_CHANGED before the result is checked.
  const written = await patch("p4", { expectedReview: null, representativeReview: { rating: 4 } });
  const review = written.representativeReview!;
  await assert.rejects(
    patch("p4", { expectedReview: { id: review.id, version: "0" }, representativeReview: { rating: 7 } }),
    fails("invalid", "VALIDATION_FAILED"),
    "a rating out of range is the body's",
  );
  await assert.rejects(
    patch("p4", { expectedReview: { id: review.id, version: "0" }, representativeReview: { photoIds: ["missing-image"] } }),
    fails("conflict", "REVIEW_CHANGED"),
  );
  setMockEngine(undefined);
});

test("place search: exact name, then prefix, then the rest, each in code point order", async () => {
  useEngine();
  const ids = async (q: { q?: string; categoryCode?: string }) =>
    (await ok(api.GET("/places", { params: { query: q } }))).items.map(({ id }) => id);
  assert.deepEqual(await ids({ q: "서울" }), ["p5", "p2"]);
  assert.deepEqual(await ids({ q: "성수" }), ["p9", "p3"]);
  assert.deepEqual(await ids({ categoryCode: "cafe" }), ["p15", "p9", "p1", "p6", "p2"]);
  assert.deepEqual(await ids({ categoryCode: "" }), [], "an empty category is a code no place has");
  setMockEngine(undefined);
});

test("map: nearest first with longitude scaled by latitude; the category narrows before the limit", async () => {
  useEngine();
  const center = at("p1");
  const area = (query: Record<string, string | number>) =>
    ok(api.GET("/places/map", { params: { query: { ...seoul, centerLatitude: center.latitude, centerLongitude: center.longitude, ...query } } }));
  const ids = (await area({})).items.map(({ id }) => id);
  // p11 is nearer on raw degrees, p10 once longitude is scaled.
  assert.ok(ids.indexOf("p10") < ids.indexOf("p11"));
  const parks = await area({ categoryCode: "park", limit: 1 });
  assert.deepEqual(parks.items.map(({ id }) => id), ["p5"]);
  assert.equal(parks.truncated, true);

  const scale = Math.cos((center.latitude * Math.PI) / 180);
  const distance = (id: string) =>
    ((at(id).longitude - center.longitude) * scale) ** 2 + (at(id).latitude - center.latitude) ** 2;
  const following = (await area({ scope: "following" })).items.map(({ id }) => id);
  assert.ok(following.length > 1);
  assert.deepEqual(following, [...following].sort((a, b) => distance(a) - distance(b)));
  const named = (await area({ scope: "following", q: "성수" })).items;
  assert.ok(named.every(({ name }) => name.includes("성수")));
  setMockEngine(undefined);
});

test("highlights: NEW by when first written, OPEN by opening date, HOT by weekly saves", async () => {
  const engine = useEngine();
  engine.shiftClock((Date.parse("2026-12-01T00:00:00Z") - Date.now()) / 86_400_000);
  const { items } = await ok(api.GET("/discovery/map-highlights", { params: { query: { south: -90, west: -180, north: 90, east: 180 } } }));
  const fresh = items.filter((item) => item.kind === "new");
  const written = fresh.map((item) => item.kind === "new" ? item.reviewCreatedAt : "");
  assert.ok(fresh.length > 1);
  assert.deepEqual(written, [...written].sort().reverse());
  assert.deepEqual(items.filter((item) => item.kind === "open").map(({ place }) => place.id), ["p13", "p9", "p10", "p15"]);
  assert.deepEqual(items.filter((item) => item.kind === "hot").map(({ place }) => place.id), ["p5", "p11", "p12", "p2"]);
  assert.deepEqual([...new Set(items.map(({ kind }) => kind))], ["new", "open", "hot"]);
  setMockEngine(undefined);
});

test("a review the viewer may not read: 404 by ID, an empty list by author", async () => {
  const engine = useEngine();
  const byAuthor = () =>
    ok(api.GET("/places/{placeId}/representative-reviews", { params: { path: { placeId: "p5" }, query: { profileId: "friend-3" } } }));
  const [review] = (await byAuthor()).items;
  assert.ok(review);
  const byId = () => ok(api.GET("/representative-reviews/{reviewId}", { params: { path: { reviewId: review.id } } }));
  assert.equal((await byId()).id, review.id);
  engine.setBlocked("friend-3", true);
  await assert.rejects(byId(), fails("notFound", "NOT_FOUND"));
  assert.deepEqual(await byAuthor(), { items: [], nextCursor: null });
  setMockEngine(undefined);
});
