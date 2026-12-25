import { DataError } from "../data/errors";
import type { components } from "./schema";
import { API_BASE_URL, transport } from "./transport";

// The member's access token (policy: 인증 설계). It lives in memory only; the
// refresh cookie (HttpOnly, the API's) gets a new one when the page opens, when
// it runs out, or when the API says it expired. Requests without a token are
// a guest's.

type AccessSession = components["schemas"]["AccessSession"];

/** Renew a little before the token runs out. */
const EXPIRY_MARGIN_MS = 30_000;

let access: { token: string; expiresAt: number; profileId: string } | null = null;

/**
 * The profile this tab acts as (policy: 탭마다 다른 프로필): kept per tab so a
 * renewal or a new page load stays on it. Unset means the default profile.
 */
const TAB_PROFILE = "plasurf.profile";
export function tabProfileId(): string | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage.getItem(TAB_PROFILE) : memoryProfile;
  } catch {
    return memoryProfile;
  }
}
let memoryProfile: string | null = null;
function rememberTabProfile(profileId: string | null) {
  memoryProfile = profileId;
  try {
    if (typeof window === "undefined") return;
    if (profileId) window.sessionStorage.setItem(TAB_PROFILE, profileId);
    else window.sessionStorage.removeItem(TAB_PROFILE);
  } catch {
    // Without session storage the tab simply starts on the default profile.
  }
}
/** Whether the refresh cookie was tried since the token was dropped (guests try once). */
let tried = false;
let refreshing: Promise<AccessSession | null> | null = null;

export function setAccess(session: AccessSession | null) {
  access = session && { token: session.accessToken, expiresAt: Date.parse(session.expiresAt), profileId: session.profileId };
  if (session) rememberTabProfile(session.profileId);
  tried = true;
}

/** Forget everything known: the next request asks the refresh cookie (a new store in tests). */
export function forgetAccess() {
  access = null;
  tried = false;
  rememberTabProfile(null);
}

/** This tab goes back to the default profile (its own was just deleted here). */
export function forgetTabProfile() {
  access = null;
  rememberTabProfile(null);
}

/** Forget the token (sign-out); the next session check asks the cookie again. */
export function clearAccess() {
  access = null;
  tried = true;
  rememberTabProfile(null);
}

async function requestRefresh(): Promise<AccessSession | null> {
  const profileId = tabProfileId();
  const response = await transport(new Request(`${API_BASE_URL}/auth/session/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profileId ? { profileId } : {}),
  }));
  // This tab's profile was deleted (409), or is not this account's (404: the
  // tab kept another account's profile after a sign-out and a new sign-in):
  // go on with the default profile. Only a deletion is worth telling.
  if ((response.status === 409 || response.status === 404) && profileId) {
    rememberTabProfile(null);
    const fallback = await requestRefresh();
    if (fallback && response.status === 409) announceProfileFallback(profileId, fallback.profileId);
    return fallback;
  }
  // No session: the tab's profile ends with it, so the next sign-in starts on the default.
  if (response.status === 401) {
    rememberTabProfile(null);
    return null;
  }
  if (response.status === 409) return null;
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new DataError(body?.code ?? "UNEXPECTED_ERROR", body?.message ?? "요청을 처리하지 못했어요.", "unavailable");
  }
  return response.json();
}

/**
 * A new access token from the refresh cookie, or null without a usable
 * session. One refresh at a time, also across tabs (the cookie rotates).
 */
export function refreshAccess(): Promise<AccessSession | null> {
  refreshing ??= (async () => {
    try {
      const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
      const session = locks ? await locks.request("plasurf-refresh", requestRefresh) : await requestRefresh();
      setAccess(session);
      return session;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** The token to send, renewing it first when needed. */
export async function accessToken(): Promise<string | null> {
  if (access && access.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return access.token;
  if (access || !tried) return (await refreshAccess())?.accessToken ?? null;
  return null;
}

/**
 * This tab's profile was deleted (in another tab): it now acts as the
 * default profile. The app reloads its data for it and says so; a write that
 * failed is not sent again — the person checks the new profile and resubmits.
 */
export const PROFILE_FALLBACK_EVENT = "plasurf:profile-fallback";
export type ProfileFallback = { from: string; to: string };
function announceProfileFallback(from: string, to: string) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent<ProfileFallback>(PROFILE_FALLBACK_EVENT, { detail: { from, to } }));
}

/** 409 PROFILE_UNAVAILABLE for the token itself (not a switch to a deleted profile). */
async function tokenProfileGone(request: Request, response: Response) {
  if (response.status !== 409 || new URL(request.url).pathname.endsWith("/auth/session/profile")) return false;
  return (await response.clone().json().catch(() => null))?.code === "PROFILE_UNAVAILABLE";
}

function withToken(request: Request, token: string | null) {
  if (!token) return request;
  const headers = new Headers(request.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return new Request(request, { headers });
}

/**
 * Sends an API request with the member's token. When the API says the token
 * expired (ACCESS_TOKEN_EXPIRED), renews it for this tab's profile once and
 * sends the request again; without a session the retry goes as a guest.
 * When the token's profile was deleted (PROFILE_UNAVAILABLE), takes a token
 * for the default profile but answers the 409 as is: the screens reload for
 * the new profile and nothing is written for it unasked.
 */
export async function sendWithToken(request: Request): Promise<Response> {
  if (!request.url.startsWith(API_BASE_URL)) return transport(request);
  const retry = request.clone();
  const token = await accessToken();
  const response = await transport(withToken(request, token));
  // Several requests may hit it at once: the first one with the token renews.
  if (token && await tokenProfileGone(request, response) && access?.token === token) {
    const from = access.profileId;
    rememberTabProfile(null);
    access = null;
    const renewed = await refreshAccess();
    if (renewed) announceProfileFallback(from, renewed.profileId);
    return response;
  }
  if (response.status !== 401 || !token) return response;
  const code = (await response.clone().json().catch(() => null))?.code;
  if (code !== "ACCESS_TOKEN_EXPIRED") return response;
  const renewed = await refreshAccess();
  return transport(withToken(retry, renewed?.accessToken ?? null));
}
