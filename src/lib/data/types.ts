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
/** Reportable content read again: its version and what to show the reporter before they report it. */
export type ReportSnapshot = { version: string; preview: string };

export type ReportReason = "spam" | "harassment" | "hate" | "sexualContent" | "impersonation" | "other";

export type ReportReceipt = {
  id: string;
  createdAt: string;
  /** The same profile already reported this target: the existing report is returned. */
  alreadyReported: boolean;
};

// ---- Places (product policy: 장소와 회원 기록, 장소와 프로필 검색) ----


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
  /** Road address (도로명주소); null when the place has none. */
  address: string | null;
  /** Lot-number address (지번주소); null when the place has none. */
  lotAddress: string | null;
  /** The confirmed administrative area; null when none was confirmed. */
  region: Region | null;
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
  /** The current profile's visit status here, whatever its save or visibility; null for guests. */
  visitStatus: VisitStatus | null;
};

/** The public information on a place's own page. */
export type PlaceInfo = Omit<Place, "savedByMe" | "savedByFollowing" | "savedMemberCount" | "visitStatus"> & {
  /** Floor, unit or entrance (방문 안내, 최대 100자), shown apart from the address. */
  locationDetail: string | null;
  /** Public photos in the order an operator set; the first is the card photo. */
  photos: { url: string }[];
  additionalTypes: Category[];
  /** The operators' introduction; null when there is none. */
  description: string | null;
};

/** Administrative area names; a level that wasn't confirmed is null. */
export type Region = { sido: string | null; sigungu: string | null; eupmyeondong: string | null };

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
  /**
   * People I follow who saved it and their reviews, counted like those lists
   * (all of them, not one page); null for guests.
   */
  following: { savedProfiles: number; reviews: number } | null;
  /** The current profile's own record; null for guests. */
  myRecord: PlaceRecord | null;
};

/** Highlights for the home map (NEW·OPEN·HOT), inside a map area. */
export type MapHighlight =
  /** A review by a profile I follow first written in the last NEW_DAYS: the most recent one per place. */
  | { kind: "new"; place: Place; reviewId: string; reviewCreatedAt: string }
  /** Opened in the last OPEN_DAYS (a date, YYYY-MM-DD). */
  | { kind: "opened"; place: Place; openedOn: string }
  /** Saved by this many visible profiles this week (the place's own count, not a rank). */
  | { kind: "trending"; place: Place; weeklySaves: number };

/** Highlights in an area; `truncated` says a kind hit its cap. */
export type MapHighlights = { items: MapHighlight[]; truncated: boolean };

/** A profile suggested to follow, with an optional reason line. */
export type ProfileSuggestion = { profile: ProfileView; reason?: string };

// ---- My place records (product policy: 내 장소 기록의 구성, 대표 리뷰) ----

export type MediaRef = { id: string; url: string };

export type VisitStatus = "wantToGo" | "visited";

/** Shared by a place's saved fact and representative review. */
export type RecordVisibility = "public" | "closeFriends" | "private";

/** My representative review of a place: one per profile and place. */
export type OwnReview = {
  /** Kept across edits; a review written again after deletion gets a new id. */
  id: string;
  /** 1–5 in 0.5 steps. */
  rating: number | null;
  /** Up to 2,000 code points; whitespace-only text counts as none. */
  review: string | null;
  /** Up to 10. */
  photos: MediaRef[];
  /** Last content change: orders the feed. */
  updatedAt: string;
  /** First written: NEW counts from here, edits do not renew it. */
  writtenAt?: string;
  /** Under a visibility restriction; editing does not lift it. */
  restricted: boolean;
  /** Changes with every content edit; send it back to edit or delete (expectedReview). */
  version: string;
};

/**
 * The current profile's record for one place. Each part is independent:
 * a place can have a memo, visit status or review without being saved.
 */
export type PlaceRecord = {
  placeId: string;
  saved: boolean;
  /** Only while saved. */
  savedPlaceIconCode: string | null;
  /** Up to 500 code points, shown only to me. */
  memo: string | null;
  visitStatus: VisitStatus | null;
  visibility: RecordVisibility | null;
  representativeRecord: OwnReview | null;
};

export type ReviewPatch = { rating?: number | null; review?: string | null; photoIds?: string[] };

/** Only the given fields change; `null` clears an optional one. */
export type RecordPatch = {
  saved?: boolean;
  savedPlaceIconCode?: string | null;
  memo?: string | null;
  visitStatus?: VisitStatus | null;
  visibility?: RecordVisibility;
  /** null deletes the review; empty fields on an existing review delete it too. */
  representativeRecord?: ReviewPatch | null;
  /**
   * Required with `representativeRecord`: null for a new review, or the
   * review as the screen saw it. A review changed meanwhile is REVIEW_CHANGED.
   */
  expectedReview?: ReviewVersion | null;
};

/** The review a change is based on. */
export type ReviewVersion = { id: string; version: string };

export type MyPlaceEntry = { place: Place; record: PlaceRecord };

/** A representative review as others see it. */
export type Review = {
  id: string;
  placeId: string;
  author: ProfileRef;
  rating: number | null;
  review: string | null;
  photos: MediaRef[];
  updatedAt: string;
  /** The review's version, the same its author edits with: report with the one shown. */
  version: string;
};

// ---- Feed and posts (product policy: 홈 피드, 게시글) ----

