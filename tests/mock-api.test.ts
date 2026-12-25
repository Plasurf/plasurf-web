import test from "node:test";
import assert from "node:assert/strict";
import {
  MockEngine,
  DEMO_CODE,
  STORAGE_KEY,
  consents,
} from "../src/lib/mock/engine";
import type { NewPost, Post, ProfilePatch, ProfileView, RecordPatch } from "../src/lib/data/types";
import { seedTime } from "../src/lib/mock/seed-time";

function setup() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  return { storage, engine: new MockEngine(storage) };
}
// The records store methods (lib/data/records.ts), promise-returning so the
// tests can await and reject them like before.
// Like a screen, a review change names the review it saw (expectedReview).
const patchRecord = async (store: MockEngine, id: string, patch: RecordPatch) => {
  const seen = store.placeDetail(id).myRecord?.representativeRecord;
  return store.updatePlaceRecord(id, "representativeRecord" in patch && !("expectedReview" in patch)
    ? { ...patch, expectedReview: seen ? { id: seen.id, version: seen.version } : null } : patch);
};
const myRecords = async (store: MockEngine, view: "saved" | "recorded") => store.myPlaceRecords(view);
const friendReviewsPage = async (store: MockEngine, id: string) => store.friendReviews(id);
// Feed and post store methods (lib/data/feed.ts, posts.ts), promise-returning.
let attempts = 0;
const createPost = async (store: MockEngine, post: Partial<NewPost>) =>
  store.createPost({ attemptKey: `attempt-${++attempts}`, ...post } as NewPost).post;
const reviewFeed = async (store: MockEngine) => ({ items: store.feedReviews(), nextCursor: null });
const feedPosts = async (store: MockEngine) => ({ items: store.homeFeed(undefined, 100).items.flatMap((item) => item.kind === "post" ? [item.post] : []), nextCursor: null });
const placePostsPage = async (store: MockEngine, placeId: string) => store.placePosts(placeId, undefined, 100);
// Profile store methods (lib/data/profiles.ts, relationships.ts), promise-returning.
const me = async (store: MockEngine) => store.myProfile();
const updateMe = async (store: MockEngine, patch: ProfilePatch) => store.updateMyProfile(patch);
const viewProfile = async (store: MockEngine, id: string) => store.profileView(id);
const savedPlaces = async (store: MockEngine, id: string) => ({ items: store.profileSavedPlaces(id), nextCursor: null });
const profileReview = async (store: MockEngine, id: string, placeId: string) => store.profileReview(id, placeId);
const follow = async (store: MockEngine, id: string) => store.follow(id);
const unfollow = async (store: MockEngine, id: string) => store.unfollow(id);

test("multiple posts can link to a place without replacing its single review", async () => {
  const { engine, storage } = setup();
  const before = await patchRecord(engine, "p1", {
    saved: true,
    savedPlaceIconCode: "heart",
    representativeRecord: { rating: 4, review: "처음 작성한 장소 리뷰" },
  });
  const first = await createPost(engine, { text: "같은 장소의 첫 게시글", photoIds: [], placeId: "p1" });
  const second = await createPost(engine, { text: "같은 장소의 두 번째 게시글", photoIds: [], placeId: "p1" });
  assert.notEqual(first.id, second.id);
  assert.equal(first.place.id, "p1");
  assert.deepEqual(engine.placeDetail("p1").myRecord, before);
  await assert.rejects(createPost(engine, { text: "장소 없는 게시글", photoIds: [] }), { code: "NOT_FOUND" });
  await assert.rejects(createPost(engine, { text: "없는 장소", photoIds: [], placeId: "invalid" }), { code: "NOT_FOUND" });
  await assert.rejects(createPost(engine, { text: " ", photoIds: [], placeId: "p1" }), { code: "POST_EMPTY" });
  await assert.rejects(createPost(engine, { text: "필름", photoIds: ["foreign"], placeId: "p1" }), { code: "VALIDATION_FAILED" });

  const updated = await patchRecord(engine, "p1", {
    representativeRecord: { rating: 5, review: "수정한 장소 리뷰" },
  });
  assert.equal(updated.representativeRecord?.id, before.representativeRecord?.id);
  await patchRecord(engine, "p2", {
    saved: true, visibility: "private", representativeRecord: { review: "비공개 리뷰" },
  });

  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const demo = snapshot.accounts.demo;
  snapshot.posts.push({ ...snapshot.posts[0], id: "legacy-post", placeId: null });
  snapshot.accounts.reader = {
    ...demo,
    profile: { ...demo.profile, id: "reader-profile", username: "reader" },
    records: {},
    followingIds: [demo.profile.id],
  };
  snapshot.session.accountId = "reader";
  snapshot.session.profileId = "reader-profile";
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const reloaded = new MockEngine(storage);
  const posts = await feedPosts(reloaded);
  assert.deepEqual(new Set(posts.items.map(({ id }) => id)), new Set([first.id, second.id]));
  // A place shows every post the viewer may see: followed profiles and any
  // public profile (posts follow the author's profile visibility).
  const placePosts = await placePostsPage(reloaded, "p1");
  assert.ok(posts.items.every(({ id }) => placePosts.items.some((post) => post.id === id)));
  assert.ok(placePosts.items.every(({ place }) => place.id === "p1"));
  assert.deepEqual((await placePostsPage(reloaded, "p2")).items, []);
  assert.ok(JSON.parse(storage.getItem(STORAGE_KEY)!).posts.some(({ id }: Post) => id === "legacy-post"));
  const feed = await reviewFeed(reloaded);
  assert.deepEqual(feed.items.filter(({ place }) => place.id === "p1").map(({ record }) => record.review), ["수정한 장소 리뷰"]);
  assert.equal(feed.items.some(({ record }) => record.review === "비공개 리뷰"), false);
  const reviews = await friendReviewsPage(reloaded, "p1");
  assert.deepEqual(reviews.items.map(({ review }) => review), ["수정한 장소 리뷰"]);
  const profilePath = demo.profile.id;
  const ownerSaved = await savedPlaces(reloaded, profilePath);
  assert.equal(ownerSaved.items.find(({ id }) => id === "p1")?.effectiveIconCode, "heart");
  assert.equal(ownerSaved.items.some(({ id }) => id === "p2"), false);
  assert.deepEqual(await profileReview(reloaded, profilePath, "p1"), reviews.items[0]);
  assert.equal(await profileReview(reloaded, profilePath, "p2"), null);
  await unfollow(reloaded, "profile-demo");
  assert.deepEqual((await feedPosts(reloaded)).items, []);
  assert.deepEqual(await profileReview(reloaded, profilePath, "p1"), reviews.items[0]);

  const privateSnapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  privateSnapshot.accounts.demo.profile.visibility = "private";
  storage.setItem(STORAGE_KEY, JSON.stringify(privateSnapshot));
  const privateReader = new MockEngine(storage);
  assert.deepEqual((await savedPlaces(privateReader, profilePath)).items, []);
  assert.equal(await profileReview(privateReader, profilePath, "p1"), null);
});

