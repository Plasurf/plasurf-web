import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess, refreshAccess, sendWithToken } from "../src/lib/api/session";
import { fakeFetch } from "../src/lib/api/fake/server";
import { accounts } from "../src/lib/data/accounts";
import { feed } from "../src/lib/data/feed";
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

test("one's own profile or content is not reported: 403 FORBIDDEN before the version is compared", async () => {
  useEngine();
  const me = await profiles.me();
  await assert.rejects(safety.report({ target: { kind: "profile", profileId: me.id }, version: "not-checked", reason: "spam" }), fails("FORBIDDEN"));
  setMockEngine(undefined);
});

test("a report whose evidence photos can't be copied (503 SERVICE_UNAVAILABLE) says it wasn't filed", async () => {
  const engine = useEngine();
  const [review] = (await records.friendsReviews("p1")).items;
  const target = { kind: "review", reviewId: review.id } as const;
  const { version } = await safety.snapshot(target);
  // Stand-in for the server failing to copy the evidence photos.
  const report = engine.report.bind(engine);
  engine.report = () => { throw new DataError("SERVICE_UNAVAILABLE", "증빙 사진을 복사하지 못했어요.", "unavailable"); };
  await assert.rejects(safety.report({ target, version, reason: "spam" }), (error: unknown) =>
    error instanceof DataError && error.code === "SERVICE_UNAVAILABLE" && error.kind === "unavailable"
    && error.message === "신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요.");
  engine.report = report;
  assert.equal((await safety.report({ target, version, reason: "spam" })).alreadyReported, false, "nothing was filed before");
  setMockEngine(undefined);
});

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

