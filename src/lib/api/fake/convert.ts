import type { ApiSchemas } from "../client";
import type { FeedReview, OwnReview, Place, PlaceRecord, ProfileRef, Region, Review } from "../../data/types";
import { placeInfo } from "../../mock/catalog";
import type { MockEngine } from "../../mock/engine";
import { accessPaths, apiMedia } from "./media";

// The mock store's domain values in the member API's shape (the reverse of
// lib/api/convert.ts). Only the fake server uses these.

const BUSINESS_STATUS = { operating: "operating", suspended: "temporarilyClosed", closed: "closed" } as const;

type PlaceBase = Pick<Place, "id" | "name" | "address" | "position" | "primaryType" | "businessStatus" | "photo">;

export function apiPublicFields(
  place: PlaceBase,
  more: { lotAddress: string | null; region: Region | null } = placeInfo(place as Place),
): ApiSchemas["PlacePublicFields"] {
  return {
    id: place.id,
    name: place.name,
    roadAddress: place.address,
    lotAddress: more.lotAddress,
    region: more.region,
    position: place.position,
    primaryCategory: place.primaryType,
    businessStatus: BUSINESS_STATUS[place.businessStatus],
    photo: place.photo ? { url: place.photo.url } : null,
  };
}

/** Guests get places without member records (savedMemberCount null). */
export function apiPlaceSummary(place: Place): ApiSchemas["PlaceSummary"] {
  return {
    ...apiPublicFields(place),
    viewer: place.savedMemberCount === null ? null : {
      savedByMe: place.savedByMe,
      savedByFollowing: place.savedByFollowing,
      savedProfileCount: place.savedMemberCount,
    },
  };
}

export function apiProfileRef(profile: ProfileRef): ApiSchemas["ProfileRef"] {
  return {
    id: profile.id,
    username: profile.username,
    nickname: profile.nickname,
    photo: profile.photo ? apiMedia(profile.photo, accessPaths.profilePhoto(profile.id, profile.photo.id)) : null,
  };
}

export function apiOwnReview(review: OwnReview): ApiSchemas["OwnReview"] {
  return {
    id: review.id,
    rating: review.rating,
    text: review.review,
    photos: review.photos.map((photo) => apiMedia(photo, accessPaths.reviewPhoto(review.id, photo.id))),
    createdAt: review.writtenAt ?? review.updatedAt,
    updatedAt: review.updatedAt,
    version: review.version,
    restricted: review.restricted,
  };
}

/** A record that exists (visibility is set once a record is created). */
export function apiRecord(record: PlaceRecord): ApiSchemas["PlaceRecord"] {
  return {
    placeId: record.placeId,
    saved: record.saved,
    savedPlaceIconCode: record.savedPlaceIconCode,
    memo: record.memo,
    visitStatus: record.visitStatus,
    visibility: record.visibility ?? "public",
    representativeReview: record.representativeRecord && apiOwnReview(record.representativeRecord),
  };
}

/** The mock leaves a record nobody created as an empty one with no visibility. */
export function recordExists(record: PlaceRecord | null): record is PlaceRecord {
  return !!record && record.visibility !== null;
}

/** The version others see on a review: the one reports are checked against. */
export function reviewVersionFor(engine: MockEngine, reviewId: string) {
  try {
    return engine.reportSnapshot({ kind: "review", reviewId }).version;
  } catch {
    return "1";
  }
}

export function apiRepresentativeReview(review: Review | FeedReview, version = "1"): ApiSchemas["RepresentativeReview"] {
  return {
    id: review.id,
    rating: review.rating,
    text: review.review,
    photos: review.photos.map((photo) => apiMedia(photo, accessPaths.reviewPhoto(review.id, photo.id))),
    createdAt: ("writtenAt" in review ? review.writtenAt : undefined) ?? review.updatedAt,
    updatedAt: review.updatedAt,
    version,
    author: apiProfileRef(review.author),
    placeId: review.placeId,
  };
}