test("connection pages match profile counts, follow changes and list visibility", async () => {
  const { engine, storage } = setup();
  async function connections(profileId: string, direction: "followers" | "following") {
    const people: ProfileView[] = [];
    let cursor: string | null = null;
    do {
      const page = engine.profileConnections(profileId, direction, cursor ?? undefined, 7);
      people.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    assert.equal(new Set(people.map((person) => person.id)).size, people.length);
    return people;
  }
  const mine = await me(engine);
  assert.equal((await connections(mine.id, "followers")).length, mine.followerCount);
  assert.equal((await connections(mine.id, "following")).length, mine.followingCount);
  const before = await viewProfile(engine, "suggested-hana");
  assert.equal((await connections("suggested-hana", "followers")).length, before.profile.followerCount);
  assert.equal((await connections("suggested-hana", "following")).length, before.profile.followingCount);
  await follow(engine, "suggested-hana");
  await follow(engine, "suggested-hana");
  const followers = await connections("suggested-hana", "followers");
  assert.equal(followers.length, before.profile.followerCount! + 1);
  assert.equal(followers.filter((profile) => profile.id === mine.id).length, 1);
  assert.equal((await connections(mine.id, "following")).length, mine.followingCount + 1);
  const reloaded = new MockEngine(storage);
  assert.equal(reloaded.profileConnections(mine.id, "following").items.length, mine.followingCount + 1);
  await unfollow(engine, "suggested-hana");
  assert.equal((await connections(mine.id, "following")).length, mine.followingCount);
  assert.throws(() => engine.profileConnections(mine.id, "following", "bad"), { code: "INVALID_CURSOR" });
  assert.throws(() => engine.profileConnections(mine.id, "followers", undefined, 0), { code: "INVALID_CURSOR" });
  assert.throws(() => engine.profileConnections("missing", "followers"), { code: "NOT_FOUND" });
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  snapshot.accounts.hidden = {
    ...snapshot.accounts.demo,
    profile: {...snapshot.accounts.demo.profile, id: "hidden-profile", username: "hidden", visibility: "private"},
    followingIds: [],
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const privateEngine = new MockEngine(storage);
  assert.throws(() => privateEngine.profileConnections("hidden-profile", "followers"), { code: "FORBIDDEN" });
  // Hidden lists hide their counts too.
  assert.deepEqual([privateEngine.profileView("hidden-profile").profile.followerCount, privateEngine.profileView("hidden-profile").profile.followingCount], [null, null]);
});

test("profile search: username prefix in code point order, restricted profiles left out", async () => {
  const { storage } = setup();
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const demo = snapshot.accounts.demo;
  const add = (id: string, username: string, restricted = false) =>
    (snapshot.accounts[id] = { ...demo, profile: { ...demo.profile, id, username, restricted } });
  add("partial", "a.jiyoon.zip");
  add("restricted", "jiyoon.zip.b", true);
  add("x1", "jiy_1");
  add("x2", "jiy1");
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  // Code points: "." (2E) < "1" (31) < "_" (5F); "a.jiyoon.zip" does not start with it.
  assert.deepEqual(engine.searchProfiles("JIY").items.map((profile) => profile.username), ["jiy1", "jiy_1", "jiyoon.zip"]);
  assert.deepEqual(engine.searchProfiles("jiyoon.zip").items.map((profile) => profile.username), ["jiyoon.zip"], "restricted left out");
  assert.deepEqual(engine.searchProfiles("지윤").items, [], "usernames only");
  assert.throws(() => engine.searchProfiles(" "), { code: "VALIDATION_FAILED" });
});

test("public profile collections and records belong to the target profile and stay separate from my private data", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p6", {
    saved: true,
    memo: "나만의 메모",
    visibility: "private",
    savedPlaceIconCode: "heart",
    representativeRecord: { rating: 1, review: "내 비공개 기록" },
  });
  const path = "suggested-hana";
  assert.equal(engine.relationship(path).follow, "none");
  const saved = await savedPlaces(engine, path);
  assert.deepEqual(
    saved.items.map((place) => place.id),
    ["p6"],
  );
  assert.equal(saved.items[0].effectiveIconCode, "coffee");
  assert.deepEqual(
    Object.keys(saved.items[0]).sort(),
    [
      "id",
      "name",
      "address",
      "position",
      "primaryType",
      "businessStatus",
      "photo",
      "effectiveIconCode",
    ].sort(),
  );
  const record = (await profileReview(engine, path, "p6"))!;
  assert.equal(record.author.id, "suggested-hana");
  assert.notEqual(record.review, "내 비공개 기록");
  await follow(engine, path);
  await unfollow(engine, "suggested-hana");
  assert.deepEqual(await savedPlaces(engine, path), saved);
  assert.deepEqual(
    await profileReview(engine, path, "p6"),
    record,
  );
  const own = engine.placeDetail("p6");
  assert.equal(own.myRecord?.memo, "나만의 메모");
  assert.equal(own.myRecord?.savedPlaceIconCode, "heart");
  assert.equal(own.myRecord?.representativeRecord?.review, "내 비공개 기록");
});

