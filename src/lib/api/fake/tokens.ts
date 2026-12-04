import type { MockEngine } from "../../mock/engine";

// Access tokens the fake server issues: they name the account and profile of
// the session cookie (the mock store's session) and expire like the real
// ones. A token that no longer matches the session is expired.

/** Access JWTs live this long (the API's are short-lived too). */
export const ACCESS_MINUTES = 15;

type Claims = { accountId: string; profileId: string; expiresAt: number };

export function issueToken(engine: MockEngine) {
  const info = engine.accountInfo();
  if (!info) return null;
  const expiresAt = Math.min(engine.currentTime() + ACCESS_MINUTES * 60_000, Date.parse(info.expiresAt));
  const claims: Claims = { accountId: info.accountId, profileId: info.profileId, expiresAt };
  return { accessToken: `fake.${btoa(JSON.stringify(claims))}`, expiresAt: new Date(expiresAt).toISOString(), profileId: info.profileId, accountId: info.accountId };
}

/** The bearer token of a request: absent, valid for the current session, or not (expired). */
export function checkToken(engine: MockEngine, authorization: string | null): "none" | "valid" | "expired" {
  const token = authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return "none";
  try {
    const claims = JSON.parse(atob(token.replace(/^fake\./, ""))) as Claims;
    const info = engine.accountInfo();
    const valid = !!info && claims.accountId === info.accountId && claims.profileId === info.profileId
      && claims.expiresAt > engine.currentTime();
    return valid ? "valid" : "expired";
  } catch {
    return "expired";
  }
}
