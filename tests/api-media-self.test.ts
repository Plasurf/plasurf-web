import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { api, ok } from "../src/lib/api/client";
import { media } from "../src/lib/data/media";
import { posts } from "../src/lib/data/posts";
import { profiles } from "../src/lib/data/profiles";
import { records } from "../src/lib/data/records";
import { relationships } from "../src/lib/data/relationships";
import { DataError } from "../src/lib/data/errors";
import "../src/lib/data/mock";

// Attached images that are not ready yet (409 MEDIA_NOT_READY) and relationship
// requests aimed at the current profile itself (403), through the member API.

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

const fails = (code: string, kind?: DataError["kind"]) => (error: unknown) =>
  error instanceof DataError && error.code === code && (!kind || error.kind === kind);

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
  "base64",
);
const photo = () => media.upload(new File([Uint8Array.from(PNG)], "photo.png", { type: "image/png" }));
/** An upload issued but never sent: the server still has it pending. */
const pending = async () =>
  (await ok(api.POST("/media/uploads", { body: { contentType: "image/png", sizeBytes: PNG.length } }))).mediaId;

test("an upload for HEIC is refused when issued (400 IMAGE_INVALID) with what to do", async () => {
  useEngine();
  const issued = await api.POST("/media/uploads", { body: { contentType: "image/heic", sizeBytes: 1024 } });
  assert.equal(issued.response.status, 400);
  assert.equal((issued.error as { code?: string } | undefined)?.code, "IMAGE_INVALID");
  // Through the data layer the message says what to do.
  await assert.rejects(media.upload(new File(["heic"], "IMG_0001.HEIC", { type: "image/heic" })), (error: Error) => error.message.includes("HEIC"));
  setMockEngine(undefined);
});

test("attaching an image still being prepared is 409 MEDIA_NOT_READY everywhere photos attach", async () => {
  useEngine();
  const waiting = await pending();
  await assert.rejects(profiles.updateMe({ photoId: waiting }), fails("MEDIA_NOT_READY", "conflict"));
  await assert.rejects(
    posts.create({ placeId: "p1", text: "필름", photoIds: [waiting], attemptKey: crypto.randomUUID() }),
    fails("MEDIA_NOT_READY", "conflict"),
  );
  const post = await posts.create({ placeId: "p1", text: "사진 없이", photoIds: [], attemptKey: crypto.randomUUID() });
  await assert.rejects(posts.update(post.id, { photoIds: [waiting] }), fails("MEDIA_NOT_READY", "conflict"));
  await assert.rejects(
    records.update("p2", { representativeRecord: { rating: 4, photoIds: [waiting] }, expectedReview: null }),
    fails("MEDIA_NOT_READY", "conflict"),
  );
  // Nothing was changed by the refused requests.
  assert.equal((await profiles.me()).photo, null);
  assert.equal((await posts.get(post.id)).photos.length, 0);
});

test("images: missing or someone else's is 400 before not ready; the next ready one attaches", async () => {
  const engine = useEngine();
  const waiting = await pending();
  await assert.rejects(profiles.updateMe({ photoId: "missing" }), fails("VALIDATION_FAILED", "invalid"));
  await assert.rejects(
    posts.create({ placeId: "p1", text: "섞임", photoIds: [waiting, "missing"], attemptKey: crypto.randomUUID() }),
    fails("VALIDATION_FAILED", "invalid"),
    "a 400 image wins over a pending one",
  );
  // The Mock panel's switch: the next attachment only.
  const ready = await photo();
  engine.setMediaNotReady(true);
  await assert.rejects(profiles.updateMe({ photoId: ready.id }), fails("MEDIA_NOT_READY"));
  assert.equal(engine.settings().mediaNotReady, false);
  assert.equal((await profiles.updateMe({ photoId: ready.id })).photo?.id, ready.id);
});

test("profile edit checks the photo before whether the username is free", async () => {
  useEngine();
  const waiting = await pending();
  const taken = "jiyoon.zip";
  await assert.rejects(profiles.updateMe({ username: taken }), fails("USERNAME_UNAVAILABLE"));
  await assert.rejects(profiles.updateMe({ username: taken, photoId: "missing" }), fails("VALIDATION_FAILED"));
  await assert.rejects(profiles.updateMe({ username: taken, photoId: waiting }), fails("MEDIA_NOT_READY"));
});

test("relationship requests aimed at the current profile itself are 403", async () => {
  useEngine();
  const { id } = await profiles.me();
  const forbidden = fails("FORBIDDEN", "forbidden");
  await assert.rejects(relationships.get(id), forbidden);
  await assert.rejects(relationships.follow(id), forbidden);
  await assert.rejects(relationships.unfollow(id), forbidden);
  await assert.rejects(relationships.setCloseFriend(id, true), forbidden);
  await assert.rejects(relationships.setCloseFriend(id, false), forbidden);
  await assert.rejects(relationships.block(id), forbidden);
  await assert.rejects(relationships.unblock(id), forbidden);
  // Someone who doesn't exist is still 404.
  await assert.rejects(relationships.follow("missing"), fails("NOT_FOUND", "notFound"));
});

test("upload addresses: 60 an hour per account, then 429 MEDIA_UPLOAD_RATE_LIMITED with Retry-After", async () => {
  useEngine();
  // Issues that are never sent count too.
  for (let i = 0; i < 60; i++) await pending();
  const refused = await api.POST("/media/uploads", { body: { contentType: "image/png", sizeBytes: PNG.length } });
  assert.equal(refused.response.status, 429);
  assert.equal((refused.error as { code?: string }).code, "MEDIA_UPLOAD_RATE_LIMITED");
  const wait = Number(refused.response.headers.get("Retry-After"));
  assert.ok(wait > 3500 && wait <= 3600, "until the oldest issue leaves the hour");
  // An invalid request is still 400: the request is checked first.
  const invalid = await api.POST("/media/uploads", { body: { contentType: "image/heic", sizeBytes: 1024 } });
  assert.equal(invalid.response.status, 400);
  // The screen says how long to wait.
  await assert.rejects(photo(), (error: unknown) =>
    fails("MEDIA_UPLOAD_RATE_LIMITED", "invalid")(error) && /60분 뒤에 다시 올려 주세요/.test((error as DataError).message));
  setMockEngine(undefined);
});