test("public record reads work independently of saving and distinguish an empty collection from missing records", async () => {
  const { engine } = setup();
  const saved = await savedPlaces(engine, "friend-3");
  assert.deepEqual(saved, { items: [], nextCursor: null });
  const record = (await profileReview(engine, "friend-3", "p5"))!;
  assert.equal(record.author.id, "friend-3");
  assert.throws(() => engine.profileSavedPlaces("missing"), { code: "NOT_FOUND" });
  // No review to read answers null (the API: an empty list), whoever the profile is.
  assert.equal(engine.profileReview("missing", "p6"), null);
  assert.equal(engine.profileReview("suggested-hana", "p1"), null);
  engine.logout();
  await assert.rejects(
    savedPlaces(engine, "suggested-hana"),
    { kind: "unauthenticated" },
  );
});

test("follow recommendations persist once, update the following feed and can be reversed without changing place records", async () => {
  const { storage } = setup();
  const oldSnapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  delete oldSnapshot.accounts.demo.followingIds;
  oldSnapshot.accounts.demo.profile.followingCount = 18;
  storage.setItem(STORAGE_KEY, JSON.stringify(oldSnapshot));
  const engine = new MockEngine(storage);
  const before = await me(engine);
  assert.equal(before.followingCount, 3);
  const records = await myRecords(engine, "saved");
  const path = "suggested-hana";
  const candidate = engine.profileView(path);
  assert.equal(engine.relationship(path).follow, "none");
  for (let i = 0; i < 2; i++) {
    assert.equal(await follow(engine, path), "following");
  }
  const reloaded = new MockEngine(storage);
  assert.equal(
    (
      await me(reloaded)
    ).followingCount,
    before.followingCount + 1,
  );
  const followed = reloaded.profileView(path);
  assert.equal(reloaded.relationship(path).follow, "following");
  assert.equal(
    followed.profile.followerCount,
    candidate.profile.followerCount! + 1,
  );
  const feed = await reviewFeed(reloaded);
  assert.equal(
    feed.items.filter((item) => item.record.author.id === "suggested-hana")
      .length,
    1,
  );
  for (let i = 0; i < 2; i++)
    await unfollow(reloaded, "suggested-hana");
  assert.equal(
    (
      await me(reloaded)
    ).followingCount,
    before.followingCount,
  );
  assert.deepEqual(reloaded.profileView(path), candidate);
  assert.equal(
    (
      await reviewFeed(reloaded)
    ).items.some((item) => item.record.author.id === "suggested-hana"),
    false,
  );
  assert.deepEqual(
    await myRecords(reloaded, "saved"),
    records,
  );
});

