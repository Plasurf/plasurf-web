import type { NewPost } from "../src/lib/data/types";
import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine, DEMO_CODE } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { records } from "../src/lib/data/records";
import { DataError } from "../src/lib/data/errors";

/** A post written in one attempt (each call is a new attempt). */
function newPost(store: MockEngine, post: Omit<NewPost, "attemptKey">) {
  return store.createPost({ ...post, attemptKey: crypto.randomUUID() }).post;
}

// The Mock panel's scenarios (lib/mock/store/dev.ts).

function setup() {
  const data = new Map<string, string>();
  return new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
}

test("the panel's snapshot stays the same object until the store changes, and changes notify", () => {
  const store = setup();
  let calls = 0;
  const stop = store.subscribe(() => calls++);
  const first = store.devSnapshot();
  assert.equal(store.devSnapshot(), first);
  store.setLatency(1000);
  assert.equal(calls, 1);
  assert.notEqual(store.devSnapshot(), first);
  assert.equal(store.devSnapshot().settings.latency, 1000);
  stop();
});

test("someone follows me: a new follower and notification when public, a request when private", () => {
  const store = setup();
  const before = store.myProfile().followerCount;
  const unread = store.notifications().unreadCount;
  store.receiveFollow();
  assert.equal(store.myProfile().followerCount, before! + 1);
  assert.equal(store.notifications().unreadCount, unread + 1);
  assert.equal(store.notifications().items[0].kind, "followerAdded");

  store.setMyVisibility("private");
  const requests = store.followRequests("received").length;
  store.receiveFollow();
  assert.equal(store.followRequests("received").length, requests + 1);
});

test("the other side answers my follow request", () => {
  const store = setup();
  assert.equal(store.follow("suggested-taeo"), "requested");
  const [request] = store.devSnapshot().sentRequests;
  store.answerMyRequest(request.id, true);
  assert.equal(store.relationship("suggested-taeo").follow, "following");
  assert.equal(store.notifications().items[0].kind, "followRequestApproved");
  assert.equal(store.devSnapshot().sentRequests.length, 0);
});

test("the mailbox shows sent codes, and a code can be expired", () => {
  const store = setup();
  store.startNewSignup();
  assert.equal(store.devSnapshot().session.state, "signupRequired");
  const sent = store.sendSignupCode("new@example.com");
  const [mail] = store.devSnapshot().outbox;
  assert.equal(mail.code, DEMO_CODE);
  assert.equal(mail.status, "유효");
  store.expireSignupCode();
  assert.equal(store.devSnapshot().outbox[0].status, "만료");
  assert.throws(() => store.verifySignupCode(sent.challengeId, DEMO_CODE), { code: "EMAIL_CHALLENGE_UNAVAILABLE" });
});

test("moving the clock ages codes and NEW but keeps me signed in", () => {
  const store = setup();
  const before = store.placeHighlights().items.filter((item) => item.kind === "new").length;
  store.shiftClock(30);
  assert.equal(store.devSnapshot().session.state, "authenticated", "the session is renewed");
  assert.equal(store.placeHighlights().items.filter((item) => item.kind === "new").length, 0);
  store.resetClock();
  assert.equal(store.placeHighlights().items.filter((item) => item.kind === "new").length, before);
});

test("an expired session asks to log in again", () => {
  const store = setup();
  store.expireCurrentSession();
  assert.throws(() => store.myProfile(), { code: "AUTHENTICATION_REQUIRED" });
  store.loginAsDemo();
  assert.equal(store.myProfile().username, "slow.surfer");
});

test("failures: a chosen data function, every call, full storage and photo conversion", async () => {
  const store = setup();
  store.setLatency(0);
  setMockEngine(store);
  try {
    store.setFailure("records.mine", "forbidden");
    await assert.rejects(records.mine("saved"), (error) => error instanceof DataError && error.kind === "forbidden");
    store.setFailure("records.mine", null);
    assert.ok((await records.mine("saved")).items.length > 0);
    store.setFailAll(true);
    await assert.rejects(records.mine("saved"), (error) => error instanceof DataError && error.kind === "unavailable");
    store.clearFailures();
    assert.equal(store.devSnapshot().settings.failAll, false);
  } finally {
    setMockEngine(undefined);
  }
  store.setStorageFull(true);
  assert.throws(() => store.updatePlaceRecord("p1", { memo: "저장 실패" }), { code: "STORAGE_UNAVAILABLE" });
  store.setStorageFull(false);
  store.setPhotoFailure(true);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=", "base64");
  await assert.rejects(store.uploadMedia(new File([png], "a.png", { type: "image/png" })), { code: "IMAGE_CONVERSION_FAILED" });
});

test("operators can restrict my profile and reviews", () => {
  const store = setup();
  store.setRestriction({ kind: "profile" }, true);
  assert.equal(store.myProfile().restricted, true);
  const [review] = store.devSnapshot().myReviews;
  store.setRestriction({ kind: "review", placeId: review.placeId }, true);
  assert.equal(store.devSnapshot().myReviews.find((item) => item.placeId === review.placeId)?.restricted, true);
});

test("the store still opens after a reload with full storage on", () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  new MockEngine(storage).setStorageFull(true);
  const reloaded = new MockEngine(storage);
  assert.equal(reloaded.devSnapshot().settings.storageFull, true);
  assert.throws(() => reloaded.updatePlaceRecord("p1", { memo: "저장 실패" }), { code: "STORAGE_UNAVAILABLE" });
});

test("a change that can't be saved is not kept in memory either", () => {
  const store = setup();
  const following = store.myProfile().followingCount;
  const unread = store.notifications().unreadCount;
  store.setStorageFull(true);
  assert.throws(() => store.setBlocked("suggested-taeo", true), { code: "STORAGE_UNAVAILABLE" });
  assert.throws(() => store.updatePlaceRecord("p1", { memo: "저장 실패" }), { code: "STORAGE_UNAVAILABLE" });
  assert.throws(() => newPost(store, { placeId: "p1", text: "저장 실패", photoIds: [] }), { code: "STORAGE_UNAVAILABLE" });
  const [notice] = store.notifications().items;
  if (notice) assert.throws(() => store.openNotification(notice.id), { code: "STORAGE_UNAVAILABLE" });
  store.setStorageFull(false);
  assert.equal(store.blockedProfiles().length, 0);
  assert.equal(store.myProfile().followingCount, following);
  assert.notEqual(store.placeDetail("p1").myRecord?.memo, "저장 실패");
  assert.ok(!store.placePosts("p1").items.some((post) => post.text === "저장 실패"));
  assert.equal(store.notifications().unreadCount, unread);
});