// One review, one version: what its author edits with is what readers report.
test("a review read in one tab and edited in another: the old version's report is refused, the latest goes", async () => {
  useEngine();
  await accounts.session();
  const authorTab = (await refreshAccess())!.accessToken;
  const author = await profiles.me();
  const written = (await records.update("p9", { representativeRecord: { review: "처음 쓴 리뷰" }, expectedReview: null })).representativeRecord!;
  const reader = await profiles.create({ username: "reader.tab" });
  await accounts.switchProfile(reader.id);

  // The reader sees the review with the author's version.
  const shown = await profiles.review(author.id, "p9");
  assert.equal(shown.version, written.version);
  const target = { kind: "review", reviewId: shown.id } as const;

  // The author edits it in their own tab, with the same version.
  const edit = await fakeFetch(new Request(`${API_BASE_URL}/me/place-records/p9`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${authorTab}`, "Content-Type": "application/json" },
    body: JSON.stringify({ representativeReview: { text: "고친 리뷰" }, expectedReview: { id: written.id, version: written.version } }),
  }));
  assert.equal(edit.status, 200);
  const edited = (await edit.json()).representativeReview;
  assert.notEqual(edited.version, written.version);

  await assert.rejects(safety.report({ target, version: shown.version, reason: "spam" }), fails("REPORT_CONTENT_CHANGED"));
  const latest = await profiles.review(author.id, "p9");
  assert.equal(latest.review, "고친 리뷰");
  assert.equal(latest.version, edited.version, "the reader gets the author's version");
  assert.equal((await safety.report({ target, version: latest.version, reason: "spam" })).alreadyReported, false);
  setMockEngine(undefined);
});

test("a friend's seeded review edited elsewhere (Mock panel) changes its version too", async () => {
  const engine = useEngine();
  await accounts.session();
  const reviews = async () => (await feed.home()).items.flatMap((item) => item.kind === "review" ? [item.entry.record] : []);
  const before = new Map((await reviews()).map((review) => [review.id, review]));
  engine.editFollowingReview();
  const [edited] = (await reviews()).filter((review) => review.version !== before.get(review.id)?.version);
  assert.ok(edited, "one review got a new version");
  assert.match(edited.review ?? "", /고쳤어요/);
  const target = { kind: "review", reviewId: edited.id } as const;
  await assert.rejects(safety.report({ target, version: before.get(edited.id)!.version, reason: "spam" }), fails("REPORT_CONTENT_CHANGED"));
  assert.equal((await safety.report({ target, version: edited.version, reason: "spam" })).alreadyReported, false);
  setMockEngine(undefined);
});

test("a profile is reported with the version it was shown with; a real change elsewhere refuses the old one", async () => {
  useEngine();
  await accounts.session();
  const authorTab = (await refreshAccess())!.accessToken;
  const author = await profiles.me();
  const reader = await profiles.create({ username: "profile.reader" });
  await accounts.switchProfile(reader.id);

  const shown = (await profiles.get(author.id)).profile;
  assert.ok(shown.version, "ProfileView comes with its version");
  const editAuthor = (body: object) => fakeFetch(new Request(`${API_BASE_URL}/me/profile`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${authorTab}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
  assert.equal((await editAuthor({ bio: author.bio, visibility: "public" })).status, 200);
  assert.equal((await profiles.get(author.id)).profile.version, shown.version, "nothing shown changed: same version");

  assert.equal((await editAuthor({ bio: "새 소개" })).status, 200);
  const target = { kind: "profile", profileId: author.id } as const;
  await assert.rejects(safety.report({ target, version: shown.version!, reason: "spam" }), fails("REPORT_CONTENT_CHANGED"));
  const latest = await safety.snapshot(target);
  assert.notEqual(latest.version, shown.version);
  assert.match(latest.preview, /새 소개/, "the reporter is shown the latest content");
  assert.equal((await safety.report({ target, version: latest.version, reason: "spam" })).alreadyReported, false);

  assert.equal((await editAuthor({ username: "renamed.surfer" })).status, 200);
  assert.notEqual((await profiles.get(author.id)).profile.version, latest.version, "a new username is a new version");
  setMockEngine(undefined);
});

test("feed review cards carry my visit status with the place; changing my record shows it there", async () => {
  useEngine();
  await accounts.session();
  const first = (await feed.home()).items.find((item) => item.kind === "review");
  assert.ok(first && first.kind === "review");
  const placeId = first.entry.place.id;
  await records.update(placeId, { visitStatus: null });
  const before = (await feed.home()).items.find((item) => item.kind === "review" && item.entry.place.id === placeId);
  assert.equal(before?.kind === "review" && before.entry.place.visitStatus, null);
  await records.update(placeId, { visitStatus: "wantToGo", visibility: "private" });
  const after = (await feed.home()).items.find((item) => item.kind === "review" && item.entry.place.id === placeId);
  assert.equal(after?.kind === "review" && after.entry.place.visitStatus, "wantToGo", "whatever the record's visibility");
  setMockEngine(undefined);
});

test("suggestions are friends of friends, most shared first, with the reason", async () => {
  useEngine();
  const first = await relationships.suggestions();
  assert.ok(first.length > 0);
  assert.equal(first[0].reason, "내가 팔로우하는 3명이 팔로우");
  const counts = first.map(({ reason }) => Number(/(\d+)명/.exec(reason ?? "")?.[1]));
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a), "most shared first");
  const [top] = first;
  // Following someone, or a waiting request, takes them out.
  await relationships.follow(top.profile.id);
  const after = await relationships.suggestions();
  assert.ok(!after.some(({ profile }) => profile.id === top.profile.id));
  const me = await profiles.me();
  assert.ok(!after.some(({ profile }) => profile.id === me.id || profile.id.startsWith("friend-")), "not me nor whom I follow");
});

test("my following list shows the newest follow first", async () => {
  useEngine();
  const me = await profiles.me();
  await relationships.follow("suggested-hana");
  await relationships.follow("suggested-yujin");
  const page = await profiles.connections(me.id, "following");
  assert.deepEqual(page.items.slice(0, 2).map(({ id }) => id), ["suggested-yujin", "suggested-hana"]);
});

test("a profile's saved places show the newest save first", async () => {
  const engine = useEngine();
  const me = await profiles.me();
  // Unsave first: seed saves have no time and come after any timed one.
  for (const id of ["p3", "p4"]) await records.update(id, { saved: false });
  // p4 then p3, a day apart: p3 is newer though its ID sorts lower.
  await records.update("p4", { saved: true });
  engine.shiftClock(1);
  await records.update("p3", { saved: true });
  const saved = await profiles.savedPlaces(me.id);
  assert.deepEqual(saved.slice(0, 2).map(({ id }) => id), ["p3", "p4"]);
});