test("a new account only sees the people it follows across feed, place records, savers and map", async () => {
  const { storage } = setup();
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  snapshot.accounts.other = {
    email: "other@example.com",
    profile: {
      ...snapshot.accounts.demo.profile,
      id: "other-profile",
      followingCount: 0,
    },
    records: {},
    followingIds: [],
  };
  snapshot.session.accountId = "other";
  snapshot.session.profileId = "other-profile";
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  assert.deepEqual(
    (await reviewFeed(engine)).items,
    [],
  );
  await follow(engine, "suggested-hana");
  const feed = await reviewFeed(engine);
  assert.deepEqual(
    feed.items.map((item) => item.record.author.id),
    ["suggested-hana"],
  );
  const records = await friendReviewsPage(engine, "p6");
  assert.deepEqual(
    records.items.map((item) => item.author.id),
    ["suggested-hana"],
  );
  assert.deepEqual(
    (
      await friendReviewsPage(engine, "p1")
    ).items,
    [],
  );
  const savers = engine.placeSavers("p6");
  assert.deepEqual(
    savers.items.map((item) => item.id),
    ["suggested-hana"],
  );
  const map = engine.followingPlacesInArea({
    bounds: { south: -90, north: 90, west: -180, east: 180 },
    center: { latitude: 37.5, longitude: 127 },
    limit: 100,
  });
  assert.deepEqual(
    map.items.map((item) => item.id),
    ["p6"],
  );
  assert.equal(map.items[0].savedByFollowing, true);
  assert.deepEqual(
    (
      engine.notifications()
    ).items,
    [],
  );
  await assert.rejects(
    follow(engine, "missing"),
    { code: "NOT_FOUND" },
  );
  await assert.rejects(
    follow(engine, "other-profile"),
    { code: "FORBIDDEN" },
  );
  assert.equal(
    (await me(engine))
      .followingCount,
    1,
  );
  snapshot.session.accountId = "demo";
  snapshot.session.profileId = snapshot.accounts.demo.profile.id;
  const latest = JSON.parse(storage.getItem(STORAGE_KEY)!);
  latest.session = snapshot.session;
  storage.setItem(STORAGE_KEY, JSON.stringify(latest));
  assert.equal(
    new MockEngine(storage).relationship("suggested-hana").follow,
    "none",
  );
});

test("a failed follow write restores the relationship and its count", async () => {
  const { storage } = setup();
  let rejectWrites = false;
  const engine = new MockEngine({
    ...storage,
    setItem: (key, value) => {
      if (rejectWrites) throw new Error("quota");
      storage.setItem(key, value);
    },
  });
  const before = await me(engine);
  rejectWrites = true;
  await assert.rejects(
    follow(engine, "suggested-hana"),
    { code: "STORAGE_UNAVAILABLE" },
  );
  assert.deepEqual(await me(engine), before);
  assert.equal(
    engine.relationship("suggested-hana").follow,
    "none",
  );
});

test("choosing a custom icon can save an unsaved place while retaining its existing records", async () => {
  const { engine } = setup();
  const original = await patchRecord(engine, "p1", {
    memo: "다음엔 창가 자리",
    visitStatus: "visited",
    visibility: "private",
    representativeRecord: { rating: 4.5, review: "기억할 장소" },
  });
  assert.equal(original.saved, false);
  const saved = await patchRecord(engine, "p1", {
    saved: true,
    savedPlaceIconCode: "heart",
  });
  assert.equal(saved.saved, true);
  assert.equal(saved.savedPlaceIconCode, "heart");
  assert.equal(saved.memo, original.memo);
  assert.equal(saved.visitStatus, original.visitStatus);
  assert.equal(saved.visibility, original.visibility);
  assert.deepEqual(saved.representativeRecord, original.representativeRecord);
});

test("a new place record starts public, memo-only too, and keeps its visibility", async () => {
  const { engine } = setup();
  const memoOnly = await patchRecord(engine, "p13", { memo: "다음 전시 때 다시" });
  assert.equal(memoOnly.saved, false);
  assert.equal(memoOnly.visibility, "public");
  await patchRecord(engine, "p13", { visibility: "closeFriends" });
  const saved = await patchRecord(engine, "p13", { saved: true });
  const unsaved = await patchRecord(engine, "p13", { saved: false });
  assert.equal(saved.visibility, "closeFriends");
  assert.equal(unsaved.visibility, "closeFriends", "unsaving does not reset it");
});

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
  "base64",
);
function photoUpload() {
  return new File([Uint8Array.from(PNG)], "photo.png", { type: "image/png" });
}

test("profile photos persist after reload, survive text-only edits and can be removed without changing place records", async () => {
  const { engine, storage } = setup();
  const before = await me(engine);
  const places = await myRecords(engine, "saved");
  const photo = await engine.uploadMedia(photoUpload());
  const updated = await updateMe(engine,
    { photoId: photo.id, nickname: "사진 있는 서퍼" },
  );
  assert.equal(updated.photo?.id, photo.id);
  assert.ok(updated.photo?.url.startsWith("data:image/png;base64,"));
  assert.equal(updated.username, before.username);
  assert.equal(updated.followingCount, before.followingCount);
  const reloaded = new MockEngine(storage);
  assert.deepEqual(
    await me(reloaded),
    updated,
  );
  const edited = await updateMe(reloaded,
    { bio: "새로운 소개" },
  );
  assert.deepEqual(edited.photo, updated.photo);
  const removed = await updateMe(reloaded,
    { photoId: null },
  );
  assert.equal(removed.photo, null);
  assert.equal(removed.bio, "새로운 소개");
  assert.equal(removed.nickname, "사진 있는 서퍼");
  assert.deepEqual(
    await myRecords(reloaded, "saved"),
    places,
  );
  assert.equal(
    (
      await me(new MockEngine(storage))
    ).photo,
    null,
  );
});

