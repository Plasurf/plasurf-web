import type * as Api from "../../api/contract";
import { avatarUrls, demoProfile, feed, friends, seedRecords } from "../data";
import { suggestedFeed } from "../suggestions";
import { connectionProfiles } from "../connections";
import { placePhotoUrls } from "../catalog";
import { postPhotoUrls } from "../posts";
import { seedTime } from "../seed-time";
import type { SeedReview, StoredMedia, StoredPost, StoredProfile, StoredRecord, StoredSession } from "./model";

export const sampleReviews: SeedReview[] = [...feed, ...suggestedFeed];
export const otherProfiles = connectionProfiles;

/** Seed images by media id (place photos, avatars, post photos): served like uploads. */
export const seedMediaUrls: Record<string, string> = Object.fromEntries([
  ...Object.entries(placePhotoUrls),
  ...Object.entries(avatarUrls),
  ...Object.entries(postPhotoUrls),
]);

/** The saved data's format: saves of another one start over from the seed. */
export const DATABASE_VERSION = 2;

export const STORAGE_KEY = "plasurf.prototype.v1";
/** The consent documents a sign-up needs, current versions (API: SignupSession.requiredConsents): these two only. */
export const consents: Api.ConsentDocument[] = [
  {
    code: "termsOfService",
    version: "2026-11",
    title: "서비스 이용약관",
    documentUrl: "/legal/termsOfService/2026-11",
  },
  {
    code: "privacy",
    version: "2026-11",
    title: "개인정보 수집 및 이용",
    documentUrl: "/legal/privacy/2026-11",
  },
];
/**
 * The location terms in effect (API: LocationConsent.document), asked before
 * the current location is used, not at sign-up. Tests may publish another
 * version or none (Database.locationTerms).
 */
export const LOCATION_TERMS_CODE = "locationInformation";
export const locationTerms: Record<string, Api.ConsentDocument> = {
  "2026-11": {
    code: LOCATION_TERMS_CODE,
    version: "2026-11",
    title: "위치정보 이용약관",
    documentUrl: "/legal/locationInformation/2026-11",
  },
  "2027-01": {
    code: LOCATION_TERMS_CODE,
    version: "2027-01",
    title: "위치정보 이용약관",
    documentUrl: "/legal/locationInformation/2027-01",
  },
};
export const LOCATION_TERMS_VERSION = "2026-11";
/**
 * Published consent documents by "code@version" (GET /consent-documents/{code}/{version}):
 * the texts (Markdown) of the versions above, readable without signing in.
 */
export const consentContents: Record<string, string> = {
  "termsOfService@2026-11": `## 제1조 (목적)

이 약관은 Plasurf(이하 "서비스")를 이용하는 조건과 절차를 정합니다.

## 제2조 (서비스 이용)

- 회원은 장소를 모으고 기록하며, 다른 회원과 장소를 나눌 수 있습니다.
- 다른 사람의 권리를 침해하는 기록은 제한될 수 있습니다.

> 프로토타입의 예시 문서입니다. 실제 약관이 아닙니다.`,
  "privacy@2026-11": `## 수집하는 항목

1. **필수:** 이메일, 사용자명, 비밀번호(이메일 가입)
2. **선택:** 닉네임, 소개, 프로필 사진

## 이용 목적

계정 확인, 서비스 제공과 문의 응대에 사용합니다.

> 프로토타입의 예시 문서입니다. 실제 약관이 아닙니다.`,
  "locationInformation@2026-11": `## 위치정보의 이용

지도에서 내 주변 장소를 보여 줄 때만 기기 위치를 사용하며, 위치를 서버에 저장하지 않습니다.

> 프로토타입의 예시 문서입니다. 실제 약관이 아닙니다.`,
  "locationInformation@2027-01": `## 위치정보의 이용

현재 위치로 이동을 누를 때만 기기 위치를 사용합니다. 위치는 지도를 옮기고 장소까지의 거리를 보여 주는 데만 쓰며 서버에 저장하지 않습니다.

> 프로토타입의 예시 문서입니다. 실제 약관이 아닙니다.`,
};
export type Account = {
  email: string;
  /** Set when the account signs in with email and password (NFC, spaces kept). */
  password?: string;
  /** Social sign-ins linked to the account; accounts saved before this field signed up with Kakao. */
  providers?: OAuthProvider[];
  /** Withdrawal scheduled: hidden, signed out, recoverable until the deadline (policy: 계정 탈퇴와 복구). */
  withdrawal?: { requestedAt: string; recoveryDeadline: string };
  /**
   * Another profile of the account keyed here (policy: 여러 프로필 사용). Its
   * entry holds only that profile's data; sign-in methods, withdrawal and the
   * default profile stay on the owner's entry.
   */
  ownerId?: string;
  /** The profile a new sign-in starts with (owner entries); its own profile when unset. */
  defaultProfileId?: string;
  profile: StoredProfile;
  records: Record<string, StoredRecord>;
  followingIds: string[];
  closeFriendIds: string[];
  blockedIds: string[];
  /** Followers this profile ended (block, removal); static mock data keeps them otherwise. */
  removedFollowerIds: string[];
  /** Notifications opened one by one (policy: 앱 내 알림). */
  readNotificationIds?: string[];
  /** When each place was saved (lists sort by it); seed records have none and sort last. */
  savedAt?: Record<string, string>;
  /** When each place record last changed (my records sort by it); seed records have none. */
  recordUpdatedAt?: Record<string, string>;
  /**
   * Current-location consents, newest last (API: account_location_consents;
   * owner entries). One without `endedAt` at most; only that one, for the
   * version in effect, lets the account use its location.
   */
  locationConsents?: StoredLocationConsent[];
};

