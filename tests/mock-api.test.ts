import test from "node:test";
import assert from "node:assert/strict";
import {
  MockEngine,
  DEMO_CODE,
  STORAGE_KEY,
  consents,
} from "../src/lib/mock/engine";
import type {
  ReviewFeedEntry,
  Page,
  PlaceDetail,
  PlaceRecord,
  RecordPatch,
  NewPost,
  Post,
  Schema,
  Session,
} from "../src/lib/api/types";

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
const savedPath = "p1";
// The records store methods (lib/data/records.ts), promise-returning so the
// tests can await and reject them like before.
const patchRecord = async (store: MockEngine, id: string, patch: RecordPatch) => store.updatePlaceRecord(id, patch);
const myRecords = async (store: MockEngine, view: "saved" | "recorded") => store.myPlaceRecords(view);
const friendReviewsPage = async (store: MockEngine, id: string) => ({ items: store.friendReviews(id), nextCursor: null });
// Feed and post store methods (lib/data/feed.ts, posts.ts), promise-returning.
const createPost = async (store: MockEngine, post: Partial<NewPost>) => store.createPost(post as NewPost);
const reviewFeed = async (store: MockEngine) => ({ items: store.feedReviews(), nextCursor: null });
const feedPosts = async (store: MockEngine) => ({ items: store.homeFeed().flatMap((item) => item.kind === "post" ? [item.post] : []), nextCursor: null });
const placePostsPage = async (store: MockEngine, placeId: string) => ({ items: store.placePosts(placeId), nextCursor: null });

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
  await assert.rejects(createPost(engine, { text: "필름", photoIds: ["foreign"], placeId: "p1" }), { code: "MEDIA_NOT_AVAILABLE" });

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
  const profilePath = `/api/v1/profiles/${demo.profile.id}`;
  const savedPlaces = await reloaded.request<Schema["ProfileSavedPlacePage"]>("GET", `${profilePath}/saved-places`);
  assert.equal(savedPlaces.items.find(({ id }) => id === "p1")?.effectiveIconCode, "heart");
  assert.equal(savedPlaces.items.some(({ id }) => id === "p2"), false);
  assert.deepEqual(await reloaded.request("GET", `${profilePath}/places/p1/representative-record`), reviews.items[0]);
  await assert.rejects(reloaded.request("GET", `${profilePath}/places/p2/representative-record`), { status: 404 });
  await reloaded.request("DELETE", "/api/v1/me/following/profile-demo");
  assert.deepEqual((await feedPosts(reloaded)).items, []);
  assert.deepEqual(await reloaded.request("GET", `${profilePath}/places/p1/representative-record`), reviews.items[0]);

  const privateSnapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  privateSnapshot.accounts.demo.profile.visibility = "private";
  storage.setItem(STORAGE_KEY, JSON.stringify(privateSnapshot));
  const privateReader = new MockEngine(storage);
  assert.deepEqual((await privateReader.request<Schema["ProfileSavedPlacePage"]>("GET", `${profilePath}/saved-places`)).items, []);
  await assert.rejects(privateReader.request("GET", `${profilePath}/places/p1/representative-record`), { status: 404 });
});

