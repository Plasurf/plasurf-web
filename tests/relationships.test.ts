import type { NewPost } from "../src/lib/data/types";
import test from "node:test";
import assert from "node:assert/strict";
import { consents, DEMO_CODE, MockEngine } from "../src/lib/mock/engine";
import { DataError } from "../src/lib/data/errors";
import { textLength } from "../src/lib/data/text";
import type { ProfilePatch } from "../src/lib/data/types";

/** A post written in one attempt (each call is a new attempt). */
function newPost(store: MockEngine, post: Omit<NewPost, "attemptKey">) {
  return store.createPost({ ...post, attemptKey: crypto.randomUUID() }).post;
}

// The mock store behind lib/data/relationships.ts and lib/data/safety.ts,
// checked against the product policy (팔로우와 차단 및 알림, 신고).

function setup() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return new MockEngine(storage);
}

function fails(run: () => unknown, code: string, kind?: DataError["kind"]) {
  assert.throws(run, (error) => error instanceof DataError && error.code === code && (!kind || error.kind === kind));
}

const notifications = async (store: MockEngine) => store.notifications();
const me = async (store: MockEngine) => store.myProfile();
const updateMe = async (store: MockEngine, patch: ProfilePatch) => store.updateMyProfile(patch);
const savedPlaces = async (store: MockEngine, id: string) => ({ items: store.profileSavedPlaces(id), nextCursor: null });
const reviewFeed = async (store: MockEngine) => ({ items: store.feedReviews(), nextCursor: null });
const feedPosts = async (store: MockEngine) => ({ items: store.homeFeed().items.flatMap((item) => item.kind === "post" ? [item.post] : []), nextCursor: null });
const followerCount = async (store: MockEngine) =>
  (await me(store)).followerCount;

test("following a private profile sends one pending request that the sender can cancel", async () => {
  const store = setup();
  assert.equal(store.follow("suggested-taeo"), "requested");
  assert.equal(store.follow("suggested-taeo"), "requested");
  assert.equal(store.followRequests("sent").length, 1, "repeating does not add a request");
  const { requestId, follow } = store.relationship("suggested-taeo");
  assert.equal(follow, "requested");
  await assert.rejects(savedPlaces(store, "suggested-taeo"));

  assert.equal(store.decideFollowRequest(requestId!, "cancel").status, "cancelled");
  // The same decision again answers the current state.
  assert.equal(store.decideFollowRequest(requestId!, "cancel").status, "cancelled");
  assert.equal(store.relationship("suggested-taeo").follow, "none");
});

test("received requests wait while private, are decided once, and turning public approves the rest", async () => {
  const store = setup();
  assert.equal(store.followRequests("received").length, 0, "a public profile has no waiting requests");
  await updateMe(store, { visibility: "private" });
  const waiting = store.followRequests("received");
  assert.equal(waiting.length, 2);
  assert.equal((await notifications(store)).items.filter((item) => item.followRequestId).length, 2);

  const before = await followerCount(store);
  store.decideFollowRequest(waiting[0].id, "approve");
  assert.equal(store.decideFollowRequest(waiting[0].id, "approve").status, "approved", "the same decision again");
  fails(() => store.decideFollowRequest(waiting[0].id, "reject"), "FOLLOW_REQUEST_RESOLVED");
  fails(() => store.decideFollowRequest(waiting[1].id, "cancel"), "FORBIDDEN");
  const handled = (await notifications(store)).items.find((item) => item.actor?.id === waiting[0].from.id);
  assert.equal(handled?.followRequestId, null, "a decided request keeps its notice without an action");

  await updateMe(store, { visibility: "public" });
  assert.equal(await followerCount(store), before! + 2);
  const notices = (await notifications(store)).items.map((item) => item.actor?.id);
  assert.ok(!notices.includes(waiting[1].from.id), "auto-approval adds no notice for the recipient");
});

test("close friends must be followed and unfollowing removes the designation for good", () => {
  const store = setup();
  fails(() => store.setCloseFriend("suggested-hana", true), "FORBIDDEN", "forbidden");
  store.setCloseFriend("friend-1", true);
  assert.equal(store.relationship("friend-1").closeFriend, true);
  store.unfollow("friend-1");
  store.follow("friend-1");
  assert.deepEqual(store.closeFriends(), [], "refollowing does not restore it");
});

test("blocking ends relationships, hides records and search, and unblocking restores nothing", async () => {
  const store = setup();
  store.setCloseFriend("friend-1", true);
  store.setBlocked("friend-1", true);
  assert.deepEqual(store.relationship("friend-1"), { follow: "none", requestId: null, closeFriend: false, blocked: true });
  await assert.rejects(savedPlaces(store, "friend-1"));
  fails(() => store.follow("friend-1"), "FORBIDDEN", "forbidden");
  const [blocked] = store.blockedProfiles();
  assert.equal(blocked.id, "friend-1");
  const search = store.searchProfiles(blocked.username);
  assert.ok(!search.items.some(({ id }) => id === "friend-1"));
  const feed = await reviewFeed(store);
  assert.ok(!feed.items.some(({ review }) => review.author.id === "friend-1"));

  store.setBlocked("friend-1", false);
  assert.deepEqual(store.relationship("friend-1"), { follow: "none", requestId: null, closeFriend: false, blocked: false });
});

