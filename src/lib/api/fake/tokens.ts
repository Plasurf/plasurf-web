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

/**
 * The bearer token of a request: absent, valid (with the profile it acts
 * as), for a deleted profile, or not (expired). Tokens of one sign-in may act as different profiles
 * of the account, one per tab (policy: 여러 프로필 사용).
 */
export function checkToken(engine: MockEngine, authorization: string | null):
  { state: "none" } | { state: "expired" } | { state: "profileUnavailable" } | { state: "valid"; profileId: string } {
  const token = authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return { state: "none" };
  try {
    const claims = JSON.parse(atob(token.replace(/^fake\./, ""))) as Claims;
    const info = engine.accountInfo();
    // A deleted profile's token is refused before it expires (409, not 401).
    if (info && claims.accountId === info.accountId && engine.profileDeleted(info.accountId, claims.profileId))
      return { state: "profileUnavailable" };
    const valid = !!info && claims.accountId === info.accountId && engine.ownsProfile(info.accountId, claims.profileId)
      && claims.expiresAt > engine.currentTime();
    return valid ? { state: "valid", profileId: claims.profileId } : { state: "expired" };
  } catch {
    return { state: "expired" };
  }
}
