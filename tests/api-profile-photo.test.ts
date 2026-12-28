import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine, STORAGE_KEY } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { relationships } from "../src/lib/data/relationships";
import "../src/lib/data/mock";

// Profile photos (API: 프로필 사진 열람): the rule for opening the profile, the
// viewer's own account's active profiles even while restricted, and a 404
// shown as the default image instead of failing the list.

const PHOTO = "avatar-minsu";

function engineWith(change: (snapshot: { accounts: Record<string, { blockedIds: string[] }> }) => void) {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  new MockEngine(storage); // writes the seed
  const snapshot = JSON.parse(storage.getItem(STORAGE_KEY)!);
  const demo = snapshot.accounts.demo;
  const add = (key: string, profile: object, more: object = {}) =>
    (snapshot.accounts[key] = { ...demo, ...more, profile: { ...demo.profile, photoId: PHOTO, ...profile }, blockedIds: [] });
  add("hidden", { id: "hidden-profile", username: "hidden.one", restricted: true }, { ownerId: undefined, id: "hidden" });
  add("sibling", { id: "sibling-profile", username: "sibling.one", restricted: true }, { ownerId: "demo" });
  change(snapshot);
  storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  const engine = new MockEngine(storage);
  engine.setLatency(0);
  return engine;
}

test("a profile photo opens as the profile does; my account's restricted profile still does", () => {
  const engine = engineWith(({ accounts }) => void accounts.demo.blockedIds.push("friend-2"));
  assert.ok(engine.profilePhotoUrl("friend-2", PHOTO), "a blocked profile's photo opens");
  assert.throws(() => engine.profilePhotoUrl("friend-2", "other-photo"), { code: "NOT_FOUND" }, "not its current photo");
  assert.throws(() => engine.profilePhotoUrl("hidden-profile", PHOTO), { code: "NOT_FOUND" }, "a hidden profile's photo");
  assert.ok(engine.profilePhotoUrl("sibling-profile", PHOTO), "my account's profile under restriction");
  assert.throws(() => engine.profilePhotoUrl("missing", PHOTO), { code: "NOT_FOUND" });
});

test("a hidden profile in my block list comes without a photo, and the list still loads", async () => {
  const engine = engineWith(({ accounts }) => void accounts.demo.blockedIds.push("friend-2", "hidden-profile"));
  setMockEngine(engine);
  forgetAccess();
  const blocked = await relationships.blocked();
  const byId = Object.fromEntries(blocked.map((profile) => [profile.id, profile]));
  assert.equal(byId["hidden-profile"]?.photo, null, "the default image");
  assert.ok(byId["friend-2"]?.photo?.url, "a visible blocked profile keeps its photo");
  setMockEngine(undefined);
});
