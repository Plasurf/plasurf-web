import { api, ok } from "../api/client";
import { toFeedReview, toMyProfile, toProfileRef, toProfileView, toSavedPlace } from "../api/convert";
import { allPages, MAX_PAGE } from "../api/pages";
import { DataError } from "./errors";
import { dataClient } from "./run";
import type { MyProfile, Page, ProfilePatch, ProfileRef, ProfileView, Review, SavedPlace } from "./types";

/** Limits in code points (see text.ts). */
export const MAX_NICKNAME = 20;
export const MAX_BIO = 200;
/** A username search, without the leading "@". */
export const MAX_USERNAME_QUERY = 30;

/** Profiles (product policy: 프로필 정보, 공개 범위, 프로필 기본 정보와 관계 목록). Members only. */
export type ProfilesClient = {
  me(): Promise<MyProfile>;
  /**
   * Change my profile. Nickname and bio are trimmed (bio keeps inner line
   * breaks), NFC-normalized and counted in code points. A new username
   * frees the old one only after 30 days. Turning public approves waiting
   * follow requests.
   */
  updateMe(patch: ProfilePatch): Promise<MyProfile>;
  /** Basic information; counts are hidden when the lists are. */
  get(profileId: string): Promise<{ profile: ProfileView }>;
  /** Usernames containing the query, exact match first. */
  search(query: string, cursor?: string): Promise<Page<ProfileRef>>;
  /** Followers or following, when the viewer may see them. */
  connections(profileId: string, direction: "followers" | "following", cursor?: string): Promise<Page<ProfileRef>>;
  /** Places the profile saved that the viewer may see (all of them: the profile map shows every one). */
  savedPlaces(profileId: string): Promise<SavedPlace[]>;
  /** The profile's representative review of a place, if the viewer may see it. */
  review(profileId: string, placeId: string): Promise<Review>;
};

export const profiles = dataClient<ProfilesClient>("profiles", {
  me: async () => toMyProfile(await ok(api.GET("/me/profile"))),
  updateMe: async (patch) => toMyProfile(await ok(api.PATCH("/me/profile", { body: patch }))),
  get: async (profileId) => ({ profile: await toProfileView(await ok(api.GET("/profiles/{profileId}", { params: { path: { profileId } } }))) }),
  async search(query, cursor) {
    const page = await ok(api.GET("/profiles", { params: { query: { q: query, cursor } } }));
    return { items: await Promise.all(page.items.map(toProfileRef)), nextCursor: page.nextCursor };
  },
  async connections(profileId, direction, cursor) {
    const page = await ok(api.GET("/profiles/{profileId}/connections", { params: { path: { profileId }, query: { direction, cursor } } }));
    return { items: await Promise.all(page.items.map(toProfileRef)), nextCursor: page.nextCursor };
  },
  savedPlaces: (profileId) => allPages(async (cursor) => {
    const page = await ok(api.GET("/profiles/{profileId}/saved-places", { params: { path: { profileId }, query: { cursor, limit: MAX_PAGE } } }));
    return { items: page.items.map(toSavedPlace), nextCursor: page.nextCursor };
  }),
  async review(profileId, placeId) {
    const page = await ok(api.GET("/places/{placeId}/representative-reviews", { params: { path: { placeId }, query: { profileId } } }));
    const [review] = page.items;
    if (!review) throw new DataError("REVIEW_NOT_FOUND", "남긴 기록이 없어요.", "notFound");
    return toFeedReview(review);
  },
});
