import { MockEngine } from "../mock/engine";
import {
  ApiError,
  type Page,
  type Place,
  type PlaceDetail,
  type PlaceRecord,
  type Profile,
  type RecordPatch,
  type Schema,
  type Session,
} from "./types";

let engine: MockEngine | undefined;
export function mockEngine() {
  if (typeof window === "undefined")
    throw new Error("Mock API is browser-only.");
  return (engine ??= new MockEngine(window.localStorage));
}

// The browser mock uses the same paths and DTOs as plasurf-specs/api/openapi.yaml.
// Replace this transport with same-origin fetch when the real API is ready.
async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, 130));
  try {
    return await mockEngine().request<T>(method, `/api/v1${path}`, body);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      window.dispatchEvent(new Event("plasurf:session-expired"));
    throw error;
  }
}

export const api = {
  session: () => request<Session>("GET", "/auth/session"),
  logout: () => request<void>("DELETE", "/auth/session"),
  startKakao: async () => {
    const result = await request<Schema["KakaoStart"]>(
      "POST",
      "/auth/kakao/start",
    );
    // Simulate the external provider + server callback only inside this mock.
    // The result screen reads GET /auth/session, as required by the contract.
    mockEngine().simulateOAuthRedirect();
    return result;
  },
  signupContext: () => request<Schema["SignupContext"]>("GET", "/signup"),
  sendEmail: (email: string) =>
    request<Schema["AcceptedEmail"]>("POST", "/signup/email-challenges", {
      email,
    }),
  verifyEmail: (email: string, code: string) =>
    request<Schema["VerifiedEmail"]>("POST", "/signup/email-verifications", {
      email,
      code,
    }),
  completeSignup: (body: Schema["SignupCompletion"]) =>
    request<Session>("POST", "/signup", body),
  search: (query: string) =>
    request<Page<Place>>("GET", `/places?query=${encodeURIComponent(query)}`),
  place: (id: string) =>
    request<PlaceDetail>("GET", `/places/${encodeURIComponent(id)}`),
  followingRecords: (id: string) =>
    request<Schema["RepresentativeRecordPage"]>(
      "GET",
      `/places/${encodeURIComponent(id)}/following-records`,
    ),
  savedByFollowing: (id: string) =>
    request<Schema["ProfilePage"]>(
      "GET",
      `/places/${encodeURIComponent(id)}/saved-by-following`,
    ),
  records: (
    view: "saved" | "recorded",
    visitStatus?: "wantToGo" | "visited" | "unset",
  ) =>
    request<Schema["MyPlaceRecordPage"]>(
      "GET",
      `/me/place-records?view=${view}${visitStatus ? `&visitStatus=${visitStatus}` : ""}`,
    ),
  patchRecord: (id: string, patch: RecordPatch) =>
    request<PlaceRecord>(
      "PATCH",
      `/me/place-records/${encodeURIComponent(id)}`,
      patch,
    ),
  profile: () => request<Profile>("GET", "/me/profile"),
  otherProfile: (id: string) =>
    request<Schema["OtherProfile"]>(
      "GET",
      `/profiles/${encodeURIComponent(id)}`,
    ),
  profilePlaces: (id: string) =>
    request<Schema["ProfileSavedPlacePage"]>(
      "GET",
      `/profiles/${encodeURIComponent(id)}/saved-places`,
    ),
  profileRecord: (profileId: string, placeId: string) =>
    request<Schema["RepresentativeRecord"]>(
      "GET",
      `/profiles/${encodeURIComponent(profileId)}/places/${encodeURIComponent(placeId)}/representative-record`,
    ),
  follow: (id: string) =>
    request<Schema["FollowResult"]>(
      "POST",
      `/profiles/${encodeURIComponent(id)}/follow`,
    ),
  unfollow: (id: string) =>
    request<void>("DELETE", `/me/following/${encodeURIComponent(id)}`),
  patchProfile: (patch: Schema["ProfilePatch"]) =>
    request<Profile>("PATCH", "/me/profile", patch),
  feed: () => request<Schema["FeedPage"]>("GET", "/feed"),
  notifications: () =>
    request<Schema["NotificationPage"]>("GET", "/me/notifications"),
  map: (body: Schema["MapQuery"]) =>
    request<Schema["PlaceSearchPage"]>("POST", "/map/places/query", body),
  options: () => request<Schema["PlaceOptions"]>("GET", "/place-options"),
  uploadMedia: (file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<Schema["UploadedMedia"]>("POST", "/media", body);
  },
};
