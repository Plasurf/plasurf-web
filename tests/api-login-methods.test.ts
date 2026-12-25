import test from "node:test";
import assert from "node:assert/strict";
import { consents, DEMO_CODE, MockEngine } from "../src/lib/mock/engine";
import { DEMO_PASSWORD } from "../src/lib/mock/store/dev";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { accounts } from "../src/lib/data/accounts";
import { profiles } from "../src/lib/data/profiles";
import { DataError } from "../src/lib/data/errors";
import type { ConsentKey } from "../src/lib/data/types";

// Sign-in methods (policy: 로그인 수단 연결, 비밀번호와 로그인 실패, 비밀번호 재설정)
// through the member API.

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
const resultOf = (url: string) => new URLSearchParams(url.split("?")[1]).get("result");
const lastLink = (engine: MockEngine) => engine.devSnapshot().outbox.find((mail) => mail.purpose === "passwordReset");
// Mailed links carry the token after `#` (API: 비밀번호 설정 링크).
const tokenOf = (link?: string) => new URLSearchParams(link?.split("#")[1]).get("token") ?? "";

test("email and password sign-in; a wrong pair is one answer", async () => {
  const engine = useEngine();
  await assert.rejects(accounts.login("surfer@example.com", DEMO_PASSWORD), fails("INVALID_CREDENTIALS"), "no password yet");
  engine.setDemoPassword();
  await assert.rejects(accounts.login("surfer@example.com", "not-the-password"), fails("INVALID_CREDENTIALS"));
  await assert.rejects(accounts.login("nobody@example.com", DEMO_PASSWORD), fails("INVALID_CREDENTIALS"));
  const session = await accounts.login("Surfer@Example.com", DEMO_PASSWORD);
  assert.equal(session.state, "authenticated");
  assert.equal((await profiles.me()).username, "slow.surfer");
  assert.deepEqual(await accounts.account(), { email: "surfer@example.com", providers: ["kakao"], hasPassword: true });
  setMockEngine(undefined);
});

test("a pending withdrawal signing in with a password gets the cancel screen", async () => {
  const engine = useEngine();
  engine.setDemoPassword();
  await accounts.session();
  engine.scheduleMyWithdrawalNow();
  await assert.rejects(accounts.login("surfer@example.com", DEMO_PASSWORD), fails("WITHDRAWAL_PENDING"));
  assert.ok((await accounts.withdrawalRecovery()).recoveryDeadline);
  assert.equal((await accounts.cancelWithdrawal()).state, "authenticated");
  setMockEngine(undefined);
});

test("an email sign-up sets a password and signs in with it later", async () => {
  useEngine();
  await accounts.logout();
  await accounts.startEmailSignup();
  assert.equal((await accounts.session()).state, "signupRequired");
  const context = await accounts.signupContext();
  assert.equal(context.method, "email");
  await accounts.sendSignupCode("new.reader@example.com");
  await accounts.verifySignupCode("new.reader@example.com", DEMO_CODE);
  const base = {
    email: "new.reader@example.com", username: "new.reader", nickname: null,
    acceptedConsents: consents.map(({ code, version }) => ({ key: code as ConsentKey, version })),
  };
  await assert.rejects(accounts.completeSignup(base), fails("PASSWORD_INVALID"), "a password is needed");
  await assert.rejects(accounts.completeSignup({ ...base, password: "short" }), fails("PASSWORD_INVALID"));
  await assert.rejects(accounts.completeSignup({ ...base, password: "1234567890" }), fails("PASSWORD_INVALID"), "too common");
  assert.equal((await accounts.completeSignup({ ...base, password: "  spaces kept  " })).state, "authenticated");
  assert.deepEqual(await accounts.account(), { email: "new.reader@example.com", providers: [], hasPassword: true });
  await accounts.logout();
  await assert.rejects(accounts.login("new.reader@example.com", "spaces kept"), fails("INVALID_CREDENTIALS"), "surrounding spaces count");
  assert.equal((await accounts.login("new.reader@example.com", "  spaces kept  ")).state, "authenticated");
  setMockEngine(undefined);
});

test("usernames can be checked while signing up or editing; checking holds nothing", async () => {
  const engine = useEngine();
  await accounts.session();
  assert.deepEqual(await accounts.checkUsername("Slow.Surfer"), { normalizedUsername: "slow.surfer", available: false }, "a name in use, mine included");
  assert.equal((await accounts.checkUsername("jiyoon.zip")).available, false);
  engine.startNewSignup();
  await accounts.session();
  assert.equal((await accounts.checkUsername("slow.surfer")).available, false);
  assert.equal((await accounts.checkUsername("fresh.name")).available, true);
  assert.equal((await accounts.checkUsername("..bad")).available, false);
  engine.logout();
  await assert.rejects(accounts.checkUsername("fresh.name"), (error: unknown) => error instanceof DataError && error.kind === "unauthenticated");
  setMockEngine(undefined);
});