test("connection pages match profile counts, follow changes and list visibility", async () => {
  const { engine, storage } = setup();
  async function connections(profileId: string, direction: "followers" | "following") {
    const people: Schema["ProfileInfo"][] = [];
    let cursor: string | null = null;
    do {
      const page: Schema["ProfileConnectionPage"] = await engine.request(
        "GET",
        `/api/v1/profiles/${profileId}/connections?direction=${direction}&limit=7${cursor ? `&cursor=${cursor}` : ""}`,
      );
      people.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    assert.equal(new Set(people.map((person) => person.id)).size, people.length);
    return people;
  }
  const me = await engine.request<Schema["MemberProfile"]>("GET", "/api/v1/me/profile");
  assert.equal((await connections(me.id, "followers")).length, me.followerCount);
  assert.equal((await connections(me.id, "following")).length, me.followingCount);
  const before = await engine.request<Schema["OtherProfile"]>("GET", "/api/v1/profiles/suggested-hana");
  assert.equal((await connections("suggested-hana", "followers")).length, before.profile.followerCount);
  assert.equal((await connections("suggested-hana", "following")).length, before.profile.followingCount);
  await engine.request("POST", "/api/v1/profiles/suggested-hana/follow");
  await engine.request("POST", "/api/v1/profiles/suggested-hana/follow");
  const followers = await connections("suggested-hana", "followers");
  assert.equal(followers.length, before.profile.followerCount + 1);
  assert.equal(followers.filter((profile) => profile.id === me.id).length, 1);
  assert.equal((await connections(me.id, "following")).length, me.followingCount + 1);
  const reloaded = new MockEngine(storage);
  assert.equal((await reloaded.request<Schema["ProfileConnectionPage"]>(
    "GET", `/api/v1/profiles/${me.id}/connections?direction=following`,
  )).items.length, me.followingCount + 1);
  await engine.request("DELETE", "/api/v1/me/following/suggested-hana");
  assert.equal((await connections(me.id, "following")).length, me.followingCount);
  for (const suffix of ["direction=invalid", "direction=following&cursor=bad", "direction=followers&limit=0"])
    await assert.rejects(engine.request("GET", `/api/v1/profiles/${me.id}/connections?${suffix}`), {status: 400});
  await assert.rejects(engine.request("GET", "/api/v1/profiles/missing/connections?direction=followers"), {status: 404});
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  snapshot.accounts.hidden = {
    ...snapshot.accounts.demo,
    profile: {...snapshot.accounts.demo.profile, id: "hidden-profile", username: "hidden", visibility: "private"},
    followingIds: [],
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const privateEngine = new MockEngine(storage);
  await assert.rejects(privateEngine.request("GET", "/api/v1/profiles/hidden-profile/connections?direction=followers"), {status: 403});
});

test("profile search prioritizes exact usernames and excludes restricted profiles", async () => {
  const { storage } = setup();
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const demo = snapshot.accounts.demo;
  snapshot.accounts.partial = {
    ...demo,
    profile: { ...demo.profile, id: "partial", username: "a.jiyoon.zip" },
  };
  snapshot.accounts.restricted = {
    ...demo,
    profile: { ...demo.profile, id: "restricted", username: "b.jiyoon.zip", restricted: true },
  };
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  const path = "/api/v1/profiles?query=JIYOON.ZIP&limit=1";
  const first = await engine.request<Schema["ProfilePage"]>("GET", path);
  assert.deepEqual(first.items.map((profile) => profile.username), ["jiyoon.zip"]);
  assert.ok(first.nextCursor);
  const second = await engine.request<Schema["ProfilePage"]>("GET", `${path}&cursor=${first.nextCursor}`);
  assert.deepEqual(second.items.map((profile) => profile.username), ["a.jiyoon.zip"]);
  assert.equal(second.nextCursor, null);
  const nickname = await engine.request<Schema["ProfilePage"]>("GET", `/api/v1/profiles?query=${encodeURIComponent("지윤")}`);
  assert.deepEqual(nickname.items, []);
  await assert.rejects(engine.request("GET", "/api/v1/profiles?query="), { status: 400 });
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
  const path = "/api/v1/profiles/suggested-hana";
  const profile = await engine.request<Schema["OtherProfile"]>("GET", path);
  assert.equal(profile.viewer?.following, false);
  const saved = await engine.request<Schema["ProfileSavedPlacePage"]>(
    "GET",
    `${path}/saved-places`,
  );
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
  const record = await engine.request<Schema["RepresentativeRecord"]>(
    "GET",
    `${path}/places/p6/representative-record`,
  );
  assert.equal(record.author.id, "suggested-hana");
  assert.notEqual(record.review, "내 비공개 기록");
  await engine.request("POST", `${path}/follow`);
  await engine.request("DELETE", "/api/v1/me/following/suggested-hana");
  assert.deepEqual(await engine.request("GET", `${path}/saved-places`), saved);
  assert.deepEqual(
    await engine.request("GET", `${path}/places/p6/representative-record`),
    record,
  );
  const own = engine.placeDetail("p6");
  assert.equal(own.myRecord?.memo, "나만의 메모");
  assert.equal(own.myRecord?.savedPlaceIconCode, "heart");
  assert.equal(own.myRecord?.representativeRecord?.review, "내 비공개 기록");
});

test("public record reads work independently of saving and distinguish an empty collection from missing records", async () => {
  const { engine } = setup();
  const saved = await engine.request<Schema["ProfileSavedPlacePage"]>(
    "GET",
    "/api/v1/profiles/friend-3/saved-places",
  );
  assert.deepEqual(saved, { items: [], nextCursor: null });
  const record = await engine.request<Schema["RepresentativeRecord"]>(
    "GET",
    "/api/v1/profiles/friend-3/places/p5/representative-record",
  );
  assert.equal(record.author.id, "friend-3");
  for (const path of [
    "/api/v1/profiles/missing/saved-places",
    "/api/v1/profiles/missing/places/p6/representative-record",
    "/api/v1/profiles/suggested-hana/places/p1/representative-record",
  ]) {
    await assert.rejects(engine.request("GET", path), { status: 404 });
  }
  await engine.request("DELETE", "/api/v1/auth/session");
  await assert.rejects(
    engine.request("GET", "/api/v1/profiles/suggested-hana/saved-places"),
    { status: 401 },
  );
});

test("follow recommendations persist once, update the following feed and can be reversed without changing place records", async () => {
  const { storage } = setup();
  const oldSnapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  delete oldSnapshot.accounts.demo.followingIds;
  oldSnapshot.accounts.demo.profile.followingCount = 18;
  storage.setItem(STORAGE_KEY, JSON.stringify(oldSnapshot));
  const engine = new MockEngine(storage);
  const before = await engine.request<Schema["MemberProfile"]>(
    "GET",
    "/api/v1/me/profile",
  );
  assert.equal(before.followingCount, 3);
  const records = await myRecords(engine, "saved");
  const path = "/api/v1/profiles/suggested-hana";
  const candidate = await engine.request<Schema["OtherProfile"]>("GET", path);
  assert.equal(candidate.viewer?.following, false);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await engine.request("POST", `${path}/follow`), {
      status: "following",
    });
  }
  const reloaded = new MockEngine(storage);
  assert.equal(
    (
      await reloaded.request<Schema["MemberProfile"]>(
        "GET",
        "/api/v1/me/profile",
      )
    ).followingCount,
    before.followingCount + 1,
  );
  const followed = await reloaded.request<Schema["OtherProfile"]>("GET", path);
  assert.equal(followed.viewer?.following, true);
  assert.equal(
    followed.profile.followerCount,
    candidate.profile.followerCount + 1,
  );
  const feed = await reviewFeed(reloaded);
  assert.equal(
    feed.items.filter((item) => item.record.author.id === "suggested-hana")
      .length,
    1,
  );
  for (let i = 0; i < 2; i++)
    await reloaded.request("DELETE", "/api/v1/me/following/suggested-hana");
  assert.equal(
    (
      await reloaded.request<Schema["MemberProfile"]>(
        "GET",
        "/api/v1/me/profile",
      )
    ).followingCount,
    before.followingCount,
  );
  assert.deepEqual(await reloaded.request("GET", path), candidate);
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
  await engine.request("POST", "/api/v1/profiles/suggested-hana/follow");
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
      await engine.request<Schema["NotificationPage"]>(
        "GET",
        "/api/v1/me/notifications",
      )
    ).items,
    [],
  );
  await assert.rejects(
    engine.request("POST", "/api/v1/profiles/missing/follow"),
    { status: 404 },
  );
  await assert.rejects(
    engine.request("POST", "/api/v1/profiles/other-profile/follow"),
    { status: 409 },
  );
  assert.equal(
    (await engine.request<Schema["MemberProfile"]>("GET", "/api/v1/me/profile"))
      .followingCount,
    1,
  );
  snapshot.session.accountId = "demo";
  snapshot.session.profileId = snapshot.accounts.demo.profile.id;
  const latest = JSON.parse(storage.getItem(STORAGE_KEY)!);
  latest.session = snapshot.session;
  storage.setItem(STORAGE_KEY, JSON.stringify(latest));
  assert.equal(
    (
      await new MockEngine(storage).request<Schema["OtherProfile"]>(
        "GET",
        "/api/v1/profiles/suggested-hana",
      )
    ).viewer?.following,
    false,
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
  const before = await engine.request("GET", "/api/v1/me/profile");
  rejectWrites = true;
  await assert.rejects(
    engine.request("POST", "/api/v1/profiles/suggested-hana/follow"),
    { code: "STORAGE_UNAVAILABLE" },
  );
  assert.deepEqual(await engine.request("GET", "/api/v1/me/profile"), before);
  assert.equal(
    (
      await engine.request<Schema["OtherProfile"]>(
        "GET",
        "/api/v1/profiles/suggested-hana",
      )
    ).viewer?.following,
    false,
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

function photoUpload() {
  const form = new FormData();
  const bytes = Uint8Array.from(
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
      "base64",
    ),
  );
  form.set("file", new Blob([bytes], { type: "image/png" }), "photo.png");
  return form;
}

test("profile photos persist after reload, survive text-only edits and can be removed without changing place records", async () => {
  const { engine, storage } = setup();
  const before = await engine.request<Schema["MemberProfile"]>(
    "GET",
    "/api/v1/me/profile",
  );
  const places = await myRecords(engine, "saved");
  const photo = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
  const updated = await engine.request<Schema["MemberProfile"]>(
    "PATCH",
    "/api/v1/me/profile",
    { photoId: photo.id, nickname: "사진 있는 서퍼" },
  );
  assert.equal(updated.photo?.id, photo.id);
  assert.ok(updated.photo?.url.startsWith("data:image/png;base64,"));
  assert.equal(updated.username, before.username);
  assert.equal(updated.followingCount, before.followingCount);
  const reloaded = new MockEngine(storage);
  assert.deepEqual(
    await reloaded.request("GET", "/api/v1/me/profile"),
    updated,
  );
  const edited = await reloaded.request<Schema["MemberProfile"]>(
    "PATCH",
    "/api/v1/me/profile",
    { bio: "새로운 소개" },
  );
  assert.deepEqual(edited.photo, updated.photo);
  const removed = await reloaded.request<Schema["MemberProfile"]>(
    "PATCH",
    "/api/v1/me/profile",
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
      await new MockEngine(storage).request<Schema["MemberProfile"]>(
        "GET",
        "/api/v1/me/profile",
      )
    ).photo,
    null,
  );
});

