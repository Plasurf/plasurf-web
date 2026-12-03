import test from "node:test";
import assert from "node:assert/strict";
import { readAllPages } from "../src/lib/api/pagination";
import { MockEngine } from "../src/lib/mock/engine";
import type { Page, Schema } from "../src/lib/api/types";

function engine() {
  const data = new Map<string, string>();
  return new MockEngine({ removeItem: (key) => { data.delete(key); }, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } });
}

test("complete collections follow every cursor and reject a broken one", async () => {
  const mock = engine();
  // Connection lists are paged in the client contract: follow every cursor.
  const people = await readAllPages(async ({ cursor }) => mock.profileConnections("friend-1", "followers", cursor, 5));
  assert.ok(people.items.length > 5);
  assert.equal(new Set(people.items.map(({ id }) => id)).size, people.items.length);
  assert.throws(() => mock.profileConnections("friend-1", "followers", "oops"));
});

test("pagination stops on cancellation, rejects repeated cursors and never returns partial success", async () => {
  let calls = 0;
  await assert.rejects(readAllPages(async () => { calls++; return { items: [calls], nextCursor: "same" }; }), /다음 페이지/);
  assert.equal(calls, 2);
  const controller = new AbortController();
  calls = 0;
  await assert.rejects(readAllPages(async () => { calls++; controller.abort(); return { items: [], nextCursor: "next" }; }, controller.signal), { name: "AbortError" });
  assert.equal(calls, 1);
  await assert.rejects(readAllPages<number>(async ({ cursor }): Promise<Page<number>> => {
    if (cursor) throw new Error("page unavailable");
    return { items: [1], nextCursor: "next" };
  }), /page unavailable/);
});