test("password links: same answer for any address, one use, every session ends", async () => {
  const engine = useEngine();
  await accounts.session();
  await accounts.requestPasswordReset("nobody@example.com");
  assert.equal(lastLink(engine), undefined, "nothing is sent for an unknown address");
  await accounts.requestPasswordReset("surfer@example.com");
  const token = tokenOf(lastLink(engine)?.link);
  assert.ok((await accounts.validateResetLink(token)).expiresAt);
  await assert.rejects(accounts.resetPassword(token, "short"), fails("PASSWORD_INVALID"));
  await accounts.resetPassword(token, "a brand new password");
  assert.equal((await accounts.session()).state, "anonymous", "signed out everywhere");
  await assert.rejects(accounts.validateResetLink(token), fails("LINK_INVALID"), "a link works once");
  assert.equal((await accounts.login("surfer@example.com", "a brand new password")).state, "authenticated");
  await assert.rejects(accounts.validateResetLink("reset-unknown"), fails("LINK_INVALID"));
  setMockEngine(undefined);
});

test("password links expire after 30 minutes and are limited to 3 an hour", async () => {
  const engine = useEngine();
  for (let i = 0; i < 4; i++) await accounts.requestPasswordReset("surfer@example.com");
  assert.equal(engine.devSnapshot().outbox.filter((mail) => mail.purpose === "passwordReset").length, 3);
  const token = tokenOf(lastLink(engine)?.link);
  engine.shiftClock(1);
  await assert.rejects(accounts.validateResetLink(token), fails("LINK_INVALID"));
  setMockEngine(undefined);
});

test("an unlinked social account signs up with an email typed in; a registered one is told once the code matches", async () => {
  useEngine();
  await accounts.logout();
  // The demo account has kakao only: naver is linked to nobody, whatever its email.
  assert.equal(resultOf((await accounts.startSocialLogin("naver")).authorizationUrl), "signupRequired");
  assert.equal((await accounts.session()).state, "signupRequired");
  const context = await accounts.signupContext();
  assert.equal(context.method, "social");
  assert.equal(context.verifiedEmail, null, "a new sign-up starts with no email (email: null, emailVerified: false, challenge: null)");
  await accounts.sendSignupCode("surfer@example.com");
  await assert.rejects(accounts.verifySignupCode("surfer@example.com", "000000"), fails("EMAIL_CODE_INVALID"), "a wrong code first, even for a registered address");
  await assert.rejects(accounts.verifySignupCode("surfer@example.com", DEMO_CODE), fails("SIGNUP_EMAIL_IN_USE"));
  await assert.rejects(accounts.verifySignupCode("surfer@example.com", DEMO_CODE), fails("EMAIL_CHALLENGE_UNAVAILABLE"), "that code is spent");
  assert.equal((await accounts.session()).state, "signupRequired", "the sign-up goes on");
  assert.equal((await accounts.signupContext()).verifiedEmail, null);
  await accounts.sendSignupCode("naver.surfer@example.com");
  await accounts.verifySignupCode("naver.surfer@example.com", DEMO_CODE);
  await accounts.completeSignup({ email: "", username: "naver.surfer", nickname: null, acceptedConsents: context.requiredConsents.map(({ key, version }) => ({ key, version })) });
  assert.deepEqual(await accounts.account(), { email: "naver.surfer@example.com", providers: ["naver"], hasPassword: false });
  setMockEngine(undefined);
});

test("an address registered after its code matched fails at completion too; the sign-up stays for another address", async () => {
  const engine = useEngine();
  await accounts.logout();
  await accounts.startEmailSignup();
  await accounts.session();
  const context = await accounts.signupContext();
  await accounts.sendSignupCode("late@example.com");
  await accounts.verifySignupCode("late@example.com", DEMO_CODE);
  // Another sign-up registers the same address first.
  (engine as unknown as { db: { accounts: Record<string, { email: string }> } }).db.accounts.other = {
    ...structuredClone((engine as unknown as { db: { accounts: Record<string, object> } }).db.accounts.demo), email: "late@example.com",
  };
  const complete = () => accounts.completeSignup({
    email: "", username: "late.surfer", nickname: null, password: "a long enough password",
    acceptedConsents: context.requiredConsents.map(({ key, version }) => ({ key, version })),
  });
  await assert.rejects(complete(), fails("SIGNUP_EMAIL_IN_USE"));
  assert.equal((await accounts.session()).state, "signupRequired");
  assert.equal((await accounts.signupContext()).verifiedEmail, null, "verify another address");
  await accounts.sendSignupCode("later@example.com");
  await accounts.verifySignupCode("later@example.com", DEMO_CODE);
  await complete();
  assert.equal((await accounts.account()).email, "later@example.com");
  setMockEngine(undefined);
});

