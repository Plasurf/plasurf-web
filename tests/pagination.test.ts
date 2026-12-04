import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";

function engine() {
  const data = new Map<string, string>();
  return new MockEngine({ removeItem: (key) => { data.delete(key); }, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } });
}

test("connection lists page by cursor without repeats and reject a broken cursor", () => {
  const mock = engine();
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = mock.profileConnections("friend-1", "followers", cursor, 5);
    assert.ok(page.items.length <= 5);
    ids.push(...page.items.map(({ id }) => id));
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  assert.ok(ids.length > 5);
  assert.equal(new Set(ids).size, ids.length);
  assert.throws(() => mock.profileConnections("friend-1", "followers", "oops"));
});
