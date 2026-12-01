import { ensureApiReady } from "./runtime";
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

// HTTP transport stays identical for MSW and the real same-origin API.
async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  await ensureApiReady();
  const multipart = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`/api/v1${path}`, {
    method,
    credentials: "same-origin",
    headers:
      body !== undefined && !multipart
        ? { "Content-Type": "application/json" }
        : undefined,
    body:
      body === undefined ? undefined : multipart ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    const error = (await response
      .json()
      .catch(() => ({
        code: "HTTP_ERROR",
        message: "요청을 처리하지 못했어요.",
      }))) as Schema["Error"];
    if (response.status === 401 && typeof window !== "undefined")
      window.dispatchEvent(new Event("plasurf:session-expired"));
    throw new ApiError(error.code, error.message, response.status);
  }
  return response.status === 204
    ? (undefined as T)
    : ((await response.json()) as T);
}

export const api = {
  session: () => request<Session>("GET", "/auth/session"),
  logout: () => request<void>("DELETE", "/auth/session"),
  startKakao: () => request<Schema["KakaoStart"]>("POST", "/auth/kakao/start"),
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