/** A followed profile's representative review in the feed or on a map. */
export type FeedReview = Review & {
  /** First written: NEW counts from here; edits do not renew it. */
  writtenAt: string;
};

export type ReviewEntry = { place: Place; record: FeedReview };

/** A post: several per place are allowed; it follows the author's profile visibility. */
export type Post = {
  id: string;
  author: ProfileRef;
  place: Pick<Place, "id" | "name" | "address" | "lotAddress" | "region">;
  /** Up to 2,000 code points. */
  text: string;
  /** Up to 10. */
  photos: MediaRef[];
  createdAt: string;
  /** Last edit; equals createdAt until the post is edited. */
  updatedAt: string;
  /** Changes with every edit; compare as is. Reports keep the version they saw. */
  version: string;
};

/**
 * A post to write. `attemptKey` names this writing attempt: a retry of the
 * same post sends the same key and never makes a second post.
 */
export type NewPost = { placeId: string; text: string; photoIds: string[]; attemptKey: string };

/** An edit: the place stays the same; omitted fields keep their value. */
export type PostChange = { text?: string; photoIds?: string[] };

/**
 * One home feed item. Order: newest first (posts by creation, reviews by
 * their last content change); on a tie posts first; within a kind, the
 * higher id first.
 */
export type FeedItem =
  | { kind: "review"; entry: ReviewEntry }
  | { kind: "post"; post: Post };

// ---- Profiles (product policy: 프로필 정보, 사용자명 등록·변경과 재사용) ----

export type ProfileVisibility = "public" | "private";

export type ConnectionDirection = "followers" | "following";

/** My own profile. */
export type MyProfile = ProfileRef & {
  /** Up to 200 code points; line breaks kept. */
  bio: string | null;
  visibility: ProfileVisibility;
  followerCount: number;
  followingCount: number;
  restricted: boolean;
};

/**
 * Another profile's basic information. Counts follow the same rule as the
 * lists: hidden (null) when the viewer may not see who follows whom.
 */
export type ProfileView = ProfileRef & {
  bio: string | null;
  followerCount: number | null;
  followingCount: number | null;
  /** The version of what is shown: a report uses it. Null when the API gives none; the report dialog then reads it again. */
  version?: string | null;
};

/** Only the given fields change; `null` clears nickname, bio or photo. */
export type ProfilePatch = {
  /** Lowercased; the old name is kept from others for 30 days. */
  username?: string;
  /** Up to 20 code points; empty means none (the username shows instead). */
  nickname?: string | null;
  bio?: string | null;
  photoId?: string | null;
  visibility?: ProfileVisibility;
};

/** One of my account's profiles in the profile switcher. */
export type AccountProfile = ProfileRef & { isDefault: boolean };

/** A place another profile saved, with the icon that profile chose. */
export type SavedPlace = Pick<Place, "id" | "name" | "address" | "lotAddress" | "region" | "position" | "primaryType" | "businessStatus" | "photo"> & {
  effectiveIconCode: string;
};

// ---- Notifications (product policy: 앱 내 알림) ----

export type NotificationKind = "followRequestReceived" | "followRequestApproved" | "followerAdded";

export type Notification = {
  id: string;
  kind: NotificationKind;
  createdAt: string;
  /** Who it is about, as the viewer may see them now; null when they can't be shown any more. */
  actor: ProfileRef | null;
  /** Set only while the request can still be decided by me. */
  followRequestId: string | null;
  /** Read once opened on its own; opening the list does not read it. */
  read: boolean;
};

export type NotificationList = { items: Notification[]; unreadCount: number };

// ---- Accounts (product policy: 계정 가입과 인증) ----

export type Session =
  | { state: "anonymous" }
  /** Signed in with a provider but not yet a member. */
  | { state: "signupRequired"; expiresAt: string }
  | { state: "authenticated"; accountId: string; profileId: string; expiresAt: string };

/** The documents a sign-up accepts; the location terms are asked apart (LocationConsent). */
export type ConsentKey = "termsOfService" | "privacy";
export type ConsentItem = { key: ConsentKey; version: string; title: string; url: string; required: true };
/** A published consent document version: its text is Markdown. */
export type ConsentDocument = { code: string; version: string; title: string; content: string };
export type ConsentAcceptance = { key: ConsentKey; version: string };

export type OAuthProvider = "kakao" | "naver" | "google";

/** The location terms in effect: read at `url` (the consent document page). */
export type LocationTerms = { code: string; version: string; title: string; url: string };
/**
 * My account's current-location consent (policy: 현재 위치 이용): the terms in
 * effect (null when none is), and whether I consented to that version.
 */
export type LocationConsent = { terms: LocationTerms | null; consented: boolean };

/** The signed-in account as its owner sees it in account settings. */
export type AccountInfo = { email: string; providers: OAuthProvider[]; hasPassword: boolean };

export type SignupContext = {
  /** Email sign-ups set a password; social ones sign in with the provider. */
  method: "email" | "social";
  expiresAt: string;
  /** Current versions; signing up records the ones accepted. */
  requiredConsents: ConsentItem[];
  /** Verified in this signup, not yet held by anyone. */
  verifiedEmail: string | null;
};

/** A sign-up code was sent: valid 10 minutes, up to 10 tries. */
export type SignupCode = { challengeId: string; expiresAt: string };

export type NewAccount = {
  email: string;
  /** Email sign-ups only (10–128 code points, spaces kept). */
  password?: string;
  username: string;
  nickname: string | null;
  acceptedConsents: ConsentAcceptance[];
};
