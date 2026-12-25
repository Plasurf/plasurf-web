import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_CODE, MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { API_BASE_URL } from "../src/lib/api/client";
import { fakeFetch } from "../src/lib/api/fake/server";
import { forgetAccess, refreshAccess, setAccess, tabProfileId } from "../src/lib/api/session";
import { accounts } from "../src/lib/data/accounts";
import { profiles } from "../src/lib/data/profiles";
import { records } from "../src/lib/data/records";
import { relationships } from "../src/lib/data/relationships";
import { DataError } from "../src/lib/data/errors";

// Several profiles on one account (policy: 여러 프로필 사용, 개별 프로필 삭제).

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

test("a new profile is listed; this tab keeps acting as its profile until it switches", async () => {
  useEngine();
  await accounts.session();
  const created = await profiles.create({ username: "second.self", nickname: "두 번째" });
  assert.equal(created.visibility, "public");
  assert.deepEqual((await profiles.mine()).map(({ username, isDefault }) => [username, isDefault]), [["slow.surfer", true], ["second.self", false]]);
  assert.equal((await profiles.me()).username, "slow.surfer");

  const switched = await accounts.switchProfile(created.id);
  assert.equal(switched.state === "authenticated" && switched.profileId, created.id);
  assert.equal(tabProfileId(), created.id);
  assert.equal((await profiles.me()).username, "second.self");
  setMockEngine(undefined);
});

test("records and follows belong to the profile", async () => {
  useEngine();
  await accounts.session();
  const first = await profiles.me();
  const second = await profiles.create({ username: "other.side" });
  await accounts.switchProfile(second.id);
  assert.deepEqual((await records.mine("saved")).items, [], "a new profile starts empty");
  await records.update("p9", { saved: true });
  await relationships.follow("suggested-hana");
  await accounts.switchProfile(first.id);
  assert.ok(!(await records.mine("saved")).items.some(({ place }) => place.id === "p9"));
  assert.equal((await relationships.get("suggested-hana")).follow, "none");
  setMockEngine(undefined);
});

test("each token acts as its own profile (tabs on different profiles)", async () => {
  useEngine();
  await accounts.session();
  const firstToken = (await refreshAccess())!.accessToken;
  const second = await profiles.create({ username: "tab.two" });
  await accounts.switchProfile(second.id);
  // The first tab's token still acts as the first profile.
  const response = await fakeFetch(new Request(`${API_BASE_URL}/me/profile`, { headers: { Authorization: `Bearer ${firstToken}` } }));
  assert.equal((await response.json()).username, "slow.surfer");
  assert.equal((await profiles.me()).username, "tab.two");
  setMockEngine(undefined);
});

test("the default profile is where a new sign-in starts; at most 5 profiles", async () => {
  useEngine();
  await accounts.session();
  const second = await profiles.create({ username: "default.next" });
  await profiles.setDefault(second.id);
  assert.equal((await profiles.mine()).find(({ isDefault }) => isDefault)?.id, second.id);
  await accounts.logout();
  await accounts.startSocialLogin("kakao");
  await accounts.session();
  assert.equal((await profiles.me()).username, "default.next");
  await assert.rejects(profiles.create({ username: "jiyoon.zip" }), fails("USERNAME_UNAVAILABLE"));
  for (const name of ["third.one", "fourth.one", "fifth.one"]) await profiles.create({ username: name });
  await assert.rejects(profiles.create({ username: "sixth.one" }), fails("PROFILE_LIMIT_REACHED"));
  setMockEngine(undefined);
});

test("deleting a profile needs the code; the last one stays; its name is held", async () => {
  useEngine();
  await accounts.session();
  const first = await profiles.me();
  await assert.rejects(
    profiles.sendDeletionCode(first.id).then(({ challengeId }) => profiles.delete(first.id, { challengeId, code: DEMO_CODE })),
    fails("LAST_PROFILE"),
  );
  const second = await profiles.create({ username: "short.lived" });
  await accounts.switchProfile(second.id);
  const sent = await profiles.sendDeletionCode(second.id);
  await assert.rejects(profiles.delete(second.id, { challengeId: sent.challengeId, code: "000000" }), fails("EMAIL_CODE_INVALID"));
  await profiles.delete(second.id, { challengeId: sent.challengeId, code: DEMO_CODE });
  // This tab acted as it: it moves to the default profile.
  assert.equal((await profiles.me()).username, "slow.surfer");
  assert.deepEqual((await profiles.mine()).map(({ username }) => username), ["slow.surfer"]);
  assert.equal((await accounts.checkUsername("short.lived")).available, false, "the name is held for 30 days");
  setMockEngine(undefined);
});

test("deleting the default profile names another; the account keeps signing in", async () => {
  useEngine();
  await accounts.session();
  const first = await profiles.me();
  const second = await profiles.create({ username: "takes.over" });
  const sent = await profiles.sendDeletionCode(first.id);
  await assert.rejects(profiles.delete(first.id, { challengeId: sent.challengeId, code: DEMO_CODE }), fails("VALIDATION_FAILED"));
  await profiles.delete(first.id, { challengeId: sent.challengeId, code: DEMO_CODE, replacementDefaultProfileId: second.id });
  assert.deepEqual((await profiles.mine()).map(({ username, isDefault }) => [username, isDefault]), [["takes.over", true]]);
  assert.equal((await profiles.me()).username, "takes.over");
  await accounts.logout();
  await accounts.startSocialLogin("kakao");
  await accounts.session();
  assert.equal((await profiles.me()).username, "takes.over", "sign-in still works and lands on the new default");
  assert.equal((await accounts.account()).email, "surfer@example.com");
  setMockEngine(undefined);
});