test("invalid or another account's profile photo leaves all profile fields unchanged", async () => {
  const { engine, storage } = setup();
  const before = await me(engine);
  await assert.rejects(
    updateMe(engine, {
      photoId: "missing",
      nickname: "반영되면 안 되는 이름",
    }),
    { code: "VALIDATION_FAILED" },
  );
  assert.deepEqual(await me(engine), before);
  const photo = await engine.uploadMedia(photoUpload());
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  snapshot.accounts.other = {
    email: "other@example.com",
    profile: {
      ...snapshot.accounts.demo.profile,
      id: "other-profile",
      photo: null,
    },
    records: {},
    followingIds: [],
  };
  snapshot.session.accountId = "other";
  snapshot.session.profileId = "other-profile";
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const other = new MockEngine(storage);
  const original = await me(other);
  await assert.rejects(
    updateMe(other, {
      photoId: photo.id,
      bio: "반영되면 안 되는 소개",
    }),
    { code: "VALIDATION_FAILED" },
  );
  assert.deepEqual(await me(other), original);
});

test("a failed profile write preserves the previous photo and text for retry", async () => {
  const { storage } = setup();
  let rejectWrites = false;
  const engine = new MockEngine({
    ...storage,
    setItem: (key, value) => {
      if (rejectWrites) throw new Error("quota");
      storage.setItem(key, value);
    },
  });
  const first = await engine.uploadMedia(photoUpload());
  const second = await engine.uploadMedia(photoUpload());
  const before = await updateMe(engine,
    { photoId: first.id },
  );
  rejectWrites = true;
  await assert.rejects(
    updateMe(engine, {
      photoId: second.id,
      nickname: "저장에 실패할 이름",
    }),
    { code: "STORAGE_UNAVAILABLE" },
  );
  assert.deepEqual(await me(engine), before);
  assert.deepEqual(
    await me(new MockEngine(storage)),
    before,
  );
  rejectWrites = false;
  const retried = await updateMe(engine,
    { photoId: second.id },
  );
  assert.equal(retried.photo?.id, second.id);
});

test("photo-only posts retain image order after reload and can remove individual photos", async () => {
  const { engine, storage } = setup();
  const first = await engine.uploadMedia(photoUpload());
  const second = await engine.uploadMedia(photoUpload());
  await patchRecord(engine, "p1", {
    memo: "나만의 메모",
    visitStatus: "visited",
    visibility: "private",
  });
  const post = await patchRecord(engine, "p1", {
    representativeRecord: {
      rating: null,
      review: null,
      photoIds: [second.id, first.id],
    },
  });
  assert.deepEqual(
    post.representativeRecord?.photos.map((p) => p.id),
    [second.id, first.id],
  );
  assert.ok(
    post.representativeRecord?.photos.every((p) =>
      p.url.startsWith("data:image/png;base64,"),
    ),
  );
  const reloaded = new MockEngine(storage);
  const edited = await patchRecord(reloaded, "p1", {
    representativeRecord: { review: "사진에 남긴 한 줄", photoIds: [first.id] },
  });
  assert.deepEqual(
    edited.representativeRecord?.photos.map((p) => p.id),
    [first.id],
  );
  assert.equal(edited.memo, "나만의 메모");
  assert.equal(edited.visitStatus, "visited");
  assert.equal(edited.visibility, "private");
  const cleared = await patchRecord(reloaded, "p1", {
    representativeRecord: { photoIds: [] },
  });
  assert.deepEqual(cleared.representativeRecord?.photos, []);
  assert.equal(cleared.representativeRecord?.review, "사진에 남긴 한 줄");
});

test("photo attachments reject unknown, duplicate and another account's media", async () => {
  const { engine, storage } = setup();
  const uploaded = await engine.uploadMedia(photoUpload());
  await assert.rejects(
    patchRecord(engine, "p1", {
      representativeRecord: { photoIds: [uploaded.id, uploaded.id] },
    }),
    { code: "VALIDATION_FAILED" },
  );
  await assert.rejects(
    patchRecord(engine, "p1", {
      representativeRecord: { photoIds: ["missing"] },
    }),
    { code: "VALIDATION_FAILED" },
  );
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  snapshot.accounts.other = {
    email: "other@example.com",
    profile: { ...snapshot.accounts.demo.profile, id: "other-profile" },
    records: {},
  };
  snapshot.session.accountId = "other";
  snapshot.session.profileId = "other-profile";
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const other = new MockEngine(storage);
  await assert.rejects(
    patchRecord(other, "p1", {
      representativeRecord: { photoIds: [uploaded.id] },
    }),
    { code: "VALIDATION_FAILED" },
  );
});

