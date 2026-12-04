import test from "node:test";
import assert from "node:assert/strict";
import { consents, DEMO_CODE, MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { API_BASE_URL } from "../src/lib/api/client";
import { fakeFetch } from "../src/lib/api/fake/server";
import { forgetAccess } from "../src/lib/api/session";
import { accounts } from "../src/lib/data/accounts";
import { places } from "../src/lib/data/places";
import { profiles } from "../src/lib/data/profiles";
import { DataError } from "../src/lib/data/errors";

// Sessions and sign-up through the member API: access tokens from the
// refresh cookie, renewal when they expire, and the sign-up session.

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

test("requests without a token are a guest's; a stale token is refused", async () => {
  useEngine();
  const guest = await fakeFetch(new Request(`${API_BASE_URL}/me/profile`));
  assert.equal(guest.status, 401);
  assert.equal((await guest.json()).code, "AUTHENTICATION_REQUIRED");
  const stale = await fakeFetch(new Request(`${API_BASE_URL}/me/profile`, { headers: { Authorization: "Bearer fake.e30=" } }));
  assert.equal((await stale.json()).code, "ACCESS_TOKEN_EXPIRED");
  setMockEngine(undefined);
});

test("the session comes from the refresh cookie and renews an expired token", async () => {
  const engine = useEngine();
  const session = await accounts.session();
  assert.equal(session.state, "authenticated");
  assert.equal((await profiles.me()).username, "slow.surfer");
  // A day later the access token has run out; the next request renews it.
  engine.shiftClock(1);
  assert.equal((await profiles.me()).username, "slow.surfer");
  setMockEngine(undefined);
});

test("another account signing in (Mock panel) is picked up on the next request", async () => {
  const engine = useEngine();
  await accounts.session();
  engine.startNewSignup();
  engine.verifySignupCode(engine.sendSignupCode("second@example.com").challengeId, DEMO_CODE);
  engine.completeSignup({ email: "", username: "second.member", nickname: null, acceptedConsents: consents.map(({ key, version }) => ({ key, version })) });
  assert.equal((await profiles.me()).username, "second.member");
  setMockEngine(undefined);
});

test("signing out ends the session; the next requests are a guest's", async () => {
  useEngine();
  await accounts.session();
  await accounts.logout();
  assert.equal((await accounts.session()).state, "anonymous");
  await assert.rejects(profiles.me(), (error: unknown) => error instanceof DataError && error.kind === "unauthenticated");
  const detail = await places.get("p1");
  assert.equal(detail.myRecord, null, "public places stay readable");
  setMockEngine(undefined);
});

test("a first social sign-in signs up through the sign-up session", async () => {
  const engine = useEngine();
  engine.selectIdentity("new");
  const { authorizationUrl } = await accounts.startSocialLogin("kakao");
  assert.ok(authorizationUrl);
  const pending = await accounts.session();
  assert.equal(pending.state, "signupRequired");
  const context = await accounts.signupContext();
  assert.deepEqual(context.requiredConsents.map(({ title }) => title), consents.map(({ title }) => title));
  assert.equal(context.verifiedEmail, null);

  await accounts.sendSignupCode("first@example.com");
  await assert.rejects(accounts.verifySignupCode("first@example.com", "000000"), (error: unknown) =>
    error instanceof DataError && error.code === "EMAIL_CODE_INVALID");
  assert.deepEqual(await accounts.verifySignupCode("first@example.com", DEMO_CODE), { verifiedEmail: "first@example.com" });
  assert.equal((await accounts.signupContext()).verifiedEmail, "first@example.com");

  const member = await accounts.completeSignup({
    email: "first@example.com", username: "first.member", nickname: "처음",
    acceptedConsents: context.requiredConsents.map(({ key, version }) => ({ key, version })),
  });
  assert.equal(member.state, "authenticated");
  assert.equal((await profiles.me()).nickname, "처음");
  setMockEngine(undefined);
});

test("sign-up limits answer with the API's status codes", async () => {
  const engine = useEngine();
  engine.startNewSignup();
  for (let i = 0; i < 5; i++) await accounts.sendSignupCode("busy@example.com");
  const limited = await fakeFetch(new Request(`${API_BASE_URL}/signup-sessions/current/email-challenges`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "busy@example.com" }),
  }));
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).code, "EMAIL_CHALLENGE_RATE_LIMITED");
  engine.logout();
  const none = await fakeFetch(new Request(`${API_BASE_URL}/signup-sessions/current`));
  assert.equal((await none.json()).code, "SIGNUP_SESSION_UNAVAILABLE");
  setMockEngine(undefined);
});