test("invalid or another account's profile photo leaves all profile fields unchanged", async () => {
  const { engine, storage } = setup();
  const before = await engine.request("GET", "/api/v1/me/profile");
  await assert.rejects(
    engine.request("PATCH", "/api/v1/me/profile", {
      photoId: "missing",
      nickname: "반영되면 안 되는 이름",
    }),
    { code: "MEDIA_NOT_AVAILABLE" },
  );
  assert.deepEqual(await engine.request("GET", "/api/v1/me/profile"), before);
  const photo = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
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
  const original = await other.request("GET", "/api/v1/me/profile");
  await assert.rejects(
    other.request("PATCH", "/api/v1/me/profile", {
      photoId: photo.id,
      bio: "반영되면 안 되는 소개",
    }),
    { code: "MEDIA_NOT_AVAILABLE" },
  );
  assert.deepEqual(await other.request("GET", "/api/v1/me/profile"), original);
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
  const first = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
  const second = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
  const before = await engine.request<Schema["MemberProfile"]>(
    "PATCH",
    "/api/v1/me/profile",
    { photoId: first.id },
  );
  rejectWrites = true;
  await assert.rejects(
    engine.request("PATCH", "/api/v1/me/profile", {
      photoId: second.id,
      nickname: "저장에 실패할 이름",
    }),
    { code: "STORAGE_UNAVAILABLE" },
  );
  assert.deepEqual(await engine.request("GET", "/api/v1/me/profile"), before);
  assert.deepEqual(
    await new MockEngine(storage).request("GET", "/api/v1/me/profile"),
    before,
  );
  rejectWrites = false;
  const retried = await engine.request<Schema["MemberProfile"]>(
    "PATCH",
    "/api/v1/me/profile",
    { photoId: second.id },
  );
  assert.equal(retried.photo?.id, second.id);
});

