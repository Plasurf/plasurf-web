import type {
  FeedItem, FeedReview, Page, FollowRequest, MapHighlight, MyProfile, Notification, OwnReview, Place, PlaceDetail, PlaceRecord,
  Post, ProfileRef, ProfileView, RecordPatch, SavedPlace,
} from "../data/types";
import type * as Api from "./contract";
import { toMediaRefs, toProfilePhoto } from "./media";

// Member API answers as the domain types of lib/data/types.ts (decision
// 0001). Names that differ: primaryCategory → primaryType, temporarilyClosed →
// suspended, savedProfileCount → savedMemberCount, representativeReview →
// representativeRecord, review text → review, createdAt → writtenAt.

const BUSINESS_STATUS = { operating: "operating", temporarilyClosed: "suspended", closed: "closed" } as const;

function publicPlace(place: Api.PlacePublicFields) {
  return {
    id: place.id,
    name: place.name,
    address: place.roadAddress,
    lotAddress: place.lotAddress,
    region: place.region,
    position: place.position,
    primaryType: place.primaryCategory,
    businessStatus: BUSINESS_STATUS[place.businessStatus],
    // Public photos have no id; the URL identifies them.
    photo: place.photo && { id: place.photo.url, url: place.photo.url },
  };
}

export function toPlace(place: Api.PlaceSummary): Place {
  return {
    ...publicPlace(place),
    savedByMe: place.viewer?.savedByMe ?? false,
    savedByFollowing: place.viewer?.savedByFollowing ?? false,
    savedMemberCount: place.viewer?.savedProfileCount ?? null,
    visitStatus: place.viewer?.visitStatus ?? null,
  };
}

export async function toProfileRef(profile: Api.ProfileRef): Promise<ProfileRef> {
  return {
    id: profile.id,
    username: profile.username,
    nickname: profile.nickname,
    photo: profile.photo && await toProfilePhoto(profile.photo),
  };
}

async function toOwnReview(review: Api.OwnReview): Promise<OwnReview> {
  return {
    id: review.id,
    rating: review.rating,
    review: review.text,
    photos: await toMediaRefs(review.photos),
    updatedAt: review.updatedAt,
    writtenAt: review.createdAt,
    restricted: review.restricted,
    version: review.version,
  };
}

/** A member's place with no record yet: everything unset, no visibility. */
export function emptyRecord(placeId: string): PlaceRecord {
  return { placeId, saved: false, savedPlaceIconCode: null, memo: null, visitStatus: null, visibility: null, representativeRecord: null };
}

export async function toRecord(record: Api.PlaceRecord): Promise<PlaceRecord> {
  return {
    placeId: record.placeId,
    saved: record.saved,
    savedPlaceIconCode: record.savedPlaceIconCode,
    memo: record.memo,
    visitStatus: record.visitStatus,
    visibility: record.visibility,
    representativeRecord: record.representativeReview && await toOwnReview(record.representativeReview),
  };
}

export async function toPlaceDetail(detail: Api.PlaceDetail): Promise<PlaceDetail> {
  const { place, viewer, myRecord } = detail;
  return {
    place: {
      ...publicPlace(place),
      locationDetail: place.locationDetail,
      photos: place.photos,
      additionalTypes: place.categories.filter(({ code }) => code !== place.primaryCategory.code),
      description: place.description,
    },
    savedMemberCount: viewer?.savedProfileCount ?? null,
    following: viewer ? { savedProfiles: viewer.followingSavedProfileCount, reviews: viewer.followingReviewCount } : null,
    // Guests get no record; a member without one gets an empty record.
    myRecord: !viewer ? null : myRecord ? await toRecord(myRecord) : emptyRecord(place.id),
  };
}

export async function toFeedReview(review: Api.RepresentativeReview): Promise<FeedReview> {
  return {
    id: review.id,
    placeId: review.placeId,
    author: await toProfileRef(review.author),
    rating: review.rating,
    review: review.text,
    photos: await toMediaRefs(review.photos),
    updatedAt: review.updatedAt,
    writtenAt: review.createdAt,
    version: review.version,
  };
}

export function toApiRecordPatch(patch: RecordPatch): Api.RecordPatch {
  const { representativeRecord, ...rest } = patch;
  if (representativeRecord === undefined) return rest;
  if (representativeRecord === null) return { ...rest, representativeReview: null };
  const { review, ...content } = representativeRecord;
  return { ...rest, representativeReview: { ...content, ...(review !== undefined ? { text: review } : {}) } };
}

/** API highlight kinds: new → new, open → opened, hot → trending. */
export function toHighlight(highlight: Api.MapHighlight): MapHighlight {
  const place = toPlace(highlight.place);
  switch (highlight.kind) {
    case "new":
      return { kind: "new", place, reviewId: highlight.reviewId, reviewCreatedAt: highlight.reviewCreatedAt };
    case "open":
      return { kind: "opened", place, openedOn: highlight.openedOn };
    case "hot":
      return { kind: "trending", place, weeklySaves: highlight.weeklySaves };
  }
}

export async function toPost(post: Api.Post): Promise<Post> {
  return {
    id: post.id,
    author: await toProfileRef(post.author),
    place: { id: post.place.id, name: post.place.name, address: post.place.roadAddress, lotAddress: post.place.lotAddress, region: post.place.region },
    text: post.text ?? "",
    photos: await toMediaRefs(post.photos),
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    version: post.version,
  };
}

export async function toFeedItem(item: Api.FeedItem): Promise<FeedItem> {
  if (item.kind === "post") return { kind: "post", post: await toPost(item.post) };
  return { kind: "review", entry: { place: toPlace(item.place), record: await toFeedReview(item.review) } };
}

export async function toProfileView(profile: Api.ProfileView): Promise<ProfileView> {
  return {
    ...await toProfileRef(profile),
    bio: profile.bio,
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    version: profile.version,
  };
}

export async function toMyProfile(profile: Api.MyProfile): Promise<MyProfile> {
  return {
    ...await toProfileRef(profile),
    bio: profile.bio,
    visibility: profile.visibility ?? "public",
    // My own lists are always visible to me.
    followerCount: profile.followerCount ?? 0,
    followingCount: profile.followingCount ?? 0,
    restricted: profile.restricted,
  };
}

export function toSavedPlace({ place, effectiveIconCode }: Api.ProfileSavedPlacesPage["items"][number]): SavedPlace {
  const { id, name, address, lotAddress, region, position, primaryType, businessStatus, photo } = toPlace(place);
  return { id, name, address, lotAddress, region, position, primaryType, businessStatus, photo, effectiveIconCode };
}

export async function toFollowRequest(request: Api.FollowRequest): Promise<FollowRequest> {
  return { ...request, from: await toProfileRef(request.from), to: await toProfileRef(request.to) };
}

export async function toNotification(notification: Api.Notification): Promise<Notification> {
  return {
    id: notification.id,
    kind: notification.kind,
    createdAt: notification.createdAt,
    actor: notification.actor && await toProfileRef(notification.actor),
    followRequestId: notification.followRequestId,
    read: notification.readAt !== null,
  };
}

/** An API page with its items in the web's types (the cursor passes through untouched). */
export async function toPage<A, B>(page: { items: A[]; nextCursor: string | null }, convert: (item: A) => B | Promise<B>): Promise<Page<B>> {
  return { items: await Promise.all(page.items.map((item) => convert(item))), nextCursor: page.nextCursor };
}