// Two tabs of one sign-in: tab A acts as a second profile, tab B (the default
// profile) deletes it. Tab A's token is refused with 409 PROFILE_UNAVAILABLE.
async function deleteInOtherTab(token: string, profileId: string) {
  const call = (path: string, body?: unknown) => fakeFetch(new Request(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }));
  const sent = await (await call(`/me/profiles/${profileId}/deletion/email-challenges`)).json();
  assert.equal((await call(`/me/profiles/${profileId}/deletion`, { challengeId: sent.challengeId, code: DEMO_CODE })).status, 204);
}

test("a profile deleted in another tab: this tab moves to the default profile and a write isn't sent for it", async () => {
  useEngine();
  await accounts.session();
  const otherTab = (await refreshAccess())!.accessToken;
  const second = await profiles.create({ username: "goes.away" });
  await accounts.switchProfile(second.id);
  await deleteInOtherTab(otherTab, second.id);

  // The token still looks fine to this tab; the API says the profile is gone.
  await assert.rejects(records.update("p9", { saved: true }), fails("PROFILE_UNAVAILABLE"), "the interrupted write");
  assert.notEqual(tabProfileId(), second.id, "the tab took the default profile's token");
  assert.equal((await profiles.me()).username, "slow.surfer");
  assert.ok(!(await records.mine("saved")).items.some(({ place }) => place.id === "p9"), "nothing was written for the default profile");
  // The person resubmits as the default profile.
  await records.update("p9", { saved: true });
  assert.ok((await records.mine("saved")).items.some(({ place }) => place.id === "p9"));
  setMockEngine(undefined);
});

test("the deleted profile's token is refused on public routes too, and a stale renewal falls back", async () => {
  useEngine();
  await accounts.session();
  const otherTab = (await refreshAccess())!.accessToken;
  const second = await profiles.create({ username: "public.gone" });
  const switched = await accounts.switchProfile(second.id);
  assert.equal(switched.state, "authenticated");
  const goneToken = (await fakeFetch(new Request(`${API_BASE_URL}/auth/session/refresh`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profileId: second.id }),
  })).then((response) => response.json())).accessToken as string;
  await deleteInOtherTab(otherTab, second.id);
  const response = await fakeFetch(new Request(`${API_BASE_URL}/places/p9`, { headers: { Authorization: `Bearer ${goneToken}` } }));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "PROFILE_UNAVAILABLE");
  // Asking to renew the deleted profile is a 409; without profileId the default comes back.
  const renewal = await fakeFetch(new Request(`${API_BASE_URL}/auth/session/refresh`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profileId: second.id }),
  }));
  assert.equal(renewal.status, 409);
  // This tab renews later (a reload, an expiry): it goes on with the default profile.
  assert.equal(tabProfileId(), second.id);
  const renewed = await refreshAccess();
  assert.notEqual(renewed?.profileId, second.id);
  assert.equal((await profiles.me()).username, "slow.surfer");
  assert.notEqual(tabProfileId(), second.id);
  setMockEngine(undefined);
});

test("a tab left on another account's profile renews on the default one (404, not an error)", async () => {
  useEngine();
  await accounts.session();
  // Another account's profile, or none: 404 (a deleted one of mine is the 409 above).
  for (const profileId of ["member-61", "no-such-profile"]) {
    const renewal = await fakeFetch(new Request(`${API_BASE_URL}/auth/session/refresh`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profileId }),
    }));
    assert.equal(renewal.status, 404);
  }
  // The tab kept X's profile after signing out and in as Y elsewhere.
  setAccess({ accessToken: "stale", expiresAt: new Date(0).toISOString(), profileId: "member-61" });
  const renewed = await refreshAccess();
  assert.ok(renewed && renewed.profileId !== "member-61");
  assert.equal(tabProfileId(), renewed.profileId);
  assert.equal((await profiles.me()).username, "slow.surfer");
  setMockEngine(undefined);
});

test("switching to a profile deleted elsewhere is refused; the tab keeps its profile", async () => {
  useEngine();
  await accounts.session();
  const otherTab = (await refreshAccess())!.accessToken;
  const second = await profiles.create({ username: "never.there" });
  await deleteInOtherTab(otherTab, second.id);
  await assert.rejects(accounts.switchProfile(second.id), fails("PROFILE_UNAVAILABLE"));
  assert.equal((await profiles.me()).username, "slow.surfer");
  setMockEngine(undefined);
});


test("deleting a non-default profile ignores a replacement sent with it", async () => {
  useEngine();
  const first = await profiles.me();
  const second = await profiles.create({ username: "keeps.default" });
  await profiles.setDefault(second.id);
  const sent = await profiles.sendDeletionCode(first.id);
  await profiles.delete(first.id, { challengeId: sent.challengeId, code: DEMO_CODE, replacementDefaultProfileId: "not-a-profile" });
  const left = await profiles.mine();
  assert.deepEqual(left.map(({ id }) => id), [second.id]);
});

test("deletion codes over the limit answer 429 with Retry-After", async () => {
  useEngine();
  await profiles.create({ username: "limit.check" });
  const { id } = await profiles.me();
  for (let i = 0; i < 5; i++) await profiles.sendDeletionCode(id);
  await assert.rejects(profiles.sendDeletionCode(id), (error: unknown) =>
    error instanceof DataError && error.code === "EMAIL_CHALLENGE_RATE_LIMITED" &&
    !!error.retryAfterSeconds && error.retryAfterSeconds > 0 && error.retryAfterSeconds <= 600);
});