export type StoredLocationConsent = {
  version: string;
  acceptedAt: string;
  endedAt?: string;
  endReason?: "WITHDRAWN" | "REPLACED";
};
export type StoredFollowRequest = {
  id: string;
  senderId: string;
  recipientId: string;
  status: Api.FollowRequest["status"];
  createdAt: string;
  /** Decided by the recipient (not by turning public): keeps its notification. */
  decidedByRecipient?: true;
  /** Ended by a block: the recipient keeps the notification, without an action. */
  endedByBlock?: true;
};
export type StoredReport = {
  id: string;
  reporterId: string;
  targetType: Api.ReportCreate["targetType"];
  targetId: string;
  /** The content version the reporter saw. */
  version: string;
  reason: Api.ReportReason;
  description: string | null;
  createdAt: string;
};
/** A short opaque version for content without its own revision counter. */
export const contentVersion = (content: string) => {
  let hash = 5381;
  for (const char of content) hash = (hash * 33 + char.codePointAt(0)!) >>> 0;
  return hash.toString(36);
};
export const REPORT_REASONS: Api.ReportReason[] = ["spam", "harassment", "hate", "sexualContent", "impersonation", "other"];
// Mock members other than the demo accounts that keep their profile private:
// following them sends a request that stays pending.
export const privateMockProfiles = new Set(["suggested-taeo"]);
// Requests waiting for the demo profile; listed while it is private and
// approved automatically when it turns public again (policy).
export const seedFollowRequests = (): StoredFollowRequest[] => [
  { id: "request-seed-1", senderId: "member-61", recipientId: demoProfile.id, status: "pending", createdAt: seedTime("2026-12-02T09:30:00Z") },
  { id: "request-seed-2", senderId: "member-74", recipientId: demoProfile.id, status: "pending", createdAt: seedTime("2026-12-01T13:10:00Z") },
];
export type StoredPostKey = { placeId: string; text: string; photoIds: string[]; postId: string; createdAt: string };

