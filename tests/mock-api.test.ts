import test from "node:test";
import assert from "node:assert/strict";
import {
  MockEngine,
  DEMO_CODE,
  STORAGE_KEY,
  consents,
} from "../src/lib/mock/engine";
import type {
  PlaceDetail,
  PlaceRecord,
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
const savedPath = "/api/v1/me/place-records/p1";

test("review text updates preserve previously attached photos", async () => {
  const { storage } = setup();
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const photos = [{ id: "old-photo", url: "/images/books.jpg" }];
  snapshot.accounts.demo.records.p3.representativeRecord.photos = photos;
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  const updated = await engine.request<PlaceRecord>(
    "PATCH",
    "/api/v1/me/place-records/p3",
    { representativeRecord: { rating: 5, review: "다시 들러도 좋았어요." } },
  );
  assert.deepEqual(updated.representativeRecord?.photos, photos);
});

test("writing and editing a review leaves place shortcuts unchanged", async () => {
  const { engine } = setup();
  await engine.request("PATCH", savedPath, {
    saved: true,
    memo: "오후 창가",
    visitStatus: "wantToGo",
    savedPlaceIconCode: "coffee",
    visibility: "private",
  });
  await engine.request("PATCH", savedPath, {
    representativeRecord: {
      rating: 4.5,
      review: "커피가 좋았어요.\n창가에서 읽는 책도.",
    },
  });
  const edited = await engine.request<PlaceRecord>("PATCH", savedPath, {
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
  await engine.request("PATCH", savedPath, { saved: true });
  await engine.request("PATCH", savedPath, { saved: true });
  await engine.request("DELETE", "/api/v1/auth/session");
  await assert.rejects(
    engine.request("GET", "/api/v1/me/place-records?view=saved"),
    { code: "AUTHENTICATION_REQUIRED", status: 401 },
  );
  const reloaded = new MockEngine(storage);
  await reloaded.request("POST", "/api/v1/auth/kakao/start");
  reloaded.simulateOAuthRedirect();
  const page = await reloaded.request<Schema["MyPlaceRecordPage"]>(
    "GET",
    "/api/v1/me/place-records?view=saved",
  );
  assert.equal(page.items.filter((e) => e.place.id === "p1").length, 1);
  const detail = await reloaded.request<PlaceDetail>(
    "GET",
    "/api/v1/places/p1",
  );
  assert.equal(detail.myRecord.saved, true);
  assert.equal(page.nextCursor, null);
});

test("unsaving clears the custom icon and preserves memo, visit state and representative record", async () => {
  const { engine } = setup();
  await engine.request("PATCH", savedPath, {
    saved: true,
    memo: "창가 자리",
    visitStatus: "visited",
    savedPlaceIconCode: "heart",
    representativeRecord: { rating: 4.5, review: "좋은 공간" },
  });
  const record = await engine.request<PlaceRecord>("PATCH", savedPath, {
    saved: false,
  });
  assert.equal(record.savedPlaceIconCode, null);
  assert.equal(record.memo, "창가 자리");
  assert.equal(record.visitStatus, "visited");
  assert.equal(record.representativeRecord?.rating, 4.5);
  const saved = await engine.request<Schema["MyPlaceRecordPage"]>(
    "GET",
    "/api/v1/me/place-records?view=saved",
  );
  const recorded = await engine.request<Schema["MyPlaceRecordPage"]>(
    "GET",
    "/api/v1/me/place-records?view=recorded",
  );
  assert.equal(
    saved.items.some((e) => e.place.id === "p1"),
    false,
  );
  assert.equal(
    recorded.items.some((e) => e.place.id === "p1"),
    true,
  );
  await assert.rejects(
    engine.request("PATCH", savedPath, { savedPlaceIconCode: "star" }),
    { code: "SAVED_PLACE_REQUIRED" },
  );
});

test("partial record updates preserve omitted fields and normalize an empty representative record to null", async () => {
  const { engine } = setup();
  await engine.request("PATCH", savedPath, {
    memo: "keep",
    representativeRecord: { rating: 5, review: "review" },
  });
  const first = await engine.request<PlaceRecord>("PATCH", savedPath, {
    representativeRecord: { rating: null },
  });
  assert.equal(first.representativeRecord?.review, "review");
  assert.equal(first.memo, "keep");
  assert.equal(first.saved, false);
  const second = await engine.request<PlaceRecord>("PATCH", savedPath, {
    representativeRecord: { review: null, photoIds: [] },
  });
  assert.equal(second.representativeRecord, null);
  assert.equal(second.memo, "keep");
  await assert.rejects(
    engine.request("PATCH", savedPath, {
      representativeRecord: { rating: 4.2 },
    }),
    { code: "VALIDATION_FAILED" },
  );
});

test("signup enforces verification and current consent versions, creates an isolated account and supports re-login", async () => {
  const { engine, storage } = setup();
  engine.selectIdentity("new");
  engine.simulateOAuthRedirect();
  assert.equal(
    (await engine.request<Session>("GET", "/api/v1/auth/session")).state,
    "signupRequired",
  );
  await assert.rejects(engine.request("GET", "/api/v1/places/p1"), {
    status: 401,
  });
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
  const empty = await engine.request<Schema["MyPlaceRecordPage"]>(
    "GET",
    "/api/v1/me/place-records?view=saved",
  );
  assert.deepEqual(empty.items, []);
  await engine.request("PATCH", savedPath, { saved: true });
  await engine.request("DELETE", "/api/v1/auth/session");
  const reloaded = new MockEngine(storage);
  reloaded.simulateOAuthRedirect();
  assert.equal(
    (
      await reloaded.request<Schema["MyPlaceRecordPage"]>(
        "GET",
        "/api/v1/me/place-records?view=saved",
      )
    ).items.length,
    1,
  );
});

test("name search returns matching locations, empty search results and consistent saved flags", async () => {
  const { engine } = setup();
  await engine.request("PATCH", savedPath, { saved: true });
  const page = await engine.request<Schema["PlaceSearchPage"]>(
    "GET",
    "/api/v1/places?query=오후",
  );
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].savedByMe, true);
  assert.ok(page.items[0].position.latitude);
  const empty = await engine.request<Schema["PlaceSearchPage"]>(
    "GET",
    "/api/v1/places?query=없는장소",
  );
  assert.deepEqual(empty, { items: [], nextCursor: null });
  await assert.rejects(engine.request("GET", "/api/v1/places?query="), {
    status: 400,
  });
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
  await assert.rejects(expired.request("PATCH", savedPath, { saved: true }), {
    status: 401,
  });
  storage.setItem(STORAGE_KEY, "invalid json");
  const recovered = new MockEngine(storage);
  assert.equal(
    (await recovered.request<Session>("GET", "/api/v1/auth/session")).state,
    "authenticated",
  );
});
