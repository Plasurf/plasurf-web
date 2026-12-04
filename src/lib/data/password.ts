import { textLength } from "./text";

// Member passwords (policy: 비밀번호와 로그인 실패): NFC, code points, the
// surrounding spaces kept; no forced mix of character kinds.

export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 128;

/** A few common passwords the mock refuses, standing in for the server's list. */
const BLOCKED = new Set(["1234567890", "0123456789", "qwertyuiop", "password123", "plasurf123", "aaaaaaaaaa"]);

export type PasswordProblem = "TOO_SHORT" | "TOO_LONG" | "BLOCKED";

export function passwordProblemCode(password: string): PasswordProblem | null {
  const length = textLength(password, { trim: false });
  if (length < MIN_PASSWORD) return "TOO_SHORT";
  if (length > MAX_PASSWORD) return "TOO_LONG";
  if (BLOCKED.has(password.normalize("NFC").toLowerCase())) return "BLOCKED";
  return null;
}

export const PASSWORD_MESSAGE: Record<PasswordProblem, string> = {
  TOO_SHORT: `비밀번호는 ${MIN_PASSWORD}자 이상으로 입력해 주세요.`,
  TOO_LONG: `비밀번호는 ${MAX_PASSWORD}자 이하로 입력해 주세요.`,
  BLOCKED: "너무 흔한 비밀번호예요. 다른 비밀번호를 입력해 주세요.",
};

/** The message for a password the rules refuse, or null. */
export function passwordProblem(password: string): string | null {
  const code = passwordProblemCode(password);
  return code && PASSWORD_MESSAGE[code];
}