test("social accounts: a linked provider signs in; linking adds one; a conflict keeps things", async () => {
  const engine = useEngine();
  await accounts.logout();
  assert.equal(resultOf((await accounts.startSocialLogin("kakao")).authorizationUrl), "signedIn");
  await accounts.session();
  assert.equal(resultOf((await accounts.linkProvider("naver")).authorizationUrl), "linked");
  assert.deepEqual((await accounts.account()).providers, ["kakao", "naver"]);
  assert.equal(resultOf((await accounts.linkProvider("naver")).authorizationUrl), "linked", "linking again is fine");
  engine.setLinkConflict(true);
  assert.equal(resultOf((await accounts.linkProvider("google")).authorizationUrl), "linkConflict");
  assert.deepEqual((await accounts.account()).providers, ["kakao", "naver"], "a conflict links nothing");
  await accounts.logout();
  assert.equal(resultOf((await accounts.startSocialLogin("naver")).authorizationUrl), "signedIn");
  setMockEngine(undefined);
});

test("a first social sign-in with another provider signs up with that provider", async () => {
  useEngine();
  await accounts.logout();
  const engine = (await import("../src/lib/mock/instance")).mockEngine();
  engine.selectIdentity("new");
  assert.equal(resultOf((await accounts.startSocialLogin("google")).authorizationUrl), "signupRequired");
  await accounts.session();
  assert.equal((await accounts.signupContext()).method, "social");
  await accounts.sendSignupCode("g.user@example.com");
  await accounts.verifySignupCode("g.user@example.com", DEMO_CODE);
  await accounts.completeSignup({ email: "", username: "g.user", nickname: null, acceptedConsents: consents.map(({ code, version }) => ({ key: code as ConsentKey, version })) });
  assert.deepEqual(await accounts.account(), { email: "g.user@example.com", providers: ["google"], hasPassword: false });
  setMockEngine(undefined);
});

test("repeated wrong passwords wait as Retry-After says, for unknown addresses too", async () => {
  const engine = useEngine();
  engine.setDemoPassword();
  for (let i = 0; i < 4; i++) await assert.rejects(accounts.login("surfer@example.com", "wrong-password"), fails("INVALID_CREDENTIALS"));
  const limited = await accounts.login("surfer@example.com", "wrong-password").catch((error: DataError) => error);
  assert.equal(limited instanceof DataError && limited.code, "LOGIN_RATE_LIMITED");
  assert.equal((limited as DataError).retryAfterSeconds, 30, "seconds from the 429's Retry-After");
  await assert.rejects(accounts.login("surfer@example.com", DEMO_PASSWORD), (error: unknown) => error instanceof DataError && error.retryAfterSeconds! > 0, "even the right password waits");
  for (let i = 0; i < 5; i++) await accounts.login("nobody@example.com", "x").catch(() => undefined);
  await assert.rejects(accounts.login("nobody@example.com", "x"), fails("LOGIN_RATE_LIMITED"));
  engine.shiftClock(1);
  assert.equal((await accounts.login("surfer@example.com", DEMO_PASSWORD)).state, "authenticated");
  setMockEngine(undefined);
});

test("sign-up shows the consent titles and links the API gives; a taken address says so once the code matches", async () => {
  useEngine();
  await accounts.logout();
  await accounts.startEmailSignup();
  await accounts.session();
  const context = await accounts.signupContext();
  assert.deepEqual(context.requiredConsents.map(({ title }) => title), consents.map(({ title }) => title));
  assert.ok(context.requiredConsents.every(({ url, version }) => url && version));
  await accounts.sendSignupCode("surfer@example.com");
  await assert.rejects(accounts.verifySignupCode("surfer@example.com", DEMO_CODE), fails("SIGNUP_EMAIL_IN_USE"));
  setMockEngine(undefined);
});

test("consent documents: each sign-up document opens by its code and version, signed in or not", async () => {
  const engine = useEngine();
  engine.startEmailSignup();
  const context = await accounts.signupContext();
  for (const consent of context.requiredConsents) {
    assert.equal(consent.url, `/legal/${consent.key}/${consent.version}`);
    const document = await accounts.consentDocument(consent.key, consent.version);
    assert.deepEqual([document.code, document.version, document.title], [consent.key, consent.version, consent.title]);
    assert.ok(document.content.length > 0);
  }
  await assert.rejects(accounts.consentDocument("privacy", "1999-01"), fails("NOT_FOUND"), "an unpublished version");
  await assert.rejects(accounts.consentDocument("unknown", consents[0].version), fails("NOT_FOUND"));
  // Logged out and logged in read the same text.
  engine.reset();
  const [first] = consents;
  const guest = await accounts.consentDocument(first.code, first.version);
  engine.loginAsDemo();
  assert.deepEqual(await accounts.consentDocument(first.code, first.version), guest);
});
