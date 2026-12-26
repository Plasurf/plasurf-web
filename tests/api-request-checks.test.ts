import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess, refreshAccess } from "../src/lib/api/session";
import { API_BASE_URL } from "../src/lib/api/client";
import { fakeFetch } from "../src/lib/api/fake/server";
import { accounts } from "../src/lib/data/accounts";
import { records } from "../src/lib/data/records";
import "../src/lib/data/mock";

// How the fake server checks requests, as the member API does (issue #15).

async function signedIn() {
  const data = new Map<string, string>();
  const engine = new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
  engine.setLatency(0);
  setMockEngine(engine);
  forgetAccess();
  await accounts.session();
  const token = (await refreshAccess())!.accessToken;
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const response = await fakeFetch(new Request(`${API_BASE_URL}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }));
    return { status: response.status, body: await response.json().catch(() => undefined) };
  };
  return { engine, call };
}

test("the same query parameter twice is 400", async () => {
  const { call } = await signedIn();
  assert.equal((await call("GET", "/places?q=a&q=b")).status, 400);
  assert.equal((await call("GET", "/discovery/places?limit=5&limit=6")).status, 400);
  setMockEngine(undefined);
});

test("text UTF-8 cannot store is refused, not cleaned: a NUL or an unpaired surrogate", async () => {
  const { call } = await signedIn();
  for (const nickname of ["a\u0000b", "a\uD800b"]) {
    const answer = await call("PATCH", "/me/profile", JSON.stringify({ nickname }).replace("\\ud800", "\\uD800"));
    assert.equal(answer.status, 400, JSON.stringify(nickname));
    assert.equal(answer.body.code, "VALIDATION_FAILED");
  }
  assert.equal((await call("GET", "/places?q=%00")).status, 400);
  // A whole emoji (a surrogate pair) is fine.
  assert.equal((await call("PATCH", "/me/profile", { nickname: "파도🌊" })).status, 200);
  setMockEngine(undefined);
});

test("profile and post edits: an empty body, an undefined field or a refused null is 400", async () => {
  const { engine, call } = await signedIn();
  for (const body of [{}, { nickname: "a", extra: 1 }, { username: null }, { visibility: null }])
    assert.equal((await call("PATCH", "/me/profile", body)).status, 400, JSON.stringify(body));
  const { post } = engine.createPost({ placeId: "p1", text: "고칠 글", photoIds: [], attemptKey: "edit-check" });
  for (const body of [{}, { text: "a", extra: 1 }, { photoIds: null }])
    assert.equal((await call("PATCH", `/posts/${post.id}`, body)).status, 400, JSON.stringify(body));
  assert.equal((await call("PATCH", `/posts/${post.id}`, { text: "고친 글" })).status, 200);
  setMockEngine(undefined);
});

test("a writing key is 1–255 characters", async () => {
  const { call } = await signedIn();
  const write = (key: string) => call("POST", "/places/p1/posts", { text: "글" }, { "Idempotency-Key": key });
  assert.equal((await write("k".repeat(256))).status, 400);
  assert.equal((await write("k".repeat(255))).status, 201);
  setMockEngine(undefined);
});

test("only the author learns whether a post is restricted", async () => {
  const { engine, call } = await signedIn();
  const { post } = engine.createPost({ placeId: "p1", text: "내 글", photoIds: [], attemptKey: "restricted-check" });
  assert.equal((await call("GET", `/posts/${post.id}`)).body.restricted, false);
  const others = (await call("GET", "/places/p1/posts")).body.items.filter((item: { author: { id: string } }) => item.author.id !== post.author.id);
  assert.ok(others.length > 0 && others.every((item: object) => !("restricted" in item)));
  setMockEngine(undefined);
});

test("savers: `visible` lists every save I may see, mine first when newest; `following` only people I follow", async () => {
  const { call } = await signedIn();
  await records.update("p14", { saved: true, visibility: "public" });
  const me = (await call("GET", "/me/profile")).body.id;
  const visible = (await call("GET", "/places/p14/savers")).body.items.map(({ id }: { id: string }) => id);
  assert.equal(visible[0], me);
  const following = (await call("GET", "/places/p14/savers?scope=following")).body.items.map(({ id }: { id: string }) => id);
  assert.ok(!following.includes(me));
  assert.equal((await call("GET", "/places/p14/savers?scope=")).status, 400);
  setMockEngine(undefined);
});

test("a bad cursor is 400 before a missing target is 404", async () => {
  const { call } = await signedIn();
  for (const path of [
    "/profiles/nope/connections?direction=followers&cursor=bad",
    "/profiles/nope/saved-places?cursor=bad",
    "/places/nope/posts?cursor=bad",
    "/places/nope/savers?cursor=bad",
    "/places/nope/representative-reviews?scope=following&cursor=bad",
  ]) {
    const answer = await call("GET", path);
    assert.equal(answer.status, 400, path);
    assert.equal(answer.body.code, "INVALID_CURSOR", path);
  }
  setMockEngine(undefined);
});

test("a page cursor follows the last item: a post added in front between pages does not come back", async () => {
  const { engine, call } = await signedIn();
  for (let i = 0; i < 24; i++) engine.createPost({ placeId: "p2", text: `글 ${i}`, photoIds: [], attemptKey: `page-${i}` });
  const first = (await call("GET", "/places/p2/posts?limit=10")).body;
  engine.createPost({ placeId: "p2", text: "사이에 올린 글", photoIds: [], attemptKey: "page-new" });
  const second = (await call("GET", `/places/p2/posts?limit=10&cursor=${encodeURIComponent(first.nextCursor)}`)).body;
  const ids = [...first.items, ...second.items].map(({ id }: { id: string }) => id);
  assert.equal(new Set(ids).size, ids.length, "no post twice");
  assert.ok(!second.items.some(({ text }: { text: string }) => text === "사이에 올린 글"));
  setMockEngine(undefined);
});

test("a cursor is good only for its own path and conditions; a changed one is 400 INVALID_CURSOR", async () => {
  const { engine, call } = await signedIn();
  for (let i = 0; i < 12; i++) engine.createPost({ placeId: "p2", text: `글 ${i}`, photoIds: [], attemptKey: `bound-${i}` });
  const { nextCursor } = (await call("GET", "/places/p2/posts?limit=5")).body;
  assert.ok(nextCursor);
  assert.equal((await call("GET", `/places/p2/posts?limit=5&cursor=${encodeURIComponent(nextCursor)}`)).status, 200);
  for (const path of [`/places/p3/posts?limit=5&cursor=${encodeURIComponent(nextCursor)}`, `/places/p2/posts?limit=5&cursor=${encodeURIComponent(nextCursor)}x`]) {
    const answer = await call("GET", path);
    assert.equal(answer.status, 400, path);
    assert.equal(answer.body.code, "INVALID_CURSOR", path);
  }
  setMockEngine(undefined);
});
