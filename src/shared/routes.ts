/**
 * Every in-app path to a place, post or profile, in one place. Ids are
 * encoded, so a path is safe whatever the id holds.
 */
const id = encodeURIComponent;

/** A place page tab ("my" is kept by old links and opens the info tab). */
export type PlaceTab = "following" | "posts" | "my";

export const routes = {
  place: (placeId: string, tab?: PlaceTab) => `/places/${id(placeId)}${tab ? `?tab=${tab}` : ""}`,
  placeReview: (placeId: string) => `/places/${id(placeId)}/review`,
  newPost: (placeId: string) => `/places/${id(placeId)}/posts/new`,
  editPost: (placeId: string, postId: string) => `/places/${id(placeId)}/posts/${id(postId)}/edit`,
  profile: (profileId: string) => `/profiles/${id(profileId)}`,
  /** My profile with settings open at the account tab (sign-in methods, logout, withdrawal). */
  accountSettings: () => "/profile?settings=account",
  /** Taking a scheduled withdrawal back; `scheduled` is the deadline just set. */
  accountRecovery: (scheduled?: string) => `/account/recovery${scheduled ? `?scheduled=${id(scheduled)}` : ""}`,
  /** 개인정보 처리방침: the one in effect, or one version by its effective date (YYYY-MM-DD). */
  privacy: (effectiveOn?: string) => `/privacy${effectiveOn ? `/${id(effectiveOn)}` : ""}`,
};
