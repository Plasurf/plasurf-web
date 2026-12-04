import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess, sendWithToken } from "../src/lib/api/session";
import { API_BASE_URL } from "../src/lib/api/client";
import { notifications } from "../src/lib/data/notifications";
import { profiles } from "../src/lib/data/profiles";
import { records } from "../src/lib/data/records";
import { relationships } from "../src/lib/data/relationships";
import { safety } from "../src/lib/data/safety";
import { DataError } from "../src/lib/data/errors";
import "../src/lib/data/mock";

// Profiles, relationships, notifications and reports through the member API contract.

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

const fails = (code: string) => (error: unknown) => error instanceof DataError && error.code === code;

test("reports use the version that comes with the content", async () => {
  useEngine();
  const [review] = (await records.friendsReviews("p1")).items;
  const target = { kind: "review", reviewId: review.id } as const;
  const { version } = await safety.snapshot(target);
  const first = await safety.report({ target, version, reason: "spam", note: "광고 같아요" });
  assert.equal(first.alreadyReported, false);
  const again = await safety.report({ target, version, reason: "harassment" });
  assert.deepEqual(again, { ...first, alreadyReported: true });
  await assert.rejects(safety.report({ target, version: "old", reason: "spam" }), fails("REPORT_CONTENT_CHANGED"));

  const response = await sendWithToken(new Request(`${API_BASE_URL}/reports`, {
    method: "POST",
    body: JSON.stringify({ targetType: "review", targetId: review.id, version, reason: "spam" }),
  }));
  assert.equal(response.status, 200, "an existing report answers 200");

  const profile = { kind: "profile", profileId: "friend-2" } as const;
  const profileVersion = (await safety.snapshot(profile)).version;
  assert.ok(profileVersion);
  setMockEngine(undefined);
});

test("profiles and their lists come as the API shapes them", async () => {
  useEngine();
  const me = await profiles.me();
  assert.equal(me.username, "slow.surfer");
  const { profile } = await profiles.get("friend-1");
  assert.equal(profile.username, "jiyoon.zip");
  assert.match(profile.photo!.url, /^\/images\//);
  const followers = await profiles.connections(me.id, "followers");
  assert.ok(followers.items.length > 0);
  assert.deepEqual(Object.keys(followers.items[0]).sort(), ["id", "nickname", "photo", "username"]);
  const saved = await profiles.savedPlaces(me.id);
  assert.ok(saved.every(({ effectiveIconCode }) => effectiveIconCode));
  await assert.rejects(profiles.review(me.id, "p13"), fails("REVIEW_NOT_FOUND"));
  setMockEngine(undefined);
});

test("follows, close friends and blocks go through their own paths", async () => {
  useEngine();
  assert.equal(await relationships.follow("suggested-taeo"), "requested", "a private profile gets a request");
  const sent = await relationships.requests("sent");
  assert.ok(sent.some(({ to, status }) => to.id === "suggested-taeo" && status === "pending"));
  assert.equal(await relationships.follow("suggested-hana"), "following");
  await relationships.setCloseFriend("suggested-hana", true);
  assert.ok((await relationships.closeFriends()).some(({ id }) => id === "suggested-hana"));
  await relationships.setCloseFriend("suggested-hana", false);
  assert.ok(!(await relationships.closeFriends()).some(({ id }) => id === "suggested-hana"));
  await relationships.block("suggested-hana");
  assert.deepEqual((await relationships.blocked()).map(({ id }) => id), ["suggested-hana"]);
  assert.equal((await relationships.get("suggested-hana")).blocked, true);
  await relationships.unblock("suggested-hana");
  assert.equal((await relationships.get("suggested-hana")).follow, "none", "unblocking restores nothing");
  const suggestions = await relationships.suggestions();
  assert.ok(suggestions.every(({ profile }) => profile.username));
  setMockEngine(undefined);
});

test("opening a notification reads it; listing does not", async () => {
  const engine = useEngine();
  engine.updateMyProfile({ visibility: "private" });
  const before = await notifications.list();
  assert.ok(before.unreadCount > 0);
  const [first] = before.items;
  const opened = await notifications.open(first.id);
  assert.equal(opened.read, true);
  const after = await notifications.list();
  assert.equal(after.unreadCount, before.unreadCount - 1);
  setMockEngine(undefined);
});
