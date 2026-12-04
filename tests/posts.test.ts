import type { NewPost } from "../src/lib/data/types";
import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { DataError } from "../src/lib/data/errors";

/** A post written in one attempt (each call is a new attempt). */
function newPost(store: MockEngine, post: Omit<NewPost, "attemptKey">) {
  return store.createPost({ ...post, attemptKey: crypto.randomUUID() }).post;
}

// Editing and deleting posts (lib/data/posts.ts): the author only, the place
// stays, an empty edit keeps the post, and an edit shows as 수정됨.

function setup() {
  const data = new Map<string, string>();
  return new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
}

function fails(run: () => unknown, code: string) {
  assert.throws(run, (error) => error instanceof DataError && error.code === code);
}

test("a new post is version 1 and not edited", () => {
  const store = setup();
  const post = newPost(store, { placeId: "p1", text: "처음 쓴 글", photoIds: [] });
  assert.equal(post.version, "1");
  assert.equal(post.updatedAt, post.createdAt);
  assert.deepEqual(store.getPost(post.id), post);
});

test("editing my post changes its text, bumps the version and keeps the place and order", () => {
  const store = setup();
  const older = newPost(store, { placeId: "p1", text: "먼저 쓴 글", photoIds: [] });
  store.shiftClock(1);
  const newer = newPost(store, { placeId: "p1", text: "나중에 쓴 글", photoIds: [] });
  store.shiftClock(1);
  const edited = store.updatePost(older.id, { text: "  고친 글  " });
  assert.equal(edited.text, "고친 글");
  assert.equal(edited.version, "2");
  assert.ok(edited.updatedAt > edited.createdAt);
  assert.equal(edited.createdAt, older.createdAt);
  assert.equal(edited.place.id, "p1");
  const ids = store.placePosts("p1").items.map(({ id }) => id);
  assert.ok(ids.indexOf(newer.id) < ids.indexOf(older.id), "still ordered by when it was posted");
});

test("an edit with nothing changed keeps the version", () => {
  const store = setup();
  const post = newPost(store, { placeId: "p1", text: "그대로", photoIds: [] });
  assert.equal(store.updatePost(post.id, { text: "그대로" }).version, "1");
});

test("an edit that leaves neither text nor photos fails and keeps the post", () => {
  const store = setup();
  const post = newPost(store, { placeId: "p1", text: "지우면 안 되는 글", photoIds: [] });
  fails(() => store.updatePost(post.id, { text: "   ", photoIds: [] }), "POST_EMPTY");
  assert.equal(store.getPost(post.id).text, "지우면 안 되는 글");
  fails(() => store.updatePost(post.id, { text: "가".repeat(2001) }), "POST_TOO_LONG");
  fails(() => store.updatePost(post.id, { photoIds: ["foreign"] }), "MEDIA_NOT_AVAILABLE");
  fails(() => store.updatePost(post.id, { text: "다른 장소", placeId: "p2" } as never), "VALIDATION_FAILED");
  assert.equal(store.getPost(post.id).place.id, "p1");
});

test("only the author edits or deletes; a missing post is not found", () => {
  const store = setup();
  const theirs = store.placePosts("p1").items.find((post) => post.author.id !== store.myProfile().id);
  assert.ok(theirs, "a friend's sample post at p1");
  fails(() => store.updatePost(theirs.id, { text: "남의 글" }), "POST_NOT_YOURS");
  fails(() => store.deletePost(theirs.id), "POST_NOT_YOURS");
  fails(() => store.updatePost("missing", { text: "없음" }), "POST_NOT_FOUND");
  fails(() => store.getPost("missing"), "POST_NOT_FOUND");
});

test("deleting my post removes it from the place", () => {
  const store = setup();
  const post = newPost(store, { placeId: "p1", text: "지울 글", photoIds: [] });
  store.deletePost(post.id);
  assert.ok(!store.placePosts("p1").items.some(({ id }) => id === post.id));
  fails(() => store.getPost(post.id), "POST_NOT_FOUND");
  fails(() => store.deletePost(post.id), "POST_NOT_FOUND");
});