test("reports are tied to the content version the reporter saw", async () => {
  const store = setup();
  const feed = await reviewFeed(store);
  const review = { targetType: "review", targetId: feed.items[0].review.id } as const;
  const { version } = store.reportSnapshot(review);
  const first = store.report({ ...review, version, reason: "spam" });
  assert.equal(first.alreadyReported, false);
  assert.deepEqual(store.report({ ...review, version, reason: "harassment" }), { ...first, alreadyReported: true },
    "the same version again returns the existing report");
  fails(() => store.report({ ...review, version: "seen-before-an-edit", reason: "spam" }), "REPORT_CONTENT_CHANGED");

  const [post] = (await feedPosts(store)).items;
  const postTarget = { targetType: "post", targetId: post.id } as const;
  assert.equal(store.report({ ...postTarget, version: store.reportSnapshot(postTarget).version, reason: "other", description: "  광고 링크가 있어요 " }).alreadyReported, false);
  fails(() => store.reportSnapshot({ targetType: "post", targetId: "missing" }), "NOT_FOUND");

  const friend = { targetType: "profile", targetId: "friend-1" } as const;
  const friendVersion = store.reportSnapshot(friend).version;
  fails(() => store.report({ ...friend, version: friendVersion, reason: "nope" as never }), "VALIDATION_FAILED");
  fails(() => store.report({ targetType: "profile", targetId: "profile-demo", version: "1", reason: "spam" }), "REPORT_OWN_CONTENT");
  store.report({ ...friend, version: friendVersion, reason: "impersonation" });
});

test("report notes are counted in code points after trimming and NFC (공통 입력 기준)", () => {
  const store = setup();
  const target = { targetType: "profile", targetId: "friend-2" } as const;
  const { version } = store.reportSnapshot(target);
  // 1,000 emoji are 2,000 UTF-16 units but 1,000 code points: allowed.
  assert.equal(textLength(` ${"😀".repeat(1000)} `), 1000);
  store.report({ ...target, version, reason: "other", description: "😀".repeat(1000) });
  const other = { targetType: "profile", targetId: "friend-3" } as const;
  fails(() => store.report({ ...other, version: store.reportSnapshot(other).version, reason: "other", description: "😀".repeat(1001) }), "VALIDATION_FAILED");
  // A decomposed Hangul syllable (2 code points) is one after NFC.
  assert.equal(textLength("\u1100\u1161"), 1);
});

test("opening one notification reads it; listing them does not", async () => {
  const store = setup();
  const first = await notifications(store);
  assert.ok(first.unreadCount > 0);
  assert.equal(first.unreadCount, first.items.filter((item) => item.readAt === null).length);
  const again = await notifications(store);
  assert.equal(again.unreadCount, first.unreadCount, "listing keeps everything unread");
  const opened = store.openNotification(first.items[0].id);
  assert.notEqual(opened.readAt, null);
  const after = await notifications(store);
  assert.equal(after.unreadCount, first.unreadCount - 1);
  assert.notEqual(after.items.find((item) => item.id === opened.id)?.readAt ?? null, null);
  store.openNotification(opened.id);
  assert.equal((await notifications(store)).unreadCount, after.unreadCount, "opening twice counts once");
  fails(() => store.openNotification("missing"), "NOT_FOUND");
});

test("a review seen on a public profile I don't follow can be reported", async () => {
  const store = setup();
  const [saved] = store.profileSavedPlaces("suggested-hana");
  const review = store.profileReview("suggested-hana", saved.place.id)!;
  const target = { targetType: "review" as const, targetId: review.id };
  const receipt = store.report({ ...target, version: store.reportSnapshot(target).version, reason: "spam" });
  assert.equal(receipt.alreadyReported, false);
});

