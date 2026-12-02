import test from "node:test";
import assert from "node:assert/strict";
import { readAllPages } from "../src/lib/api/pagination";
import { MockEngine } from "../src/lib/mock/engine";
import type { Page, Schema } from "../src/lib/api/types";

function engine() {
  const data = new Map<string, string>();
  return new MockEngine({ removeItem: (key) => { data.delete(key); }, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } });
}

test("complete collections retain places after the first page and preserve their record state", async () => {
  const mock = engine();
  const first = await mock.request<Schema["MyPlaceRecordPage"]>("GET", "/api/v1/me/place-records?view=saved&limit=1");
  assert.equal(first.items.length, 1);
  assert.ok(first.nextCursor);
  const calls: string[] = [];
  const complete = await readAllPages<Schema["MyPlaceRecordEntry"]>(async ({ cursor }) => {
    const path = `/api/v1/me/place-records?view=saved&limit=1${cursor ? `&cursor=${cursor}` : ""}`;
    calls.push(path);
    return mock.request("GET", path);
  });
  assert.ok(calls.length > 1);
  assert.equal(new Set(complete.items.map(({ place }) => place.id)).size, complete.items.length);
  assert.equal(complete.nextCursor, null);
  assert.ok(complete.items.every(({ record }) => record.saved));
  const places = await readAllPages<Schema["ProfileSavedPlace"]>(({ cursor }) => mock.request("GET", `/api/v1/profiles/friend-1/saved-places?limit=1${cursor ? `&cursor=${cursor}` : ""}`));
  assert.ok(places.items.length > 1);
  await assert.rejects(mock.request("GET", "/api/v1/me/place-records?view=saved&cursor=oops"));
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
