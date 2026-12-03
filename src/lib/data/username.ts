// Username rules (product policy: 프로필 정보, 사용자명 등록·변경과 재사용).

/** Exact names no member profile may use (containing them is fine). */
export const RESERVED_USERNAMES = ["plasurf", "admin", "support", "help", "system", "security"];

/** Days a released username stays unavailable to others. */
export const USERNAME_HOLD_DAYS = 30;

/** Upper case becomes lower case; surrounding spaces are dropped. */
export function normalizeUsername(input: string) {
  return input.trim().toLowerCase();
}

/** Why a (normalized) username cannot be used, or null if it can. */
export function usernameProblem(name: string): string | null {
  if (!/^[a-z0-9_.]{1,30}$/.test(name)) return "영문 소문자, 숫자, 밑줄(_), 마침표(.)로 1~30자를 입력해 주세요.";
  if (!/[a-z0-9]/.test(name)) return "영문이나 숫자를 하나 이상 넣어 주세요.";
  if (name.startsWith(".") || name.endsWith(".") || name.includes("..")) return "마침표는 처음과 끝에 쓰거나 연달아 쓸 수 없어요.";
  if (RESERVED_USERNAMES.includes(name)) return "사용할 수 없는 사용자명이에요.";
  return null;
}