test("close-friend records: only profiles the author named close friends (policy: 장소 저장 사실과 대표 리뷰)", () => {
  const store = setup();
  // A second member signs up; then the demo account writes a close-friends record.
  store.startNewSignup();
  store.verifySignupCode(store.sendSignupCode("reader@example.com").challengeId, DEMO_CODE);
  store.completeSignup({ email: "reader@example.com", username: "reader", nickname: null,
    acceptedConsents: consents.map(({ key, version }) => ({ key, version })) });
  const reader = store.myProfile().id;
  store.loginAsDemo();
  const demo = store.myProfile().id;
  store.updatePlaceRecord("p13", { saved: true, visibility: "closeFriends", representativeReview: { text: "친한 친구에게만" }, expectedReview: null });
  store.follow(reader);
  const readerSeesIt = () => {
    store.loginAs(reader);
    try {
      return store.profileSavedPlaces(demo).some(({ place }) => place.id === "p13");
    } finally {
      store.loginAsDemo();
    }
  };
  assert.equal(readerSeesIt(), false, "not a close friend yet");
  store.setCloseFriend(reader, true);
  assert.equal(readerSeesIt(), true, "visible to a named close friend");
  store.updatePlaceRecord("p13", { visibility: "private" });
  assert.equal(readerSeesIt(), false, "private records stay hidden");
});

test("the home feed shows the profiles I follow, not my own posts (policy: 홈 피드)", () => {
  const store = setup();
  const mine = newPost(store, { placeId: "p1", text: "내가 쓴 글", photoIds: [] });
  assert.ok(!store.homeFeed().items.some((item) => item.kind === "post" && item.post.id === mine.id));
});

test("guests see OPEN only among map highlights", () => {
  const store = setup();
  store.logout();
  const kinds = new Set(store.placeHighlights().items.map((item) => item.kind));
  assert.deepEqual([...kinds], ["open"]);
});

// ---- API rules (plasurf-docs social.md) between two profiles of one account ----

/** Me (the demo profile) and a second profile I can switch to. */
function twoProfiles() {
  const store = setup();
  const me = store.myProfile().id;
  const other = store.createProfile({ username: "second.me" }).id;
  const as = (id: string) => store.switchProfile(id);
  return { store, me, other, as };
}

test("blocked is my own block only; a block either way hides the bio", () => {
  const { store, me, other, as } = twoProfiles();
  store.updateMyProfile({ bio: "내 소개" });
  store.setBlocked(other, true);
  assert.equal(store.relationship(other).blocked, true);
  as(other);
  assert.equal(store.relationship(me).blocked, false, "being blocked is not shown");
  assert.equal(store.relationship(me).follow, "none");
  assert.equal(store.profileView(me).bio, null);
});

test("hidden profiles are 404 to relationship requests, except unblocking", () => {
  const { store, other, as } = twoProfiles();
  const me = store.myProfile().id;
  store.setBlocked(other, true);
  as(other);
  store.setRestriction({ kind: "profile" }, true);
  as(me);
  fails(() => store.relationship(other), "NOT_FOUND");
  fails(() => store.follow(other), "NOT_FOUND");
  fails(() => store.setBlocked(other, true), "NOT_FOUND");
  store.setBlocked(other, false);
  assert.ok(!store.blockedProfiles().some(({ id }) => id === other));
});

test("approving makes the sender follow and tells them; a public follow tells the target", async () => {
  const { store, me, other, as } = twoProfiles();
  as(other);
  store.updateMyProfile({ visibility: "private" });
  as(me);
  assert.equal(store.follow(other), "requested");
  as(other);
  const [request] = store.followRequests("received");
  store.decideFollowRequest(request.id, "approve");
  as(me);
  assert.equal(store.relationship(other).follow, "following");
  const approved = (await notifications(store)).items.find((item) => item.kind === "followRequestApproved" && item.actor?.id === other);
  assert.ok(approved, "the sender hears about the approval");

  // Follow back a public profile: the target gets FOLLOWER_ADDED.
  as(other);
  assert.equal(store.follow(me), "following");
  as(me);
  const added = (await notifications(store)).items.find((item) => item.kind === "followerAdded" && item.actor?.id === other);
  assert.ok(added);
});

test("a block cancels waiting requests; the received notice stays without actor or action", async () => {
  const { store, me, other, as } = twoProfiles();
  as(other);
  store.updateMyProfile({ visibility: "private" });
  as(me);
  store.follow(other);
  as(other);
  const [request] = store.followRequests("received");
  store.setBlocked(me, true);
  const notice = (await notifications(store)).items.find((item) => item.id === `notification-${request.id}`);
  assert.ok(notice, "the notification stays");
  assert.equal(notice.actor, null);
  assert.equal(notice.followRequestId, null);
  assert.notEqual(store.openNotification(notice.id).readAt, null, "and can still be read");
  as(me);
  assert.equal(store.followRequests("sent").length, 0);
  assert.equal(store.relationship(other).follow, "none");
});

test("close friends and blocks list the newest first", () => {
  const store = setup();
  store.setCloseFriend("friend-1", true);
  store.setCloseFriend("friend-2", true);
  assert.deepEqual(store.closeFriends().map(({ id }) => id), ["friend-2", "friend-1"]);
  store.setBlocked("suggested-hana", true);
  store.setBlocked("suggested-taeo", true);
  assert.deepEqual(store.blockedProfiles().map(({ id }) => id), ["suggested-taeo", "suggested-hana"]);
});