export type Database = {
  version: typeof DATABASE_VERSION;
  /** Uploaded images by media id. */
  media: Record<string, StoredMedia>;
  posts: StoredPost[];
  accounts: Record<string, Account>;
  session: StoredSession;
  identity: string;
  verifiedEmail: string | null;
  /** The active sign-up code; a new send replaces it, success uses it up. */
  challenge: { id?: string; email: string; expiresAt: number; attempts?: number } | null;
  /** The withdrawal code in use (one per account at a time). */
  withdrawalChallenge?: StoredChallenge | null;
  /**
   * The withdrawal-recovery cookie: a pending account signed in again and
   * may take its withdrawal back until `expiresAt` (ms).
   */
  withdrawalRecovery?: { accountId: string; expiresAt: number } | null;
  /** How the sign-up in progress started (email needs a password at the end). */
  signupMethod?: { kind: "email" } | { kind: "social"; provider: OAuthProvider } | null;
  /** Password links by token: one use, until `expiresAt` (ms). */
  resetLinks?: Record<string, { accountId: string; expiresAt: number; used: boolean; sentAt: number }>;
  /** The profile-deletion code in use: for one profile of one account. */
  profileDeletionChallenge?: (StoredChallenge & { profileId: string }) | null;
  /** Withdrawal code sends per account, for the 10-minute limit. */
  withdrawalSends?: Record<string, number[]>;
  /** Upload addresses issued per account, for the 60-minute limit (API: 이미지 업로드 주소 발급). */
  uploadIssues?: Record<string, number[]>;
  /** Accepted sign-up sends per address (lower case), for the 10-minute limit. */
  signupSends?: Record<string, number[]>;
  /** The location terms version in effect; null: none in effect. Unset: LOCATION_TERMS_VERSION. */
  locationTerms?: string | null;
  followRequests: StoredFollowRequest[];
  reports: StoredReport[];
  /** Released usernames kept from others until the time given (ms). */
  usernameHolds: Record<string, number>;
  /** Failed password sign-ins by address (lower case), for the attempt limit. */
  loginFailures?: Record<string, { count: number; blockedUntil: number }>;
  /** Edits to seeded reviews (Mock panel: a friend edits a review), by review id. */
  reviewEdits?: Record<string, { text: string; updatedAt: string; version: string }>;
  /** Deleted profiles by id, with their account: their tokens answer PROFILE_UNAVAILABLE. */
  deletedProfiles?: Record<string, string>;
  /**
   * Post creation attempts by "profileId:Idempotency-Key" (policy: 게시글 작성
   * 재시도). Kept POST_KEY_HOURS after the post was written.
   */
  postKeys?: Record<string, StoredPostKey>;
  /** Things other members did that notify someone (Mock panel scenarios). */
  events?: MockEvent[];
  /** Development settings for the Mock panel. */
  dev?: DevSettings;
};

export type MockEvent = {
  id: string;
  kind: "followerAdded" | "followRequestApproved";
  actorId: string;
  recipientId: string;
  createdAt: string;
};

/** A sign-up mail the mock "sent" (nothing leaves the browser). */
/** What a mailed code is for; sign-up when absent (older saved mail). */
export type MailPurpose = "signup" | "withdrawal" | "passwordReset" | "profileDeletion";
export type OutboxMail = {
  id: string; to: string; code: string; sentAt: number; expiresAt: number; purpose?: MailPurpose;
  /** A link mail (password reset): the in-app path it opens. */
  link?: string;
};

export type OAuthProvider = Api.OAuthProvider;
/** A code for an account action (withdrawal). */
export type StoredChallenge = { id: string; accountId: string; email: string; expiresAt: number; attempts: number };

export type FailureKind = "invalid" | "unauthenticated" | "forbidden" | "notFound" | "conflict" | "unavailable";

export type DevSettings = {
  /** Added to the real clock (ms): moves the store's time forward. */
  clockOffset: number;
  /** Delay before each data call (ms). */
  latency: number;
  /** Every data call fails as unavailable. */
  failAll: boolean;
  /** Data calls that fail, keyed "area.method". */
  failures: Record<string, FailureKind>;
  photoFailure: boolean;
  storageFull: boolean;
  /** The next social account linking conflicts (it belongs to another account). */
  linkConflict?: boolean;
  /** The next photo attachment finds its image still being prepared (409 MEDIA_NOT_READY). */
  mediaNotReady?: boolean;
  outbox: OutboxMail[];
};

export const DEFAULT_LATENCY = 80;
export const initialDevSettings = (): DevSettings => ({
  clockOffset: 0, latency: DEFAULT_LATENCY, failAll: false, failures: {}, photoFailure: false, storageFull: false, outbox: [],
});
export type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
export const expires = (now = Date.now()) => new Date(now + 86_400_000).toISOString();
export const memberSession = (id: string, profileId: string, now = Date.now()): StoredSession => ({
  state: "authenticated",
  accountId: id,
  profileId,
  expiresAt: expires(now),
});
export const initial = (): Database => ({
  version: DATABASE_VERSION,
  media: {},
  posts: [],
  accounts: {
    demo: {
      email: "surfer@example.com",
      profile: structuredClone(demoProfile),
      records: seedRecords(),
      followingIds: friends.map((p) => p.id),
      closeFriendIds: [],
      blockedIds: [],
      removedFollowerIds: [],
    },
  },
  session: memberSession("demo", demoProfile.id),
  identity: "demo",
  verifiedEmail: null,
  challenge: null,
  followRequests: seedFollowRequests(),
  reports: [],
  usernameHolds: {},
  events: [],
  dev: initialDevSettings(),
});
