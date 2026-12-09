import test from "node:test";
import assert from "node:assert/strict";
import { consents, DEMO_CODE, MockEngine } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { accounts } from "../src/lib/data/accounts";
import { profiles } from "../src/lib/data/profiles";
import { DataError } from "../src/lib/data/errors";

// Account withdrawal and recovery (policy: 계정 탈퇴와 복구) through the member API.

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
const DAY = 86_400_000;

test("withdrawal needs the mailed code and ends the session", async () => {
  const engine = useEngine();
  await accounts.session();
  assert.equal((await accounts.account()).email, "surfer@example.com");
  const sent = await accounts.sendWithdrawalCode();
  await assert.rejects(accounts.scheduleWithdrawal(sent.challengeId, "000000"), fails("EMAIL_CODE_INVALID"));
  await assert.rejects(accounts.scheduleWithdrawal("other", DEMO_CODE), fails("EMAIL_CHALLENGE_UNAVAILABLE"));
  const { recoveryDeadline } = await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);
  const days = (Date.parse(recoveryDeadline) - engine.currentTime()) / DAY;
  assert.ok(Math.abs(days - 30) < 0.01, "recoverable for 30 days");
  assert.equal((await accounts.session()).state, "anonymous");
  await assert.rejects(profiles.me(), (error: unknown) => error instanceof DataError && error.kind === "unauthenticated");
  // No recovery without signing in again.
  await assert.rejects(accounts.withdrawalRecovery(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"));
  setMockEngine(undefined);
});

test("a withdrawn account is hidden from other members", async () => {
  const engine = useEngine();
  await accounts.session();
  const demoId = (await profiles.me()).id;
  const sent = await accounts.sendWithdrawalCode();
  await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);
  // Another member signs up and looks for the withdrawn profile.
  engine.startNewSignup();
  engine.verifySignupCode(engine.sendSignupCode("watcher@example.com").challengeId, DEMO_CODE);
  engine.completeSignup({ email: "", username: "watcher", nickname: null, acceptedConsents: consents.map(({ key, version }) => ({ key, version })) });
  await accounts.session();
  await assert.rejects(profiles.get(demoId), fails("NOT_FOUND"));
  assert.deepEqual((await profiles.search("slow")).items, []);
  setMockEngine(undefined);
});

test("signing in again offers the withdrawal back; one step cancels it and signs in", async () => {
  useEngine();
  await accounts.session();
  const sent = await accounts.sendWithdrawalCode();
  const { recoveryDeadline } = await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);

  const { authorizationUrl } = await accounts.startSocialLogin("kakao");
  assert.equal(authorizationUrl, "/auth/oauth/result?provider=kakao&result=withdrawalPending");
  assert.equal((await accounts.session()).state, "anonymous", "no member session while pending");
  assert.deepEqual(await accounts.withdrawalRecovery(), { recoveryDeadline });

  const session = await accounts.cancelWithdrawal();
  assert.equal(session.state, "authenticated");
  assert.equal((await profiles.me()).username, "slow.surfer", "signed in at once, records kept");
  await assert.rejects(accounts.withdrawalRecovery(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"), "the recovery sign-in is used up");
  setMockEngine(undefined);
});

test("past the deadline signing in is refused and nothing can be recovered", async () => {
  const engine = useEngine();
  await accounts.session();
  const sent = await accounts.sendWithdrawalCode();
  await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);
  engine.shiftClock(31);
  assert.equal((await accounts.startSocialLogin("kakao")).authorizationUrl, "/auth/oauth/result?provider=kakao&result=accountUnavailable");
  await assert.rejects(accounts.cancelWithdrawal(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"));
  setMockEngine(undefined);
});

test("the recovery sign-in expires after a while", async () => {
  const engine = useEngine();
  await accounts.session();
  const sent = await accounts.sendWithdrawalCode();
  await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);
  await accounts.startSocialLogin("kakao");
  engine.shiftClock(1);
  await assert.rejects(accounts.cancelWithdrawal(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"));
  setMockEngine(undefined);
});

test("withdrawal codes are limited to 5 sends per 10 minutes per account", async () => {
  useEngine();
  await accounts.session();
  for (let i = 0; i < 5; i++) await accounts.sendWithdrawalCode();
  await assert.rejects(accounts.sendWithdrawalCode(), fails("EMAIL_CHALLENGE_RATE_LIMITED"));
  setMockEngine(undefined);
});

test("the recovery sign-in lasts 10 minutes, or until the recovery deadline when that comes first", async () => {
  const engine = useEngine();
  await accounts.session();
  const sent = await accounts.sendWithdrawalCode();
  await accounts.scheduleWithdrawal(sent.challengeId, DEMO_CODE);
  await accounts.startSocialLogin("kakao");
  engine.shiftClock(9 / 1440);
  assert.ok(await accounts.withdrawalRecovery(), "within 10 minutes");
  engine.shiftClock(2 / 1440);
  await assert.rejects(accounts.withdrawalRecovery(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"), "past 10 minutes");

  // Signing in 3 minutes before the deadline: the cookie ends with the deadline.
  engine.shiftClock(30 - 11 / 1440 - 3 / 1440);
  await accounts.startSocialLogin("kakao");
  assert.ok(await accounts.withdrawalRecovery());
  engine.shiftClock(4 / 1440);
  await assert.rejects(accounts.withdrawalRecovery(), fails("WITHDRAWAL_RECOVERY_UNAVAILABLE"));
  assert.equal(engine.devSnapshot().recovery?.expired, true, "the cookie itself ended at the deadline");
  setMockEngine(undefined);
});