test("photo-only posts retain image order after reload and can remove individual photos", async () => {
  const { engine, storage } = setup();
  const first = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
  const second = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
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
  const uploaded = await engine.request<Schema["UploadedMedia"]>(
    "POST",
    "/api/v1/media",
    photoUpload(),
  );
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
    { code: "MEDIA_NOT_AVAILABLE" },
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
    { code: "MEDIA_NOT_AVAILABLE" },
  );
});

test("mock media upload validates file type, size and image signature", async () => {
  const { engine } = setup();
  await assert.rejects(
    engine.request("POST", "/api/v1/media", new FormData()),
    { code: "IMAGE_INVALID" },
  );
  for (const [file, code] of [
    [new Blob(["text"], { type: "text/plain" }), "IMAGE_TYPE_UNSUPPORTED"],
    [new Blob(["broken image"], { type: "image/png" }), "IMAGE_INVALID"],
    [
      new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], { type: "image/png" }),
      "IMAGE_TOO_LARGE",
    ],
  ] as const) {
    const form = new FormData();
    form.set("file", file, "photo");
    await assert.rejects(engine.request("POST", "/api/v1/media", form), {
      code,
    });
  }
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
  await engine.request("DELETE", "/api/v1/auth/session");
  await assert.rejects(
    myRecords(engine, "saved"),
    { code: "AUTHENTICATION_REQUIRED", status: 401 },
  );
  const reloaded = new MockEngine(storage);
  await reloaded.request("POST", "/api/v1/auth/kakao/start");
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
    { code: "SAVED_PLACE_REQUIRED" },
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
    { code: "RATING_INVALID" },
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
  await assert.rejects(patchRecord(engine, "p4", { representativeRecord: { review: "😀".repeat(2001) } }), { code: "REVIEW_TOO_LONG" });
  await assert.rejects(patchRecord(engine, "p4", { memo: "가".repeat(501) }), { code: "MEMO_TOO_LONG" });
});

