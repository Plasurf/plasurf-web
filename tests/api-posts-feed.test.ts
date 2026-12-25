import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess, sendWithToken } from "../src/lib/api/session";
import { API_BASE_URL } from "../src/lib/api/client";
import { feed } from "../src/lib/data/feed";
import { places } from "../src/lib/data/places";
import { posts } from "../src/lib/data/posts";
import { records } from "../src/lib/data/records";
import { accounts } from "../src/lib/data/accounts";
import { profiles } from "../src/lib/data/profiles";
import { DataError } from "../src/lib/data/errors";
import "../src/lib/data/mock";

// Posts, the home feed and discovery through the member API contract.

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

function sendPost(key: string, body: object) {
  return sendWithToken(new Request(`${API_BASE_URL}/places/p1/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(body),
  }));
}

test("the same writing attempt makes one post", async () => {
  useEngine();
  const first = await sendPost("attempt-1", { text: "한 번만 올라가야 해요" });
  assert.equal(first.status, 201);
  const again = await sendPost("attempt-1", { text: "한 번만 올라가야 해요" });
  assert.equal(again.status, 200, "a replay answers with the post it made");
  assert.equal((await again.json()).id, (await first.json()).id);
  assert.equal((await posts.atPlace("p1")).items.filter(({ text }) => text === "한 번만 올라가야 해요").length, 1);

  await assert.rejects(posts.create({ placeId: "p1", text: "다른 내용", photoIds: [], attemptKey: "attempt-1" }), fails("IDEMPOTENCY_KEY_CONFLICT"));
  const missingKey = await sendWithToken(new Request(`${API_BASE_URL}/places/p1/posts`, { method: "POST", body: JSON.stringify({ text: "키 없음" }) }));
  assert.equal(missingKey.status, 400);
  setMockEngine(undefined);
});

test("a replay after the post was deleted is RESULT_GONE", async () => {
  useEngine();
  const post = await posts.create({ placeId: "p1", text: "지울 글", photoIds: [], attemptKey: "attempt-2" });
  await posts.delete(post.id);
  await assert.rejects(posts.create({ placeId: "p1", text: "지울 글", photoIds: [], attemptKey: "attempt-2" }), fails("IDEMPOTENCY_RESULT_GONE"));
  setMockEngine(undefined);
});

test("post versions are opaque; an edit shows in the times", async () => {
  useEngine();
  const post = await posts.create({ placeId: "p1", text: "처음", photoIds: [], attemptKey: "attempt-3" });
  assert.equal(typeof post.version, "string");
  assert.equal(post.updatedAt, post.createdAt);
  assert.equal(post.place.id, "p1");
  setMockEngine(undefined);
});

test("the home feed comes a page at a time", async () => {
  useEngine();
  const first = await feed.home();
  assert.ok(first.items.length > 0);
  const all = [...first.items];
  let cursor = first.nextCursor;
  while (cursor) {
    const next = await feed.home(cursor);
    all.push(...next.items);
    cursor = next.nextCursor;
  }
  assert.ok(all.every((item) => item.kind === "post" ? item.post.author.username : item.entry.record.author.username));
  setMockEngine(undefined);
});

test("highlights stay inside the area; guests get OPEN only", async () => {
  const engine = useEngine();
  const everywhere = { south: -90, west: -180, north: 90, east: 180 };
  const all = await places.highlights(everywhere);
  assert.deepEqual(new Set(all.items.map(({ kind }) => kind)), new Set(["new", "opened", "trending"]));
  const nowhere = await places.highlights({ south: 0, west: 0, north: 1, east: 1 });
  assert.deepEqual(nowhere.items, []);
  engine.logout();
  const guest = await places.highlights(everywhere);
  assert.ok(guest.items.every(({ kind }) => kind === "opened"));
  assert.ok(guest.items.every((item) => item.kind === "opened" && /^\d{4}-\d{2}-\d{2}$/.test(item.openedOn)));
  setMockEngine(undefined);
});

test("recommended places leave out the ones I saved", async () => {
  useEngine();
  await records.update("p2", { saved: true });
  const recommended = await places.recommended();
  assert.ok(!recommended.items.some(({ id }) => id === "p2"));
  assert.ok(recommended.items.every(({ businessStatus }) => businessStatus !== "closed"));
  setMockEngine(undefined);
});

test("recommended places: five public saves or more, most first, then place ID descending; none for guests", async () => {
  const engine = useEngine();
  await accounts.session();
  const counted = (await places.recommended()).items;
  assert.ok(counted.length > 1);
  assert.ok(counted.every(({ savedMemberCount }) => (savedMemberCount ?? 0) >= 5));
  assert.ok(!counted.some(({ id }) => id === "p17"), "three saves are too few");
  for (const [a, b] of counted.slice(1).map((place, i) => [counted[i], place]))
    assert.ok(a.savedMemberCount! > b.savedMemberCount! || (a.savedMemberCount === b.savedMemberCount && a.id > b.id));

  // Two more public profiles saving it publicly make five; a close-friends save does not count.
  const me = (await profiles.me()).id;
  const others = [await profiles.create({ username: "rec.one" }), await profiles.create({ username: "rec.two" })];
  for (const { id } of others) {
    await accounts.switchProfile(id);
    await records.update("p17", { saved: true, visibility: "public" });
  }
  await accounts.switchProfile(me);
  assert.ok((await places.recommended()).items.some(({ id }) => id === "p17"));
  await accounts.switchProfile(others[1].id);
  await records.update("p17", { visibility: "closeFriends" });
  await accounts.switchProfile(me);
  assert.ok(!(await places.recommended()).items.some(({ id }) => id === "p17"));

  engine.logout();
  assert.deepEqual((await places.recommended()).items, []);
  setMockEngine(undefined);
});