test("media upload: JPEG, PNG, WebP up to 20MB, checked by content; no GIF, animation or HEIC", async () => {
  const { engine } = setup();
  await assert.rejects(engine.uploadMedia(new File([], "empty.png", { type: "image/png" })), { code: "IMAGE_INVALID" });
  const bytes = (text: string, size = 64) => {
    const data = new Uint8Array(size);
    data.set(Array.from(text, (c) => c.charCodeAt(0)));
    return data;
  };
  const webpAnimated = bytes("RIFF\0\0\0\0WEBPVP8X");
  webpAnimated[20] = 0x02;
  for (const [file, code] of [
    [new File(["text"], "note.txt", { type: "text/plain" }), "IMAGE_TYPE_UNSUPPORTED"],
    [new File([bytes("GIF89a")], "moving.gif", { type: "image/gif" }), "IMAGE_TYPE_UNSUPPORTED"],
    [new File(["broken image"], "photo.png", { type: "image/png" }), "IMAGE_INVALID"],
    // A GIF renamed as PNG is caught by its content.
    [new File([bytes("GIF89a")], "photo.png", { type: "image/png" }), "IMAGE_ANIMATED"],
    [new File([webpAnimated], "moving.webp", { type: "image/webp" }), "IMAGE_ANIMATED"],
    // A HEIF sequence under a JPEG name and type is caught by its content.
    [new File([bytes("\0\0\0\x18ftypmsf1")], "burst.jpg", { type: "image/jpeg" }), "IMAGE_ANIMATED"],
    [new File([new Uint8Array(20 * 1024 * 1024 + 1)], "big.png", { type: "image/png" }), "IMAGE_TOO_LARGE"],
  ] as const)
    await assert.rejects(engine.uploadMedia(file), { code }, file.name);
  // HEIC is not taken: by its type, by its name without a type, or by its content; the message says what to do.
  for (const file of [
    new File([bytes("\0\0\0\x18ftypheic")], "IMG_0001.HEIC", { type: "image/heic" }),
    new File([bytes("\0\0\0\x18ftypheic")], "IMG_0001.HEIC", { type: "" }),
    new File([bytes("\0\0\0\x18ftypheic")], "renamed.jpg", { type: "image/jpeg" }),
  ])
    await assert.rejects(engine.uploadMedia(file), (error: Error & { code?: string }) =>
      error.code === "IMAGE_TYPE_UNSUPPORTED" && error.message.includes("HEIC"), file.name);
  const png = await engine.uploadMedia(photoUpload());
  assert.ok(png.url.startsWith("data:image/png;base64,"));
});

test("a storage failure leaves the original post intact for retry", async () => {
  const { storage } = setup();
  let rejectWrites = false;
  const engine = new MockEngine({
    ...storage,
    setItem: (key, value) => {
      if (rejectWrites) throw new Error("quota");
      storage.setItem(key, value);
    },
  });
  const before = engine.placeDetail("p3");
  rejectWrites = true;
  await assert.rejects(
    patchRecord(engine, "p3", {
      representativeRecord: { review: "저장에 실패할 글" },
    }),
    { code: "STORAGE_UNAVAILABLE" },
  );
  const after = engine.placeDetail("p3");
  assert.deepEqual(after.myRecord, before.myRecord);
});

test("review text updates preserve previously attached photos", async () => {
  const { storage } = setup();
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const photos = [{ id: "old-photo", url: "/images/books.jpg" }];
  snapshot.accounts.demo.records.p3.representativeRecord.photos = photos;
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  const updated = await patchRecord(engine, "p3",
    { representativeRecord: { rating: 5, review: "다시 들러도 좋았어요." } },
  );
  assert.deepEqual(updated.representativeRecord?.photos, photos);
});

test("writing and editing a review leaves place shortcuts unchanged", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p1", {
    saved: true,
    memo: "오후 창가",
    visitStatus: "wantToGo",
    savedPlaceIconCode: "coffee",
    visibility: "private",
  });
  await patchRecord(engine, "p1", {
    representativeRecord: {
      rating: 4.5,
      review: "커피가 좋았어요.\n창가에서 읽는 책도.",
    },
  });
  const edited = await patchRecord(engine, "p1", {
    representativeRecord: {
      rating: null,
      review: "글만 남기는 리뷰로 수정했어요.",
    },
  });
  assert.equal(edited.representativeRecord?.rating, null);
  assert.equal(
    edited.representativeRecord?.review,
    "글만 남기는 리뷰로 수정했어요.",
  );
  assert.equal(edited.saved, true);
  assert.equal(edited.memo, "오후 창가");
  assert.equal(edited.visitStatus, "wantToGo");
  assert.equal(edited.savedPlaceIconCode, "coffee");
  assert.equal(edited.visibility, "private");
});

test("saving twice stays unique across logout, re-login and a new browser engine", async () => {
  const { engine, storage } = setup();
  await patchRecord(engine, "p1", { saved: true });
  await patchRecord(engine, "p1", { saved: true });
  engine.logout();
  await assert.rejects(
    myRecords(engine, "saved"),
    { code: "AUTHENTICATION_REQUIRED", kind: "unauthenticated" },
  );
  const reloaded = new MockEngine(storage);
  reloaded.startSocialLogin();
  reloaded.simulateOAuthRedirect();
  const page = await myRecords(reloaded, "saved");
  assert.equal(page.items.filter((e) => e.place.id === "p1").length, 1);
  const detail = reloaded.placeDetail("p1");
  assert.equal(detail.myRecord?.saved, true);
  assert.equal(page.nextCursor, null);
});

test("unsaving clears the custom icon and preserves memo, visit state and representative record", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p1", {
    saved: true,
    memo: "창가 자리",
    visitStatus: "visited",
    savedPlaceIconCode: "heart",
    representativeRecord: { rating: 4.5, review: "좋은 공간" },
  });
  const record = await patchRecord(engine, "p1", {
    saved: false,
  });
  assert.equal(record.savedPlaceIconCode, null);
  assert.equal(record.memo, "창가 자리");
  assert.equal(record.visitStatus, "visited");
  assert.equal(record.representativeRecord?.rating, 4.5);
  const saved = await myRecords(engine, "saved");
  const recorded = await myRecords(engine, "recorded");
  assert.equal(
    saved.items.some((e) => e.place.id === "p1"),
    false,
  );
  assert.equal(
    recorded.items.some((e) => e.place.id === "p1"),
    true,
  );
  await assert.rejects(
    patchRecord(engine, "p1", { savedPlaceIconCode: "star" }),
    { code: "VALIDATION_FAILED" },
  );
});

