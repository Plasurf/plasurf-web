import type * as Api from "../../api/contract";

// What the mock store keeps, under the member API's names (contract.ts), and
// the API values it answers with. The store stands in for the server: it
// answers in the contract's types and knows nothing of the screens' ones.

// ---- Member images ----

/**
 * Where the API hands out a member image: each path answers with a redirect
 * to the image (the fake server's media routes).
 */
export const accessPaths = {
  profilePhoto: (profileId: string, mediaId: string) => `/profiles/${profileId}/photo/${mediaId}`,
  reviewPhoto: (reviewId: string, mediaId: string) => `/representative-reviews/${reviewId}/photos/${mediaId}`,
  postPhoto: (postId: string, mediaId: string) => `/posts/${postId}/photos/${mediaId}`,
  preview: (mediaId: string) => `/media/${mediaId}/preview`,
};

/** An uploaded image: whose it is and its display data URL, by media id. */
export type StoredMedia = { profileId: string; url: string };

// ---- Session ----

/**
 * The browser's session cookie as the store keeps it: a guest, a sign-up in
 * progress (signed in with a provider but not a member yet), or a member
 * acting as one of the account's profiles.
 */
export type StoredSession =
  | { state: "anonymous" }
  | { state: "signupRequired"; expiresAt: string }
  | { state: "authenticated"; accountId: string; profileId: string; expiresAt: string };

// ---- Profiles ----

/** A store account's profile (policy: 프로필 정보). */
export type StoredProfile = {
  id: string;
  username: string;
  nickname: string | null;
  /** A media id. */
  photoId: string | null;
  bio: string | null;
  visibility: "public" | "private";
  /** Under an operator's visibility restriction. */
  restricted: boolean;
};

/** A sample member (not a store account), with the counts the seed gives it. */
export type SeedProfile = Pick<StoredProfile, "id" | "username" | "nickname" | "photoId" | "bio"> & {
  followerCount: number;
  followingCount: number;
};

/** A profile as the API references it. */
export function profileRefOf({ id, username, nickname, photoId }: Pick<StoredProfile, "id" | "username" | "nickname" | "photoId">): Api.ProfileRef {
  return { id, username, nickname, photo: photoId ? { id: photoId, accessPath: accessPaths.profilePhoto(id, photoId) } : null };
}

// ---- Places ----

/**
 * A place of the catalog: its public information as the API shows it, plus
 * what the seed stands for that a server would count.
 */
export type StoredPlace = Api.PlacePublicFields & {
  locationDetail: string | null;
  description: Api.PlaceDescription;
  /** Public photos in the operators' order; the first is the card photo. */
  photos: Api.PublicPhoto[];
  /** Categories besides the primary one. */
  additionalCategories: Api.PlaceCategory[];
  /** The card photo as a member image id (seed reviews and posts show it), or null. */
  photoId: string | null;
  /** Saves by members outside the store (the server's count), before the viewer's own. */
  savedProfileCount: number;
};

/** A map area and how many places to answer (API: 지도 안의 장소 조회). */
export type MapBounds = { south: number; west: number; north: number; east: number };
export type AreaQuery = { bounds: MapBounds; center: Api.Position; limit: number };

// ---- Place records and representative reviews ----

/** A profile's representative review of a place (one per profile and place). */
export type StoredReview = {
  /** Kept across edits; a review written again after deletion gets a new id. */
  id: string;
  rating: number | null;
  text: string | null;
  /** Media ids, in order. */
  photoIds: string[];
  /** First written: NEW counts from here; edits do not renew it. */
  createdAt: string;
  /** Last content change. */
  updatedAt: string;
  /** Changes with every content edit (expectedReview, reports). */
  version: string;
  /** Under an operator's visibility restriction. */
  restricted: boolean;
};

/** A profile's record of one place; it exists once the profile first changed it. */
export type StoredRecord = Omit<Api.PlaceRecord, "representativeReview"> & {
  representativeReview: StoredReview | null;
};

/** A seeded review by a sample member (not a store account). */
export type SeedReview = Omit<StoredReview, "restricted"> & { placeId: string; authorId: string };

/** A post: several per place are allowed; it follows the author's profile visibility. */
export type StoredPost = {
  id: string;
  profileId: string;
  /** Posts saved before places were required have none: they are left out. */
  placeId: string | null;
  /** Normalized; empty when the post has only photos. */
  text: string;
  /** Media ids, in order. */
  photoIds: string[];
  createdAt: string;
  /** Last edit; equals createdAt until the post is edited. */
  updatedAt: string;
  /** Counts up with every edit. */
  version: number;
  /** A restriction applied to this post itself (none in the mock yet: operators restrict profiles and reviews). */
  restricted?: boolean;
};

/** A review as others read it, with the place it is about. */
export type ReviewEntry = { place: StoredPlace; review: Api.RepresentativeReview };

// ---- Answers ----

/** A member image as the API hands it out. */
export function mediaRefs(ids: string[], path: (mediaId: string) => string): Api.MediaRef[] {
  return ids.map((id) => ({ id, accessPath: path(id) }));
}

export function publicFields(place: StoredPlace): Api.PlacePublicFields {
  const { id, name, roadAddress, lotAddress, region, position, primaryCategory, businessStatus, photo } = place;
  return { id, name, roadAddress, lotAddress, region, position, primaryCategory, businessStatus, photo };
}

export function ownReview(review: StoredReview): Api.OwnReview {
  const { id, rating, text, photoIds, createdAt, updatedAt, version, restricted } = review;
  return {
    id, rating, text, photos: mediaRefs(photoIds, (mediaId) => accessPaths.reviewPhoto(id, mediaId)),
    createdAt, updatedAt, version, restricted,
  };
}

export function placeRecord(record: StoredRecord): Api.PlaceRecord {
  return { ...record, representativeReview: record.representativeReview && ownReview(record.representativeReview) };
}

/** The record a profile has before it first changes anything about a place. */
export function defaultRecord(placeId: string): StoredRecord {
  return {
    placeId, saved: false, savedPlaceIconCode: null, memo: null, visitStatus: null,
    // Policy: a record starts PUBLIC when first created.
    visibility: "public",
    representativeReview: null,
  };
}
