import assert from "node:assert/strict";
import test from "node:test";
import { currentPrivacyVersion, koreanToday, privacyVersions, type PrivacyVersion } from "../src/features/privacy/policy";
import { isPublicPath } from "../src/features/auth/return-path";

// 개인정보 처리방침 (plasurf-docs: 회원 웹의 개인정보 처리방침).

const version = (effectiveOn: string): PrivacyVersion => ({ effectiveOn, content: "", placeholder: false });

test("the version in effect is the latest whose Korean date has come", () => {
  const versions = [version("2027-03-01"), version("2027-01-01"), version("2026-12-28")];
  assert.equal(currentPrivacyVersion(versions, "2026-12-31").effectiveOn, "2026-12-28");
  assert.equal(currentPrivacyVersion(versions, "2027-01-01").effectiveOn, "2027-01-01", "from its effective date");
  assert.equal(currentPrivacyVersion(versions, "2027-02-28").effectiveOn, "2027-01-01", "an announced one waits");
  assert.throws(() => currentPrivacyVersion(versions, "2026-12-27"), /No privacy policy in effect/);
});

test("the day turns at midnight in Korea", () => {
  assert.equal(koreanToday(new Date("2026-12-31T14:59:59Z")), "2026-12-31");
  assert.equal(koreanToday(new Date("2026-12-31T15:00:00Z")), "2027-01-01");
});

test("the texts in src/content/privacy: dated files, newest first, one in effect today", () => {
  const versions = privacyVersions();
  assert.ok(versions.length > 0);
  assert.ok(versions.every(({ effectiveOn }) => /^\d{4}-\d{2}-\d{2}$/.test(effectiveOn)), "only YYYY-MM-DD.md files count");
  assert.deepEqual(versions.map(({ effectiveOn }) => effectiveOn), versions.map(({ effectiveOn }) => effectiveOn).sort().reverse());
  assert.ok(currentPrivacyVersion(versions, koreanToday()));
  for (const { content, placeholder } of versions) {
    assert.ok(content.trim(), "a version has text");
    assert.ok(!content.includes("plasurf:placeholder"), placeholder ? "the mark is not shown" : "a mark only on the first line");
  }
});

test("the policy opens without signing in", () => {
  assert.ok(isPublicPath("/privacy"));
  assert.ok(isPublicPath("/privacy/2026-12-28"));
  assert.ok(!isPublicPath("/privacy/2026-12-28/more"));
});