test("signup enforces verification and current consent versions, creates an isolated account and supports re-login", async () => {
  const { engine, storage } = setup();
  engine.selectIdentity("new");
  engine.simulateOAuthRedirect();
  assert.equal(
    (await engine.request<Session>("GET", "/api/v1/auth/session")).state,
    "signupRequired",
  );
  // Before signing up, places are public information only (policy).
  const guestView = engine.placeDetail("p1");
  assert.equal(guestView.myRecord, null);
  assert.equal(guestView.savedMemberCount, null);
  const body = {
    email: "new@example.com",
    username: "new.surfer",
    nickname: null,
    acceptedConsents: consents.map((c) => ({ key: c.key, version: c.version })),
  };
  await assert.rejects(engine.request("POST", "/api/v1/signup", body), {
    code: "EMAIL_NOT_VERIFIED",
  });
  await engine.request("POST", "/api/v1/signup/email-challenges", {
    email: body.email,
  });
  await assert.rejects(
    engine.request("POST", "/api/v1/signup/email-verifications", {
      email: body.email,
      code: "000000",
    }),
    { code: "INVALID_OR_EXPIRED_CODE" },
  );
  await assert.rejects(
    engine.request("POST", "/api/v1/signup/email-challenges", {
      email: body.email,
    }),
    { status: 429 },
  );
  await engine.request("POST", "/api/v1/signup/email-verifications", {
    email: body.email,
    code: DEMO_CODE,
  });
  await assert.rejects(
    engine.request("POST", "/api/v1/signup", {
      ...body,
      acceptedConsents: [{ key: "privacy", version: "old" }],
    }),
    { code: "CONSENTS_CHANGED" },
  );
  const session = await engine.request<Session>("POST", "/api/v1/signup", body);
  assert.equal(session.state, "authenticated");
  const empty = await myRecords(engine, "saved");
  assert.deepEqual(empty.items, []);
  await patchRecord(engine, "p1", { saved: true });
  await engine.request("DELETE", "/api/v1/auth/session");
  const reloaded = new MockEngine(storage);
  reloaded.simulateOAuthRedirect();
  assert.equal(
    (
      await myRecords(reloaded, "saved")
    ).items.length,
    1,
  );
});

test("name search returns matching locations, empty search results and consistent saved flags", async () => {
  const { engine } = setup();
  await patchRecord(engine, "p1", { saved: true });
  const page = engine.searchPlaces("오후");
  assert.equal(page.length, 1);
  assert.equal(page[0].savedByMe, true);
  assert.ok(page[0].position.latitude);
  assert.deepEqual(engine.searchPlaces("없는장소"), []);
  assert.throws(() => engine.searchPlaces("  "), { code: "SEARCH_QUERY_REQUIRED" });
});

test("closed places leave search but stay reachable; suspended ones stay in search; guests see public data only", async () => {
  const { engine } = setup();
  assert.equal(engine.placeDetail("p8").place.businessStatus, "closed");
  assert.deepEqual(engine.searchPlaces("테이블"), [], "closed: out of general search");
  assert.ok(engine.placeDetail("p8"), "closed: still reachable by link");
  assert.deepEqual(engine.searchPlaces("뚝섬 피크닉").map((place) => place.businessStatus), ["suspended"]);

  await engine.request("DELETE", "/api/v1/auth/session");
  const [guest] = engine.searchPlaces("오후");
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
    (await expired.request<Session>("GET", "/api/v1/auth/session")).state,
    "anonymous",
  );
  await assert.rejects(patchRecord(expired, "p1", { saved: true }), {
    status: 401,
  });
  storage.setItem(STORAGE_KEY, "invalid json");
  const recovered = new MockEngine(storage);
  assert.equal(
    (await recovered.request<Session>("GET", "/api/v1/auth/session")).state,
    "authenticated",
  );
});
