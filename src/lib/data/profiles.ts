import { mockClient } from "./mock";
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
  connections(profileId: string, direction: "followers" | "following", cursor?: string): Promise<Page<ProfileView>>;
  /** Places the profile saved that the viewer may see. */
  savedPlaces(profileId: string): Promise<SavedPlace[]>;
  /** The profile's representative review of a place, if the viewer may see it. */
  review(profileId: string, placeId: string): Promise<Review>;
};

export const profiles = mockClient<ProfilesClient>("profiles", {
  me: (store) => store.myProfile(),
  updateMe: (store, patch) => store.updateMyProfile(patch),
  get: (store, profileId) => store.profileView(profileId),
  search: (store, query, cursor) => store.searchProfiles(query, cursor),
  connections: (store, profileId, direction, cursor) => store.profileConnections(profileId, direction, cursor),
  savedPlaces: (store, profileId) => store.profileSavedPlaces(profileId),
  review: (store, profileId, placeId) => store.profileReview(profileId, placeId),
});