test("partial record updates preserve omitted fields and normalize an empty representative record to null", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p1", {
    memo: "keep",
    representativeRecord: { rating: 5, review: "review" },
  });
  const first = await patchRecord(engine, "p1", {
    representativeRecord: { rating: null },
  });
  assert.equal(first.representativeRecord?.review, "review");
  assert.equal(first.memo, "keep");
  assert.equal(first.saved, false);
  const second = await patchRecord(engine, "p1", {
    representativeRecord: { review: null, photoIds: [] },
  });
  assert.equal(second.representativeRecord, null);
  assert.equal(second.memo, "keep");
  await assert.rejects(
    patchRecord(engine, "p1", {
      representativeRecord: { rating: 4.2 },
    }),
    { code: "VALIDATION_FAILED" },
  );
});

test("representative reviews follow the policy: content required, emptied means deleted, ids and restrictions kept", async () => {
  const { engine } = setup();
  // A new review needs a rating, text or photo; whitespace-only text is none.
  await assert.rejects(patchRecord(engine, "p4", { representativeRecord: { review: "   " } }), { code: "REVIEW_EMPTY" });
  const written = await patchRecord(engine, "p4", { visitStatus: "visited", representativeRecord: { review: " 다시 가고 싶어요 " } });
  const review = written.representativeRecord!;
  assert.equal(review.review, "다시 가고 싶어요", "trimmed and normalized");
  // Editing keeps the review id and its first-written time.
  const edited = (await patchRecord(engine, "p4", { representativeRecord: { rating: 4 } })).representativeRecord!;
  assert.equal(edited.id, review.id);
  assert.equal(edited.writtenAt, review.writtenAt);
  // Saving or a memo does not touch the review's feed time.
  const saved = (await patchRecord(engine, "p4", { saved: true, memo: "창가 자리" })).representativeRecord!;
  assert.equal(saved.updatedAt, edited.updatedAt);
  // Emptying deletes it; the rest of the record stays. Writing again is a new review.
  const emptied = await patchRecord(engine, "p4", { representativeRecord: { rating: null, review: "", photoIds: [] } });
  assert.equal(emptied.representativeRecord, null);
  assert.deepEqual([emptied.saved, emptied.memo, emptied.visitStatus], [true, "창가 자리", "visited"]);
  const again = (await patchRecord(engine, "p4", { representativeRecord: { rating: 5 } })).representativeRecord!;
  assert.notEqual(again.id, review.id);
  // Lengths are code points after NFC: 2,000 emoji fit, the memo stops at 500.
  await patchRecord(engine, "p4", { representativeRecord: { review: "😀".repeat(2000) } });
  await assert.rejects(patchRecord(engine, "p4", { representativeRecord: { review: "😀".repeat(2001) } }), { code: "VALIDATION_FAILED" });
  await assert.rejects(patchRecord(engine, "p4", { memo: "가".repeat(501) }), { code: "VALIDATION_FAILED" });
});

test("signup enforces verification and current consent versions, creates an isolated account and supports re-login", async () => {
  const { engine, storage } = setup();
  engine.selectIdentity("new");
  engine.simulateOAuthRedirect();
  assert.equal(engine.session().state, "signupRequired");
  // Before signing up, places are public information only (policy).
  const guestView = engine.placeDetail("p1");
  assert.equal(guestView.myRecord, null);
  assert.equal(guestView.savedMemberCount, null);
  const body = {
    email: "new@example.com",
    username: "New.Surfer",
    nickname: null,
    acceptedConsents: consents.map((c) => ({ key: c.key, version: c.version })),
  };
  assert.throws(() => engine.completeSignup(body), { code: "SIGNUP_EMAIL_VERIFICATION_REQUIRED" });
  const sent = engine.sendSignupCode(body.email);
  assert.ok(sent.challengeId);
  assert.throws(() => engine.verifySignupCode(sent.challengeId, "000000"), { code: "EMAIL_CODE_INVALID" });
  engine.verifySignupCode(sent.challengeId, DEMO_CODE);
  assert.throws(() => engine.verifySignupCode(sent.challengeId, DEMO_CODE), { code: "EMAIL_CHALLENGE_UNAVAILABLE" }, "a code works once");
  assert.throws(
    () => engine.completeSignup({ ...body, acceptedConsents: [{ key: "privacy", version: "old" }] }),
    { code: "SIGNUP_CONSENTS_CHANGED" },
  );
  assert.throws(() => engine.completeSignup({ ...body, username: "admin" }), { code: "USERNAME_INVALID" });
  assert.throws(() => engine.completeSignup({ ...body, username: "slow.surfer" }), { code: "USERNAME_UNAVAILABLE" });
  const session = engine.completeSignup(body);
  assert.equal(session.state, "authenticated");
  assert.equal(engine.myProfile().username, "new.surfer", "upper case becomes lower case");
  const empty = await myRecords(engine, "saved");
  assert.deepEqual(empty.items, []);
  await patchRecord(engine, "p1", { saved: true });
  engine.logout();
  const reloaded = new MockEngine(storage);
  reloaded.simulateOAuthRedirect();
  assert.equal((await myRecords(reloaded, "saved")).items.length, 1);
});

