import assert from "node:assert/strict";
import test from "node:test";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { places } from "../src/lib/data/places";
import { records } from "../src/lib/data/records";
import { accounts } from "../src/lib/data/accounts";
import { DataError } from "../src/lib/data/errors";
import { recommendationCopy } from "../src/features/explore/curation";

// Explore's sources (API: 회원 탐색 장소 조회): recommendations from
// /discovery/places, a category's places from /places?categoryCode.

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

test("a category's places come a page at a time, saved ones included", async () => {
  useEngine();
  await accounts.session();
  await records.update("p1", { saved: true });
  const first = await places.inCategory("cafe");
  assert.ok(first.items.length > 0);
  assert.ok(first.items.every((place) => place.primaryType.code === "cafe"));
  assert.ok(first.items.some((place) => place.id === "p1" && place.savedByMe), "my saved places stay in the category, marked");
  assert.deepEqual((await places.inCategory("unknown")).items, []);
  setMockEngine(undefined);
});

test("recommendations leave my saved places out; the copy follows who is looking", async () => {
  useEngine();
  await accounts.session();
  const before = await places.recommended();
  const [first] = before.items;
  assert.ok(first && !first.savedByMe);
  await records.update(first.id, { saved: true });
  assert.ok(!(await places.recommended()).items.some(({ id }) => id === first.id));
  assert.notEqual(recommendationCopy(true).title, recommendationCopy(false).title);
  setMockEngine(undefined);
});

test("one place's record is read on its own: none yet answers the defaults; a missing place is 404", async () => {
  useEngine();
  await accounts.session();
  const none = await records.get("p14");
  assert.deepEqual({ ...none, placeId: undefined }, {
    placeId: undefined, saved: false, savedPlaceIconCode: null, memo: null, visitStatus: null, visibility: "public", representativeRecord: null,
  });
  assert.equal((await places.get("p14")).myRecord?.visibility, null, "the detail has none (myRecord: null)");
  await assert.rejects(records.get("no-such-place"), (error: unknown) => error instanceof DataError && error.kind === "notFound");
  await records.update("p14", { visitStatus: "wantToGo" });
  assert.equal((await records.get("p14")).visitStatus, "wantToGo");
  setMockEngine(undefined);
});

test("a NEW pin's review is read by its id; the place's detail counts friends like their lists", async () => {
  useEngine();
  await accounts.session();
  const [listed] = (await records.friendsReviews("p1")).items;
  const one = await records.review(listed.id);
  assert.equal(one.id, listed.id);
  assert.equal(one.version, listed.version);
  const detail = await places.get("p1");
  assert.equal(detail.following?.reviews, (await records.friendsReviews("p1")).items.length);
  assert.equal(detail.following?.savedProfiles, (await places.savers("p1")).items.length);
  setMockEngine(undefined);
});
