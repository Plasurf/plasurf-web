import test from "node:test";
import assert from "node:assert/strict";
import { MockEngine } from "../src/lib/mock/engine";
import { DataError } from "../src/lib/data/errors";
import { usernameProblem } from "../src/lib/data/username";

// The mock store behind lib/data/profiles.ts, against the product policy
// (프로필 정보, 사용자명 등록·변경과 재사용, 닉네임·소개 입력 처리).

function setup() {
  const data = new Map<string, string>();
  return new MockEngine({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
}

function fails(run: () => unknown, code: string) {
  assert.throws(run, (error) => error instanceof DataError && error.code === code);
}

test("username rules: lower case, allowed characters, dots, reserved names", () => {
  assert.equal(usernameProblem("slow.surfer"), null);
  assert.equal(usernameProblem("___"), "영문이나 숫자를 하나 이상 넣어 주세요.");
  for (const bad of [".surf", "surf.", "su..rf", "서퍼", "a".repeat(31), ""]) assert.ok(usernameProblem(bad), bad);
  assert.ok(usernameProblem("admin"));
  assert.equal(usernameProblem("admin.lover"), null, "containing a reserved word is fine");
});

test("changing the username lowercases it and holds the old one for 30 days", () => {
  const store = setup();
  const before = store.myProfile().username;
  assert.equal(store.updateMyProfile({ username: "  Slow.Waves " }).username, "slow.waves");
  fails(() => store.updateMyProfile({ username: "jiyoon.zip" }), "USERNAME_UNAVAILABLE");
  fails(() => store.updateMyProfile({ username: "support" }), "USERNAME_INVALID");
  // Going back to the released name is blocked too: it is held for 30 days.
  fails(() => store.updateMyProfile({ username: before }), "USERNAME_UNAVAILABLE");
});

test("nickname and bio are trimmed, NFC-normalized and counted in code points; bio keeps line breaks", () => {
  const store = setup();
  const profile = store.updateMyProfile({ nickname: "  " + "😀".repeat(20) + " ", bio: " 첫 줄\n둘째 줄 " });
  assert.equal(profile.nickname, "😀".repeat(20));
  assert.equal(profile.bio, "첫 줄\n둘째 줄");
  fails(() => store.updateMyProfile({ nickname: "😀".repeat(21) }), "VALIDATION_FAILED");
  fails(() => store.updateMyProfile({ bio: "가".repeat(201) }), "VALIDATION_FAILED");
  assert.equal(store.updateMyProfile({ nickname: "   " }).nickname, null, "empty means none");
  // A decomposed syllable is stored composed.
  assert.equal(store.updateMyProfile({ nickname: "가" }).nickname, "가");
});
