import test from "node:test";
import assert from "node:assert/strict";
import { consents, DEMO_CODE, MockEngine, STORAGE_KEY } from "../src/lib/mock/engine";
import { setMockEngine } from "../src/lib/mock/instance";
import { forgetAccess } from "../src/lib/api/session";
import { accounts } from "../src/lib/data/accounts";
import { DataError } from "../src/lib/data/errors";

// Sign-up consents and the current-location consent apart (policy: 현재 위치
// 이용; API: 현재 위치 이용 동의, 가입 완료).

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
  const history = () => JSON.parse(data.get(STORAGE_KEY)!).accounts.demo.locationConsents ?? [];
  return { engine, history };
}

const fails = (code: string, kind?: DataError["kind"]) => (error: unknown) =>
  error instanceof DataError && error.code === code && (!kind || error.kind === kind);

test("a sign-up accepts the two documents in effect, exactly", async () => {
  const { engine } = useEngine();
  await accounts.logout();
  await accounts.startEmailSignup();
  const context = await accounts.signupContext();
  assert.deepEqual(context.requiredConsents.map(({ key }) => key), ["termsOfService", "privacy"]);
  await accounts.sendSignupCode("two.docs@example.com");
  await accounts.verifySignupCode("two.docs@example.com", DEMO_CODE);
  const form = { username: "two.docs", password: "a long enough one" };
  const both = consents.map(({ code, version }) => ({ code, version }));
  for (const [list, why] of [
    [both.slice(0, 1), "one missing"],
    [[...both, both[0]], "one repeated"],
    [[...both, { code: "locationInformation", version: "2026-11" }], "the location terms added"],
    [[both[0], { ...both[1], version: "2020-01" }], "an outdated version"],
  ] as const) {
    assert.throws(() => engine.completeSignup({ ...form, consents: [...list] }), fails("SIGNUP_CONSENTS_CHANGED"), why);
  }
  engine.completeSignup({ ...form, consents: [...both].reverse() });
  assert.equal((await accounts.session()).state, "authenticated", "in any order");
  assert.deepEqual(await accounts.locationConsent(), {
    terms: { code: "locationInformation", version: "2026-11", title: "위치정보 이용약관", url: "/legal/locationInformation/2026-11" },
    consented: false,
  }, "signing up does not consent to the location terms");
  setMockEngine(undefined);
});

test("the location consent: the version shown, kept once, replaced by a new version, withdrawn", async () => {
  const { engine, history } = useEngine();
  await accounts.session();
  assert.equal((await accounts.locationConsent()).consented, false);
  await assert.rejects(accounts.acceptLocationConsent("2020-01"), fails("LOCATION_CONSENT_CHANGED", "conflict"));
  assert.equal((await accounts.acceptLocationConsent("2026-11")).consented, true);
  await accounts.acceptLocationConsent("2026-11");
  assert.equal(history().length, 1, "the same version again adds nothing");

  engine.setLocationTerms("2027-01");
  const changed = await accounts.locationConsent();
  assert.deepEqual([changed.terms?.version, changed.consented], ["2027-01", false], "a consent to the old version no longer counts");
  await assert.rejects(accounts.acceptLocationConsent("2026-11"), fails("LOCATION_CONSENT_CHANGED"));
  await accounts.acceptLocationConsent("2027-01");
  assert.deepEqual(history().map(({ version, endReason }: { version: string; endReason?: string }) => [version, endReason]),
    [["2026-11", "REPLACED"], ["2027-01", undefined]]);

  await accounts.withdrawLocationConsent();
  assert.equal((await accounts.locationConsent()).consented, false);
  assert.equal(history()[1].endReason, "WITHDRAWN");
  await accounts.withdrawLocationConsent();
  await accounts.acceptLocationConsent("2027-01");
  assert.equal(history().length, 3, "consenting after a withdrawal is a new consent");
  assert.equal((await accounts.consentDocument("locationInformation", "2027-01")).title, "위치정보 이용약관", "its text is public");
  setMockEngine(undefined);
});

test("no location terms in effect: nothing to consent to, withdrawing still works", async () => {
  const { engine } = useEngine();
  await accounts.session();
  await accounts.acceptLocationConsent("2026-11");
  engine.setLocationTerms(null);
  assert.deepEqual(await accounts.locationConsent(), { terms: null, consented: false });
  await assert.rejects(accounts.acceptLocationConsent("2026-11"), fails("CONSENT_DOCUMENT_UNAVAILABLE", "unavailable"));
  await accounts.withdrawLocationConsent();
  await accounts.logout();
  await assert.rejects(accounts.locationConsent(), (error: unknown) => error instanceof DataError && error.kind === "unauthenticated", "members only");
  setMockEngine(undefined);
});
