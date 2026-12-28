import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { api, ok } from "../src/lib/api/client";
import { places } from "../src/lib/data/places";
import { records, reviewVersion } from "../src/lib/data/records";
import { DataError } from "../src/lib/data/errors";
import "../src/lib/data/mock";

// Places and my records through the member API contract (fake server).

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

const kindOf = (kind: DataError["kind"], code?: string) => (error: unknown) =>
  error instanceof DataError && error.kind === kind && (!code || error.code === code);

test("a guest gets public place information only", async () => {
  const engine = useEngine();
  engine.logout();
  const detail = await places.get("p1");
  assert.equal(detail.myRecord, null);
  assert.equal(detail.savedMemberCount, null);
  assert.ok(detail.place.description, "the introduction comes with the place");
  const [found] = (await places.search("오후")).items;
  assert.deepEqual([found.savedByMe, found.savedMemberCount], [false, null]);
  await assert.rejects(places.followingInArea({
    bounds: { south: 37, west: 126, north: 38, east: 128 }, center: { latitude: 37.5, longitude: 127 }, limit: 50,
  }), kindOf("unauthenticated"));
  setMockEngine(undefined);
});

test("a member without a record gets an empty one; statuses map to the domain names", async () => {
  useEngine();
  const detail = await places.get("p13");
  assert.equal(detail.myRecord?.visibility, null);
  assert.equal(detail.myRecord?.representativeRecord, null);
  const [suspended] = (await places.search("뚝섬 피크닉")).items;
  assert.equal(suspended.businessStatus, "suspended");
  setMockEngine(undefined);
});

test("listed places carry both addresses and the area for their one-line address", async () => {
  useEngine();
  const [lotOnly] = (await places.search("북촌 한옥")).items;
  assert.deepEqual([lotOnly.address, lotOnly.lotAddress, lotOnly.region?.eupmyeondong], [null, "서울특별시 종로구 삼청동 35-1", "삼청동"]);
  const [nothing] = (await places.search("탑동 바다")).items;
  assert.deepEqual([nothing.address, nothing.lotAddress, nothing.region], [null, null, null]);
  const detail = await places.get("p18");
  assert.equal(detail.place.lotAddress, "서울특별시 강남구 신사동 535-12");
  assert.match(detail.place.locationDetail ?? "", /\n/, "방문 안내 keeps its line breaks");
  setMockEngine(undefined);
});

test("a review change names the review it is based on", async () => {
  useEngine();
  const written = await records.update("p4", { representativeRecord: { review: "처음 쓴 리뷰" }, expectedReview: null });
  const first = written.representativeRecord!;
  assert.equal(first.version, "1");

  const edited = (await records.update("p4", { representativeRecord: { rating: 4 }, expectedReview: reviewVersion(first) })).representativeRecord!;
  assert.equal(edited.id, first.id);
  assert.equal(edited.version, "2");

  // Based on the old version: someone changed it meanwhile.
  await assert.rejects(records.update("p4", { representativeRecord: { rating: 5 }, expectedReview: reviewVersion(first) }),
    kindOf("conflict", "REVIEW_CHANGED"));
  // A "new" review where one exists is a conflict too.
  await assert.rejects(records.update("p4", { representativeRecord: { rating: 5 }, expectedReview: null }),
    kindOf("conflict", "REVIEW_CHANGED"));
  // Leaving the base out is a malformed request.
  await assert.rejects(records.update("p4", { representativeRecord: { rating: 5 } }), kindOf("invalid", "VALIDATION_FAILED"));

  const deleted = await records.update("p4", { representativeRecord: null, expectedReview: reviewVersion(edited) });
  assert.equal(deleted.representativeRecord, null);
  // Saving and memo need no base.
  assert.equal((await records.update("p4", { memo: "창가 자리" })).memo, "창가 자리");
  setMockEngine(undefined);
});

test("my records follow every page; the API pages them", async () => {
  useEngine();
  await records.update("p1", { saved: true });
  await records.update("p2", { saved: true });
  const all = await records.mine("saved");
  assert.ok(all.items.length >= 2);
  assert.equal(all.items.every(({ record }) => record.saved), true);

  const first = await ok(api.GET("/me/place-records", { params: { query: { view: "saved", limit: 1 } } }));
  assert.equal(first.items.length, 1);
  assert.ok(first.nextCursor);
  const second = await ok(api.GET("/me/place-records", { params: { query: { view: "saved", limit: 1, cursor: first.nextCursor! } } }));
  assert.notEqual(second.items[0].place.id, first.items[0].place.id);
  await assert.rejects(ok(api.GET("/me/place-records", { params: { query: { view: "saved", cursor: "nope" } } })),
    kindOf("invalid", "INVALID_CURSOR"));
  setMockEngine(undefined);
});

test("map requests are validated like the API", async () => {
  useEngine();
  await assert.rejects(ok(api.GET("/places/map", { params: { query: { south: 38, west: 126, north: 37, east: 128 } } })),
    kindOf("invalid", "VALIDATION_FAILED"));
  await assert.rejects(ok(api.GET("/places/map", { params: { query: { south: 37, west: 126, north: 38, east: 128, limit: 201 } } })),
    kindOf("invalid", "VALIDATION_FAILED"));
  const result = await places.searchArea({
    bounds: { south: 37, west: 126, north: 38, east: 128 }, center: { latitude: 37.54, longitude: 127.04 }, limit: 3,
  }, "");
  assert.equal(result.items.length, 3);
  assert.equal(result.truncated, true);
  setMockEngine(undefined);
});

test("friends' reviews and savers come with displayable profile photos", async () => {
  useEngine();
  const savers = await places.savers("p1");
  const withPhoto = savers.items.find(({ photo }) => photo);
  assert.ok(withPhoto, "a saver with a photo");
  assert.match(withPhoto!.photo!.url, /^\/images\//);
  const reviews = await records.friendsReviews("p1");
  assert.ok(reviews.items.every(({ writtenAt, author }) => writtenAt && author.username));
  setMockEngine(undefined);
});