test("sign-up codes: 10 tries each, a new send replaces the code, 5 sends per 10 minutes, emails ignore case", async () => {
  const { engine } = setup();
  engine.selectIdentity("new");
  engine.simulateOAuthRedirect();
  // Sending never says whether an address is taken; a wrong code says only that; a matching one checks it.
  const taken = engine.sendSignupCode("Surfer@Example.com");
  assert.throws(() => engine.verifySignupCode(taken.challengeId, "000000"), { code: "EMAIL_CODE_INVALID" });
  assert.throws(() => engine.verifySignupCode(taken.challengeId, DEMO_CODE), { code: "SIGNUP_EMAIL_IN_USE" });
  assert.throws(() => engine.verifySignupCode(taken.challengeId, DEMO_CODE), { code: "EMAIL_CHALLENGE_UNAVAILABLE" }, "the code is spent");
  const first = engine.sendSignupCode("try@example.com");
  for (let i = 0; i < 9; i++)
    assert.throws(() => engine.verifySignupCode(first.challengeId, "000000"), { code: "EMAIL_CODE_INVALID" });
  assert.throws(() => engine.verifySignupCode(first.challengeId, "000000"), { code: "EMAIL_CHALLENGE_UNAVAILABLE" });
  assert.throws(() => engine.verifySignupCode(first.challengeId, DEMO_CODE), { code: "EMAIL_CHALLENGE_UNAVAILABLE" });
  // A new code starts over; the old challenge no longer works.
  const second = engine.sendSignupCode("try@example.com");
  assert.throws(() => engine.verifySignupCode(first.challengeId, DEMO_CODE), { code: "EMAIL_CHALLENGE_UNAVAILABLE" });
  assert.deepEqual(engine.verifySignupCode(second.challengeId, DEMO_CODE), { verifiedEmail: "try@example.com" });
  for (let i = 0; i < 3; i++) engine.sendSignupCode("TRY@example.com");
  assert.throws(() => engine.sendSignupCode("try@example.com"), { code: "EMAIL_CHALLENGE_RATE_LIMITED" });
  assert.ok(engine.sendSignupCode("other@example.com").challengeId, "counted per address");
});

test("name search returns matching locations, empty search results and consistent saved flags", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p1", { saved: true });
  const page = engine.searchPlaces({ q: "오후" }).items;
  assert.equal(page.length, 1);
  assert.equal(page[0].savedByMe, true);
  assert.ok(page[0].position.latitude);
  assert.deepEqual(engine.searchPlaces({ q: "없는장소" }).items, []);
  assert.throws(() => engine.searchPlaces({ q: "  " }).items, { code: "VALIDATION_FAILED" });
});

test("closed places leave search but stay reachable; suspended ones stay in search; guests see public data only", async () => {
  const { engine } = setup();
  assert.equal(engine.placeDetail("p8").place.businessStatus, "closed");
  assert.deepEqual(engine.searchPlaces({ q: "테이블" }).items, [], "closed: out of general search");
  assert.ok(engine.placeDetail("p8"), "closed: still reachable by link");
  assert.deepEqual(engine.searchPlaces({ q: "뚝섬 피크닉" }).items.map((place) => place.businessStatus), ["suspended"]);

  engine.logout();
  const [guest] = engine.searchPlaces({ q: "오후" }).items;
  assert.deepEqual([guest.savedByMe, guest.savedByFollowing, guest.savedMemberCount], [false, false, null]);
  assert.deepEqual(engine.followingPlacesInArea({
    bounds: { south: -90, north: 90, west: -180, east: 180 }, center: { latitude: 0, longitude: 0 }, limit: 10,
  }), { items: [], truncated: false });
  assert.deepEqual(engine.placeSavers("p1"), { items: [], nextCursor: null });
});

test("expired sessions are rejected and a broken local snapshot recovers to the initial demo", async () => {
  const { storage } = setup();
  const db = JSON.parse(storage.getItem(STORAGE_KEY)!);
  db.session.expiresAt = "2020-01-01T00:00:00Z";
  storage.setItem(STORAGE_KEY, JSON.stringify(db));
  const expired = new MockEngine(storage);
  assert.equal(
    expired.session().state,
    "anonymous",
  );
  await assert.rejects(patchRecord(expired, "p1", { saved: true }), {
    kind: "unauthenticated",
  });
  storage.setItem(STORAGE_KEY, "invalid json");
  const recovered = new MockEngine(storage);
  assert.equal(
    recovered.session().state,
    "authenticated",
  );
});

test("home map highlights: NEW from followed profiles' recent reviews for members, none for guests", () => {
  const { engine } = setup();
  const now = Date.parse(seedTime("2026-12-02T09:00:00Z"));
  const fresh = engine.placeHighlights(now).items.filter((item) => item.kind === "new");
  assert.ok(fresh.length > 0);
  assert.ok(fresh.every((item) => item.kind === "new" && item.reviewId && item.reviewCreatedAt));
  // One NEW per place.
  assert.equal(new Set(fresh.map(({ place }) => place.id)).size, fresh.length);
  engine.logout();
  assert.equal(engine.placeHighlights(now).items.filter((item) => item.kind === "new").length, 0);
});
