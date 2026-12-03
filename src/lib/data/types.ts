// Domain types for the client layer, named after plasurf-docs policy terms.
// They do not come from an API contract: the API is still undecided, and a
// real adapter will map whatever it returns onto these.

/** How a profile is shown wherever another profile is referenced. */
export type ProfileRef = {
  id: string;
  username: string;
  nickname: string | null;
  photo: { id: string; url: string } | null;
};

/** The current profile's follow state toward another profile. */
export type FollowState = "none" | "requested" | "following";

/** Everything the current profile has set up toward another profile. */
export type Relationship = {
  follow: FollowState;
  /** The pending request this profile sent, while `follow` is "requested". */
  requestId: string | null;
  /** Designated as a close friend (only while following). */
  closeFriend: boolean;
  /** Either side blocked the other: only basic profile information is shown. */
  blocked: boolean;
};

export type FollowRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type FollowRequest = {
  id: string;
  from: ProfileRef;
  to: ProfileRef;
  status: FollowRequestStatus;
  createdAt: string;
};

/** Profiles, posts and representative reviews can be reported (policy). */
export type ReportTarget =
  | { kind: "profile"; profileId: string }
  | { kind: "post"; postId: string }
  | { kind: "review"; reviewId: string };

/**
 * The content version the reporter saw. A report is tied to it: the same
 * profile reporting the same version again gets the existing report, and an
 * edited target can be reported anew.
 */
export type ReportSnapshot = { version: string };

export type ReportReason = "spam" | "harassment" | "hate" | "sexualContent" | "impersonation" | "other";

export type ReportReceipt = {
  id: string;
  createdAt: string;
  /** The same profile already reported this target: the existing report is returned. */
  alreadyReported: boolean;
};

// ---- Places (product policy: 장소와 회원 기록, 장소와 프로필 검색) ----

// The current profile's record for a place moves with the records area;
// until then it keeps the old shape.
import type { PlaceRecord } from "../api/types";

export type Position = { latitude: number; longitude: number };

/** A category from the flat list; each place has one as its representative. */
export type Category = { code: string; name: string; iconCode: string };

/**
 * Places count as operating unless closure or suspension is confirmed.
 * Closed places leave general search but stay in saved lists and links.
 */
export type BusinessStatus = "operating" | "suspended" | "closed";

/** A public place as listed in search, maps and collections. */
export type Place = {
  id: string;
  name: string;
  /** Full road address (목록에서는 축약할 수 있다). */
  address: string;
  position: Position;
  /** The representative category. */
  primaryType: Category;
  businessStatus: BusinessStatus;
  photo: { id: string; url: string } | null;
  // Member records about the place, judged for the current viewer. Guests
  // see public place information only: false / null.
  savedByMe: boolean;
  savedByFollowing: boolean;
  /** Profiles whose save the viewer may see; null for guests. */
  savedMemberCount: number | null;
};

/** The public information on a place's own page. */
export type PlaceInfo = Omit<Place, "savedByMe" | "savedByFollowing" | "savedMemberCount"> & {
  /** Floor, unit or entrance (최대 100자), shown apart from the address. */
  locationDetail: string | null;
  additionalTypes: Category[];
};

export type SavedPlaceIconOption = { code: string; label: string };

export type PlaceOptions = { categories: Category[]; savedPlaceIcons: SavedPlaceIconOption[] };

export type MapBounds = { south: number; west: number; north: number; east: number };

export type AreaQuery = { bounds: MapBounds; center: Position; limit: number };

/** Places in an area: one capped page; `truncated` says the area holds more. */
export type AreaPlaces = { items: Place[]; truncated: boolean };

export type Page<T> = { items: T[]; nextCursor: string | null };

/** A place's page: public information, plus member data for members only. */
export type PlaceDetail = {
  place: PlaceInfo;
  savedMemberCount: number | null;
  /** The current profile's own record; null for guests. */
  myRecord: PlaceRecord | null;
};

/** Editorial highlights for the home map (NEW·OPEN·HOT). */
export type MapHighlight =
  | { kind: "opened"; place: Place; openedAt: string }
  | { kind: "trending"; place: Place; weeklySaves: number; rank: number; rankScope: string };

/** A profile suggested to follow, with an optional reason line. */
export type ProfileSuggestion = { profile: ProfileRef & { bio: string | null; followerCount: number; followingCount: number }; reason?: string };
