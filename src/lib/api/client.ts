import { pageQuery, type PageOptions } from "./pagination";
import { ensureApiReady } from "./runtime";
import { ApiError, type Page, type ConnectionDirection, type NewPost, type Place, type PlaceDetail, type PlaceRecord, type Post, type Profile, type RecordPatch, type Schema, type Session } from "./types";

// HTTP transport stays identical for MSW and the real same-origin API.
async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  await ensureApiReady();
  const multipart = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`/api/v1${path}`, {
    method,
    signal,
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
  search: (query: string, options: PageOptions = {}) =>
    request<Page<Place>>("GET", `/places?query=${encodeURIComponent(query)}&${pageQuery(options)}`, undefined, options.signal),
  place: (id: string) =>
    request<PlaceDetail>("GET", `/places/${encodeURIComponent(id)}`),
  followingRecords: (id: string, options: PageOptions = {}) =>
    request<Schema["RepresentativeRecordPage"]>(
      "GET",
      `/places/${encodeURIComponent(id)}/following-records?${pageQuery(options)}`, undefined, options.signal,
    ),
  savedByFollowing: (id: string, cursor?: string) =>
    request<Schema["ProfilePage"]>(
      "GET",
      `/places/${encodeURIComponent(id)}/saved-by-following${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),
  records: (
    view: "saved" | "recorded",
    visitStatus?: "wantToGo" | "visited" | "unset",
    options: PageOptions = {},
  ) =>
    request<Schema["MyPlaceRecordPage"]>(
      "GET",
      `/me/place-records?view=${view}${visitStatus ? `&visitStatus=${visitStatus}` : ""}&${pageQuery(options)}`, undefined, options.signal,
    ),
  patchRecord: (id: string, patch: RecordPatch) =>
    request<PlaceRecord>(
      "PATCH",
      `/me/place-records/${encodeURIComponent(id)}`,
      patch,
    ),
  profile: () => request<Profile>("GET", "/me/profile"),
  searchProfiles: (query: string, options: PageOptions = {}) => {
    const params = new URLSearchParams(pageQuery(options));
    params.set("query", query);
    return request<Schema["ProfilePage"]>("GET", `/profiles?${params}`, undefined, options.signal);
  },
  otherProfile: (id: string) =>
    request<Schema["OtherProfile"]>(
      "GET",
      `/profiles/${encodeURIComponent(id)}`,
    ),
  connections: (id: string, direction: ConnectionDirection, cursor?: string) =>
    request<Schema["ProfileConnectionPage"]>(
      "GET",
      `/profiles/${encodeURIComponent(id)}/connections?direction=${direction}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),
  profilePlaces: (id: string, options: PageOptions = {}) =>
    request<Schema["ProfileSavedPlacePage"]>(
      "GET",
      `/profiles/${encodeURIComponent(id)}/saved-places?${pageQuery(options)}`, undefined, options.signal,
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
  followingReviewFeed: (options: PageOptions = {}) => request<Schema["FeedPage"]>("GET", `/feed?${pageQuery(options)}`, undefined, options.signal),
  posts: (options: PageOptions = {}, placeId?: string) => {
    const query = new URLSearchParams(pageQuery(options));
    if (placeId) query.set("placeId", placeId);
    return request<Page<Post>>("GET", `/posts?${query}`, undefined, options.signal);
  },
  createPost: (post: NewPost) => request<Post>("POST", "/posts", post),
  followRequests: (direction: "received" | "sent", options: PageOptions = {}) =>
    request<Schema["FollowRequestPage"]>("GET", `/me/follow-requests?direction=${direction}&${pageQuery(options)}`, undefined, options.signal),
  decideFollowRequest: (id: string, decision: Schema["FollowDecision"]["decision"]) =>
    request<Schema["FollowRequest"]>("PATCH", `/me/follow-requests/${encodeURIComponent(id)}`, { decision }),
  closeFriends: (options: PageOptions = {}) =>
    request<Schema["ProfilePage"]>("GET", `/me/close-friends?${pageQuery(options)}`, undefined, options.signal),
  setCloseFriend: (id: string, closeFriend: boolean) =>
    request<void>(closeFriend ? "PUT" : "DELETE", `/me/close-friends/${encodeURIComponent(id)}`),
  blocks: (options: PageOptions = {}) =>
    request<Schema["ProfilePage"]>("GET", `/me/blocks?${pageQuery(options)}`, undefined, options.signal),
  setBlocked: (id: string, blocked: boolean) =>
    request<void>(blocked ? "PUT" : "DELETE", `/me/blocks/${encodeURIComponent(id)}`),
  report: (submission: Schema["ReportSubmission"]) =>
    request<Schema["ReportReceipt"]>("POST", "/reports", submission),
  notifications: (options: PageOptions = {}) =>
    request<Schema["NotificationPage"]>("GET", `/me/notifications?${pageQuery(options)}`, undefined, options.signal),
  map: (body: Schema["MapQuery"], signal?: AbortSignal) =>
    request<Schema["PlaceSearchPage"]>("POST", "/map/places/query", body, signal),
  options: () => request<Schema["PlaceOptions"]>("GET", "/place-options"),
  uploadMedia: (file: File) => {
    const body = new FormData();
    body.set("file", file);
    return request<Schema["UploadedMedia"]>("POST", "/media", body);
  },
};
