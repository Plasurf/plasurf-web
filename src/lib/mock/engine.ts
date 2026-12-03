import { paginate } from "./pagination";
import { ApiError, type ReviewFeedEntry, type Page, type PlaceRecord, type Profile, type RecordPatch, type Schema, type Session } from "../api/types";
import { demoProfile, emptyRecord, feed, friends, places, profileSummary, seedRecords, types } from "./data";
import { savedByProfile, suggestedFeed } from "./suggestions";
import { DataError } from "../data/errors";
import type {
  AreaPlaces, AreaQuery, FeedItem, FollowRequest, FollowState, MapHighlight, MyPlaceEntry, NewPost, OwnReview,
  FeedReview, MyProfile, Page as DataPage, Place, Post, ProfilePatch, ProfileView, ReviewEntry, SavedPlace,
  PlaceDetail, PlaceOptions, Review, ReviewPatch, Notification, NotificationList, NewAccount, SignupCode, SignupContext,
  ProfileRef, ProfileSuggestion, Relationship, ReportReason, ReportReceipt, ReportSnapshot, ReportTarget,
} from "../data/types";
import { mapHighlights } from "./highlights";
import { descriptions } from "./catalog";
import { suggestedProfiles } from "./suggestions";
import { normalizeText, textLength } from "../data/text";
import { normalizeUsername, USERNAME_HOLD_DAYS, usernameProblem } from "../data/username";
import { SIGNUP_CODE_ATTEMPTS, SIGNUP_CODE_MINUTES, SIGNUP_SENDS_PER_10_MINUTES } from "../data/accounts";
import { compareFeedItems } from "../data/feed-order";
import { connectionProfiles, mockFollowerIds, mockFollowingIds } from "./connections";
import { postSummary, samplePosts, type StoredPost } from "./posts";

const sampleReviews = [...feed, ...suggestedFeed];
const otherProfiles = connectionProfiles;

export const STORAGE_KEY = "plasurf.prototype.v1";
import { DEMO_CODE } from "../demo";
export { DEMO_CODE } from "../demo";
export const consents: Schema["ConsentItem"][] = [
  {
    key: "termsOfService",
    version: "2026-11",
    title: "서비스 이용약관",
    url: "/legal/terms",
    required: true,
  },
  {
    key: "privacy",
    version: "2026-11",
    title: "개인정보 수집 및 이용",
    url: "/legal/privacy",
    required: true,
  },
  {
    key: "locationInformation",
    version: "2026-11",
    title: "위치정보 이용약관",
    url: "/legal/location",
    required: true,
  },
];
type Account = {
  email: string;
  profile: Profile;
  records: Record<string, PlaceRecord>;
  followingIds: string[];
  closeFriendIds: string[];
  blockedIds: string[];
  /** Followers this profile ended (block, removal); static mock data keeps them otherwise. */
  removedFollowerIds: string[];
  /** Notifications opened one by one (policy: 앱 내 알림). */
  readNotificationIds?: string[];
};
type StoredFollowRequest = {
  id: string;
  senderId: string;
  recipientId: string;
  state: FollowRequest["status"];
  createdAt: string;
  /** Decided by the recipient (not by turning public): keeps its notification. */
  decidedByRecipient?: true;
};
type StoredReport = {
  id: string;
  reporterId: string;
  target: ReportTarget;
  /** The content version the reporter saw. */
  version: string;
  reason: ReportReason;
  note: string | null;
  createdAt: string;
};
/** A short opaque version for content without its own revision counter. */
const contentVersion = (content: string) => {
  let hash = 5381;
  for (const char of content) hash = (hash * 33 + char.codePointAt(0)!) >>> 0;
  return hash.toString(36);
};
const REPORT_REASONS: ReportReason[] = ["spam", "harassment", "hate", "sexualContent", "impersonation", "other"];
// Mock members other than the demo accounts that keep their profile private:
// following them sends a request that stays pending.
const privateMockProfiles = new Set(["suggested-taeo"]);
// Requests waiting for the demo profile; listed while it is private and
// approved automatically when it turns public again (policy).
const seedFollowRequests = (): StoredFollowRequest[] => [
  { id: "request-seed-1", senderId: "member-61", recipientId: demoProfile.id, state: "pending", createdAt: "2026-12-02T09:30:00Z" },
  { id: "request-seed-2", senderId: "member-74", recipientId: demoProfile.id, state: "pending", createdAt: "2026-12-01T13:10:00Z" },
];
type Database = {
  version: 1;
  media: Record<string, { profileId: string; url: string }>;
  posts: StoredPost[];
  accounts: Record<string, Account>;
  session: Session;
  identity: string;
  verifiedEmail: string | null;
  /** The active sign-up code; a new send replaces it, success uses it up. */
  challenge: { email: string; expiresAt: number; attempts?: number } | null;
  /** Accepted sign-up sends per address (lower case), for the 10-minute limit. */
  signupSends?: Record<string, number[]>;
  followRequests: StoredFollowRequest[];
  reports: StoredReport[];
  /** Released usernames kept from others until the time given (ms). */
  usernameHolds: Record<string, number>;
};
type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;
const expires = () => new Date(Date.now() + 86_400_000).toISOString();
const memberSession = (id: string, profileId: string): Session => ({
  state: "authenticated",
  accountId: id,
  profileId,
  expiresAt: expires(),
});
const initial = (): Database => ({
  version: 1,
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
});

export class MockEngine {
  private db: Database;
  constructor(private storage: Storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      this.db =
        saved?.version === 1 && saved.accounts && saved.session
          ? saved
          : initial();
    } catch {
      this.db = initial();
    }
    this.db.media ??= {};
    this.db.posts ??= [];
    this.db.followRequests ??= seedFollowRequests();
    this.db.reports ??= [];
    this.db.usernameHolds ??= {};
    for (const account of Object.values(this.db.accounts)) {
      account.followingIds ??=
        account.profile.followingCount > 0 ? friends.map((p) => p.id) : [];
      account.closeFriendIds ??= [];
      account.blockedIds ??= [];
      account.removedFollowerIds ??= [];
      account.profile.followingCount = account.followingIds.length;
    }
    this.persist();
  }
  private persist() {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch {
      throw new ApiError(
        "STORAGE_UNAVAILABLE",
        "브라우저 저장 공간을 사용할 수 없어요. 저장 공간 설정을 확인해 주세요.",
        503,
      );
    }
  }
  /**
   * Stand-in for an operator's restriction (admin console, not a member
   * action): restrict or lift the current profile or one of its reviews.
   */
  setRestriction(target: { kind: "profile" } | { kind: "review"; placeId: string }, restricted: boolean) {
    const account = this.account();
    if (target.kind === "profile") account.profile.restricted = restricted;
    else {
      const review = account.records[target.placeId]?.representativeRecord;
      if (!review) throw new DataError("REVIEW_NOT_FOUND", "리뷰를 찾을 수 없어요.", "notFound");
      review.restricted = restricted;
    }
    this.persist();
  }
  private account() {
    this.expireSession();
    if (this.db.session.state !== "authenticated")
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "로그인 후 이용할 수 있어요.",
        401,
      );
    const account = this.db.accounts[this.db.session.accountId];
    if (!account)
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "다시 로그인해 주세요.",
        401,
      );
    return account;
  }
  private expireSession() {
    if (
      this.db.session.state !== "anonymous" &&
      new Date(this.db.session.expiresAt).getTime() <= Date.now()
    ) {
      this.db.session = { state: "anonymous" };
      this.persist();
    }
  }
  private signup() {
    this.expireSession();
    if (this.db.session.state !== "signupRequired")
      throw new ApiError(
        "AUTHENTICATION_REQUIRED",
        "가입을 다시 시작해 주세요.",
        401,
      );
  }
  selectIdentity(kind: "existing" | "new") {
    if (kind === "new") this.db.identity = `surfer-${Date.now()}`;
    this.db.session = { state: "anonymous" };
    this.persist();
  }
  reset() {
    this.db = initial();
    this.persist();
  }
  simulateOAuthRedirect() {
    const account = this.db.accounts[this.db.identity];
    this.db.session = account
      ? memberSession(this.db.identity, account.profile.id)
      : { state: "signupRequired", expiresAt: expires() };
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.persist();
  }
  // ---- accounts (lib/data/accounts.ts) ----

  session(): Session {
    this.expireSession();
    return this.db.session;
  }
  logout() {
    this.db.session = { state: "anonymous" };
    this.db.verifiedEmail = null;
    this.db.challenge = null;
    this.persist();
  }
  /** The provider round trip is simulated: the result page reads the session. */
  startSocialLogin() {
    this.simulateOAuthRedirect();
    return { authorizationUrl: "/auth/result" };
  }
  signupContext(): SignupContext {
    this.signup();
    return {
      expiresAt: this.db.session.state !== "anonymous" ? this.db.session.expiresAt : expires(),
      requiredConsents: consents,
      verifiedEmail: this.db.verifiedEmail,
    };
  }
  private emailTaken(email: string) {
    const key = email.toLowerCase();
    return Object.values(this.db.accounts).some((account) => account.email.toLowerCase() === key);
  }
  sendSignupCode(input: string): SignupCode {
    this.signup();
    const email = input.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new DataError("EMAIL_INVALID", "이메일 주소를 확인해 주세요.", "invalid");
    if (this.emailTaken(email))
      throw new DataError("EMAIL_UNAVAILABLE", "이미 가입된 이메일이에요.", "conflict");
    const now = Date.now();
    const key = email.toLowerCase();
    this.db.signupSends ??= {};
    const recent = (this.db.signupSends[key] ?? []).filter((at) => now - at < SIGNUP_CODE_MINUTES * 60_000);
    if (recent.length >= SIGNUP_SENDS_PER_10_MINUTES)
      throw new DataError("EMAIL_SEND_LIMIT_REACHED", "인증 메일은 10분에 5번까지 보낼 수 있어요. 잠시 후 다시 요청해 주세요.", "invalid");
    this.db.signupSends[key] = [...recent, now];
    // A new code replaces the previous one.
    this.db.challenge = { email, expiresAt: now + SIGNUP_CODE_MINUTES * 60_000, attempts: 0 };
    this.db.verifiedEmail = null;
    this.persist();
    return {
      expiresAt: new Date(this.db.challenge.expiresAt).toISOString(),
      remainingSends: SIGNUP_SENDS_PER_10_MINUTES - recent.length - 1,
    };
  }
  verifySignupCode(input: string, code: string) {
    this.signup();
    const challenge = this.db.challenge;
    if (!challenge || challenge.expiresAt <= Date.now() || challenge.email.toLowerCase() !== input.trim().toLowerCase())
      throw new DataError("CODE_EXPIRED", "인증 코드가 만료되었어요. 코드를 다시 받아 주세요.", "invalid");
    const attempts = challenge.attempts ?? 0;
    if (attempts >= SIGNUP_CODE_ATTEMPTS)
      throw new DataError("CODE_ATTEMPTS_EXCEEDED", "입력 횟수를 모두 사용했어요. 코드를 다시 받아 주세요.", "invalid");
    if (code !== DEMO_CODE) {
      challenge.attempts = attempts + 1;
      this.persist();
      const left = SIGNUP_CODE_ATTEMPTS - challenge.attempts;
      throw left > 0
        ? new DataError("CODE_INVALID", `인증 코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`, "invalid")
        : new DataError("CODE_ATTEMPTS_EXCEEDED", "입력 횟수를 모두 사용했어요. 코드를 다시 받아 주세요.", "invalid");
    }
    // A code works once.
    this.db.challenge = null;
    this.db.verifiedEmail = challenge.email;
    this.persist();
    return { verifiedEmail: challenge.email };
  }
  completeSignup(form: NewAccount): Session {
    this.signup();
    const email = form.email.trim();
    if (!this.db.verifiedEmail || this.db.verifiedEmail.toLowerCase() !== email.toLowerCase())
      throw new DataError("EMAIL_NOT_VERIFIED", "먼저 이메일 인증을 완료해 주세요.", "conflict");
    // Verifying did not hold the address: check again now.
    if (this.emailTaken(email))
      throw new DataError("EMAIL_UNAVAILABLE", "이미 가입된 이메일이에요.", "conflict");
    const username = normalizeUsername(form.username);
    const problem = usernameProblem(username);
    if (problem) throw new DataError("USERNAME_INVALID", problem, "invalid");
    const taken = [...otherProfiles, ...Object.values(this.db.accounts).map(({ profile }) => profile)]
      .some((profile) => profile.username === username);
    if (taken || (this.db.usernameHolds[username] ?? 0) > Date.now())
      throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
    const nickname = normalizeText(form.nickname ?? "");
    if (textLength(nickname) > 20)
      throw new DataError("NICKNAME_TOO_LONG", "닉네임은 20자 이하로 입력해 주세요.", "invalid");
    const accepted = form.acceptedConsents;
    if (!consents.every((c) => accepted.some((a) => a.key === c.key && a.version === c.version)))
      throw new DataError("CONSENTS_CHANGED", "필수 동의 항목을 다시 확인해 주세요.", "conflict");
    const profile: Profile = {
      ...structuredClone(demoProfile),
      id: `profile-${this.db.identity}`,
      username,
      nickname: nickname || null,
      bio: null,
      followerCount: 0,
      followingCount: 0,
    };
    this.db.accounts[this.db.identity] = {
      email: this.db.verifiedEmail,
      profile,
      records: {},
      followingIds: [],
      closeFriendIds: [],
      blockedIds: [],
      removedFollowerIds: [],
    };
    this.db.session = memberSession(this.db.identity, profile.id);
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.persist();
    return this.db.session;
  }
  /** The signed-in account, or undefined for a guest (public places only). */
  private viewer() {
    this.expireSession();
    return this.db.session.state === "authenticated" ? this.db.accounts[this.db.session.accountId] : undefined;
  }
  /** A place as the viewer may see it: guests get no member records. */
  private placeFor(place: Place, viewer: Account | undefined): Place {
    return viewer ? this.summary(place, viewer)
      : { ...place, savedByMe: false, savedByFollowing: false, savedMemberCount: null };
  }

  // ---- Profiles (data client: lib/data/profiles.ts) ----

  myProfile(): MyProfile {
    const account = this.account();
    const counts = this.profileInfo(account.profile.id)!;
    return { ...account.profile, followerCount: counts.followerCount, followingCount: counts.followingCount };
  }

  updateMyProfile(patch: ProfilePatch): MyProfile {
    const account = this.account();
    const next = structuredClone(account.profile);
    let released: string | undefined;
    if (patch.username !== undefined) {
      const name = normalizeUsername(patch.username);
      const problem = usernameProblem(name);
      if (problem) throw new DataError("USERNAME_INVALID", problem, "invalid");
      if (name !== next.username) {
        const taken = [...otherProfiles, ...Object.values(this.db.accounts).map(({ profile }) => profile)]
          .some((profile) => profile.username === name);
        if (taken || (this.db.usernameHolds[name] ?? 0) > Date.now())
          throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
        released = next.username;
        next.username = name;
      }
    }
    if (patch.nickname !== undefined) {
      const nickname = normalizeText(patch.nickname ?? "");
      if (textLength(nickname) > 20)
        throw new DataError("NICKNAME_TOO_LONG", "닉네임은 20자 이하로 입력해 주세요.", "invalid");
      next.nickname = nickname || null;
    }
    if (patch.bio !== undefined) {
      // Trim the ends, keep inner line breaks and spaces.
      const bio = normalizeText(patch.bio ?? "");
      if (textLength(bio) > 200)
        throw new DataError("BIO_TOO_LONG", "소개는 200자 이하로 입력해 주세요.", "invalid");
      next.bio = bio || null;
    }
    if (patch.photoId !== undefined) {
      if (patch.photoId === null) next.photo = null;
      else {
        const media = this.db.media[patch.photoId];
        if (!media || media.profileId !== account.profile.id)
          throw new DataError("MEDIA_NOT_AVAILABLE", "사용할 수 없는 사진이에요. 사진을 다시 선택해 주세요.", "invalid");
        next.photo = { id: patch.photoId, url: media.url };
      }
    }
    if (patch.visibility) next.visibility = patch.visibility;
    const previous = account.profile;
    const previousHolds = { ...this.db.usernameHolds };
    const previousRequests = structuredClone(this.db.followRequests);
    account.profile = next;
    // The released name stays unavailable to others for 30 days.
    if (released) this.db.usernameHolds[released] = Date.now() + USERNAME_HOLD_DAYS * 86_400_000;
    // Turning public approves every waiting request (no new-follower notice).
    if (previous.visibility === "private" && next.visibility === "public")
      for (const request of this.db.followRequests)
        if (request.recipientId === next.id && request.state === "pending") request.state = "approved";
    try {
      this.persist();
    } catch (error) {
      account.profile = previous;
      this.db.usernameHolds = previousHolds;
      this.db.followRequests = previousRequests;
      throw error;
    }
    return this.myProfile();
  }

  /** May the viewer see this profile's follower and following lists? */
  private listsVisible(viewer: Account, id: string) {
    if (id === viewer.profile.id) return true;
    return !this.blocked(viewer, id) && (!this.isPrivate(id) || viewer.followingIds.includes(id));
  }

  /** A profile the viewer may look up: hidden when unknown or restricted. */
  private visibleProfile(viewer: Account, id: string) {
    const info = this.profileInfo(id);
    if (!info || (id !== viewer.profile.id && this.accountForProfile(id)?.profile.restricted))
      throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
    return info;
  }

  private viewOf(viewer: Account, info: Schema["ProfileInfo"]): ProfileView {
    const { id, username, nickname, photo, bio, followerCount, followingCount } = info;
    // Counts follow the lists' visibility (policy: 저장 수와 관계 수).
    const visible = this.listsVisible(viewer, id);
    return { id, username, nickname, photo, bio, followerCount: visible ? followerCount : null, followingCount: visible ? followingCount : null };
  }

  profileView(id: string): { profile: ProfileView } {
    const viewer = this.account();
    return { profile: this.viewOf(viewer, this.visibleProfile(viewer, id)) };
  }

  searchProfiles(query: string, cursor?: string): DataPage<ProfileRef> {
    const viewer = this.account();
    const term = normalizeText(query).toLowerCase();
    if (!term || textLength(term) > 30)
      throw new DataError("SEARCH_QUERY_REQUIRED", "사용자명 검색어를 확인해 주세요.", "invalid");
    const candidates = new Map<string, Schema["ProfileInfo"]>(otherProfiles.map((profile) => [profile.id, profile]));
    for (const { profile } of Object.values(this.db.accounts)) {
      if (profile.restricted && profile.id !== viewer.profile.id) candidates.delete(profile.id);
      else candidates.set(profile.id, profile);
    }
    const matches = [...candidates.values()]
      .filter(({ id, username }) => username.includes(term) && !this.blocked(viewer, id))
      .sort((a, b) => Number(b.username === term) - Number(a.username === term) || a.username.localeCompare(b.username))
      .map(profileSummary);
    return this.page(matches, cursor, 20);
  }

  profileConnections(id: string, direction: "followers" | "following", cursor?: string, limit = 20): DataPage<ProfileView> {
    const viewer = this.account();
    this.visibleProfile(viewer, id);
    if (!this.listsVisible(viewer, id))
      throw new DataError("CONNECTIONS_HIDDEN", "이 목록은 비공개예요.", "forbidden");
    const people = this.connectionIds(id, direction)
      .filter((personId) => !this.blocked(viewer, personId))
      .flatMap((personId) => {
        const info = this.profileInfo(personId);
        return info ? [this.viewOf(viewer, info)] : [];
      });
    return this.page(people, cursor, limit);
  }

  /** Offset pages for the mock; cursors are opaque to screens. */
  private page<T>(items: T[], cursor: string | undefined, limit: number): DataPage<T> {
    const offset = cursor === undefined ? 0 : Number(cursor);
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new DataError("CURSOR_INVALID", "목록을 다시 불러와 주세요.", "invalid");
    return { items: items.slice(offset, offset + limit), nextCursor: offset + limit < items.length ? String(offset + limit) : null };
  }

  /** Access to a profile's records: blocks and private profiles keep them. */
  private recordOwner(viewer: Account, id: string) {
    this.visibleProfile(viewer, id);
    if (this.blocked(viewer, id))
      throw new DataError("PROFILE_BLOCKED", "차단한 프로필의 기록은 볼 수 없어요.", "forbidden");
    const owner = this.accountForProfile(id);
    if (!owner && privateMockProfiles.has(id) && !viewer.followingIds.includes(id))
      throw new DataError("PROFILE_PRIVATE", "비공개 프로필이에요.", "forbidden");
    return owner;
  }

  profileSavedPlaces(id: string): SavedPlace[] {
    const viewer = this.account();
    const owner = this.recordOwner(viewer, id);
    return places
      .filter((place) => {
        if (!owner) return savedByProfile(id, place.id);
        const record = owner.records[place.id];
        return record?.saved && this.canReadPlaceRecord(viewer, owner, record);
      })
      .map(({ id: placeId, name, address, position, primaryType, businessStatus, photo }) => ({
        id: placeId, name, address, position, primaryType, businessStatus, photo,
        effectiveIconCode: owner?.records[placeId]?.savedPlaceIconCode ?? primaryType.iconCode,
      }));
  }

  profileReview(id: string, placeId: string): Review {
    const viewer = this.account();
    this.recordOwner(viewer, id);
    const [entry] = this.profileReviews(viewer, id, placeId);
    if (!entry) throw new DataError("REVIEW_NOT_FOUND", "남긴 기록이 없어요.", "notFound");
    return entry.record;
  }

  // ---- Feed and posts (data clients: lib/data/feed.ts, posts.ts) ----

  feedReviews(): ReviewEntry[] {
    const account = this.account();
    return this.followingReviews(account).map((entry) => ({ ...entry, place: this.summary(entry.place, account) }));
  }

  homeFeed(): FeedItem[] {
    const account = this.account();
    // Posts of profiles I follow (and mine), as in the feed's review rule.
    const following = new Set([account.profile.id, ...account.followingIds]);
    const items: FeedItem[] = [
      ...this.feedReviews().map((entry): FeedItem => ({ kind: "review", entry })),
      ...this.visiblePosts(account).filter((post) => following.has(post.author.id)).map((post): FeedItem => ({ kind: "post", post })),
    ];
    return items.sort(compareFeedItems);
  }

  placePosts(placeId: string): Post[] {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.visiblePosts(account).filter((post) => post.place.id === placeId);
  }

  /**
   * Posts follow the author's profile visibility (policy: 게시글): public
   * profiles' posts for any member, private ones for approved followers.
   */
  private visiblePosts(account: Account): Post[] {
    const authors = new Map<string, Schema["ProfileInfo"]>(otherProfiles.map((profile) => [profile.id, profile]));
    for (const { profile } of Object.values(this.db.accounts)) authors.set(profile.id, profile);
    const canSee = (authorId: string) => {
      if (authorId === account.profile.id) return true;
      if (this.blocked(account, authorId) || this.accountForProfile(authorId)?.profile.restricted) return false;
      return !this.isPrivate(authorId) || account.followingIds.includes(authorId);
    };
    // Newest first; the same time falls back to the higher id, as in the feed.
    return [...this.db.posts, ...samplePosts]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .flatMap((post) => {
        const author = authors.get(post.profileId);
        const place = places.find(({ id }) => id === post.placeId);
        return author && place && canSee(post.profileId) ? [postSummary(post, author, place)] : [];
      });
  }

  createPost({ placeId, text, photoIds }: NewPost): Post {
    const account = this.account();
    const place = places.find(({ id }) => id === placeId);
    if (!place) throw new DataError("NOT_FOUND", "게시글을 남길 장소를 찾을 수 없어요.", "notFound");
    const body = normalizeText(text ?? "");
    if (textLength(body) > 2000)
      throw new DataError("POST_TOO_LONG", "게시글은 2,000자 이하로 입력해 주세요.", "invalid");
    const photos = this.attachedPhotos(account, photoIds ?? []);
    if (!body && !photos.length)
      throw new DataError("POST_EMPTY", "글이나 사진을 추가해 주세요.", "invalid");
    const post: StoredPost = {
      id: `post-${crypto.randomUUID()}`,
      profileId: account.profile.id,
      placeId,
      text: body,
      photos,
      createdAt: new Date().toISOString(),
    };
    const previous = this.db.posts;
    this.db.posts = [post, ...previous];
    try {
      this.persist();
    } catch (error) {
      this.db.posts = previous;
      throw error;
    }
    return postSummary(post, account.profile, place);
  }

  // ---- My place records (data client: lib/data/records.ts) ----

  myPlaceRecords(view: "saved" | "recorded"): DataPage<MyPlaceEntry> {
    const account = this.account();
    const items = Object.values(account.records)
      .filter((record) => view === "saved" ? record.saved
        : record.memo || record.visitStatus || record.representativeRecord)
      .flatMap((record) => {
        const place = places.find(({ id }) => id === record.placeId);
        return place ? [{ place: this.summary(place, account), record }] : [];
      });
    return { items, nextCursor: null };
  }

  updatePlaceRecord(placeId: string, patch: RecordPatch): PlaceRecord {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    const current = account.records[placeId] ?? emptyRecord(placeId);
    const next: PlaceRecord = { ...current };
    if ("saved" in patch) next.saved = !!patch.saved;
    if ("memo" in patch) {
      const memo = normalizeText(patch.memo ?? "");
      if (textLength(memo) > 500)
        throw new DataError("MEMO_TOO_LONG", "메모는 500자 이하로 입력해 주세요.", "invalid");
      next.memo = memo || null;
    }
    if ("visitStatus" in patch) {
      if (![null, "wantToGo", "visited"].includes(patch.visitStatus ?? null))
        throw new DataError("VISIT_STATUS_INVALID", "방문 상태를 다시 골라 주세요.", "invalid");
      next.visitStatus = patch.visitStatus ?? null;
    }
    if (patch.visibility !== undefined) {
      if (!["public", "closeFriends", "private"].includes(patch.visibility))
        throw new DataError("VISIBILITY_INVALID", "공개 범위를 다시 골라 주세요.", "invalid");
      next.visibility = patch.visibility;
    }
    if ("savedPlaceIconCode" in patch) next.savedPlaceIconCode = patch.savedPlaceIconCode ?? null;
    if (patch.savedPlaceIconCode && !next.saved)
      throw new DataError("SAVED_PLACE_REQUIRED", "장소를 저장한 후 아이콘을 선택해 주세요.", "invalid");
    if (patch.representativeRecord === null) next.representativeRecord = null;
    else if (patch.representativeRecord) next.representativeRecord = this.nextReview(account, current.representativeRecord, patch.representativeRecord);
    // An icon belongs to a saved place.
    if (!next.saved) next.savedPlaceIconCode = null;
    // Policy: a record starts PUBLIC when first created (memo-only too) and keeps its value.
    if (next.visibility === null) next.visibility = "public";
    const previous = account.records[placeId];
    account.records[placeId] = next;
    try {
      this.persist();
    } catch (error) {
      if (previous) account.records[placeId] = previous;
      else delete account.records[placeId];
      throw error;
    }
    return next;
  }

  /** The review after a patch (policy: 대표 리뷰), or null when emptied. */
  private nextReview(account: Account, old: OwnReview | null, patch: ReviewPatch): OwnReview | null {
    const rating = patch.rating === undefined ? old?.rating ?? null : patch.rating;
    if (rating !== null && (rating < 1 || rating > 5 || (rating * 2) % 1 !== 0))
      throw new DataError("RATING_INVALID", "별점은 1~5점 사이 0.5점 단위로 입력해 주세요.", "invalid");
    // Whitespace-only text counts as no text.
    const text = patch.review === undefined ? old?.review ?? null : normalizeText(patch.review ?? "") || null;
    if (text && textLength(text) > 2000)
      throw new DataError("REVIEW_TOO_LONG", "리뷰는 2,000자 이하로 입력해 주세요.", "invalid");
    const photos = patch.photoIds === undefined ? old?.photos ?? [] : this.attachedPhotos(account, patch.photoIds);
    if (rating === null && !text && !photos.length) {
      // A new review needs content; emptying an existing one deletes it.
      if (!old) throw new DataError("REVIEW_EMPTY", "별점, 글, 사진 중 하나 이상 남겨 주세요.", "invalid");
      return null;
    }
    const now = new Date().toISOString();
    const changed = !old || old.rating !== rating || old.review !== text ||
      old.photos.map(({ id }) => id).join() !== photos.map(({ id }) => id).join();
    return {
      // Same review across edits; a review written after deletion is new.
      id: old?.id ?? `review-${crypto.randomUUID()}`,
      rating,
      review: text,
      photos,
      updatedAt: changed ? now : old.updatedAt,
      writtenAt: old?.writtenAt ?? old?.updatedAt ?? now,
      // Editing does not lift a restriction.
      restricted: old?.restricted ?? false,
    };
  }

  /** Reviews of the place by profiles I follow that I may see. */
  friendReviews(placeId: string): FeedReview[] {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.followingReviews(account, placeId).map(({ record }) => record);
  }

  // ---- Places (data client: lib/data/places.ts). Guests may call these. ----

  searchPlaces(query: string): Place[] {
    const viewer = this.viewer();
    const term = normalizeText(query);
    if (!term || textLength(term) > 200)
      throw new DataError("SEARCH_QUERY_REQUIRED", "장소 이름을 입력해 주세요.", "invalid");
    return places
      // Closed places leave general search; suspended ones stay with a label.
      .filter((place) => place.businessStatus !== "closed" && place.name.includes(term))
      .sort((a, b) => Number(b.name === term) - Number(a.name === term))
      .map((place) => this.placeFor(place, viewer));
  }

  placesInArea({ bounds, center, limit }: AreaQuery, query: string): AreaPlaces {
    const viewer = this.viewer();
    const term = normalizeText(query);
    const distance = (place: Place) =>
      (place.position.latitude - center.latitude) ** 2 + (place.position.longitude - center.longitude) ** 2;
    const matches = places
      .filter((place) => place.businessStatus !== "closed" && place.name.includes(term) && this.inBounds(place, bounds))
      .sort((a, b) => distance(a) - distance(b));
    return { items: matches.slice(0, limit).map((place) => this.placeFor(place, viewer)), truncated: matches.length > limit };
  }

  /** Places in the area saved by profiles I follow (members only). */
  followingPlacesInArea({ bounds, limit }: AreaQuery): AreaPlaces {
    const viewer = this.viewer();
    if (!viewer) return { items: [], truncated: false };
    const matches = places.filter((place) => this.inBounds(place, bounds) &&
      viewer.followingIds.some((id) => savedByProfile(id, place.id)));
    return { items: matches.slice(0, limit).map((place) => this.summary(place, viewer)), truncated: matches.length > limit };
  }

  private inBounds(place: Place, bounds: AreaQuery["bounds"]) {
    const { latitude, longitude } = place.position;
    return latitude >= bounds.south && latitude <= bounds.north && longitude >= bounds.west && longitude <= bounds.east;
  }

  placeDetail(id: string): PlaceDetail {
    const viewer = this.viewer();
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    const { savedByMe: _saved, savedByFollowing: _following, savedMemberCount: _count, ...info } = place;
    return {
      place: { ...info, locationDetail: null, additionalTypes: [] },
      savedMemberCount: viewer ? this.summary(place, viewer).savedMemberCount : null,
      myRecord: viewer ? viewer.records[place.id] ?? emptyRecord(place.id) : null,
    };
  }

  /** Profiles I follow who saved the place (members only), a page at a time. */
  placeSavers(id: string, cursor?: string): DataPage<ProfileRef> {
    const viewer = this.viewer();
    if (!places.some((place) => place.id === id)) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    if (!viewer) return { items: [], nextCursor: null };
    const all = otherProfiles
      .filter((profile) => viewer.followingIds.includes(profile.id) && savedByProfile(profile.id, id))
      .map(profileSummary);
    const offset = Number(cursor ?? 0);
    const size = 20;
    return { items: all.slice(offset, offset + size), nextCursor: offset + size < all.length ? String(offset + size) : null };
  }

  placeOptions(): PlaceOptions {
    return {
      categories: types,
      savedPlaceIcons: [
        { code: "coffee", label: "커피" },
        { code: "heart", label: "하트" },
        { code: "star", label: "별" },
        { code: "flag", label: "깃발" },
      ],
    };
  }

  placeDescription(id: string) {
    return descriptions[id] ?? "";
  }

  placeHighlights(now = Date.now()): MapHighlight[] {
    const viewer = this.viewer();
    return mapHighlights(now).map((item) => ({ ...item, place: this.placeFor(item.place, viewer) }));
  }

  /** Places to suggest: not closed and not already saved by the viewer. */
  recommendedPlaces(): Place[] {
    const viewer = this.viewer();
    return places
      .filter((place) => place.businessStatus !== "closed")
      .map((place) => this.placeFor(place, viewer));
  }

  /** Profiles to suggest following (members only), excluding blocks and myself. */
  suggestedProfiles(): ProfileSuggestion[] {
    const viewer = this.viewer();
    if (!viewer) return [];
    return suggestedProfiles.filter(({ profile }) => profile.id !== viewer.profile.id && !this.blocked(viewer, profile.id));
  }

  private summary(place: (typeof places)[number], account: Account) {
    const saved = account.records[place.id]?.saved ?? false;
    return {
      ...place,
      savedByMe: saved,
      savedByFollowing: account.followingIds.some((id) =>
        savedByProfile(id, place.id),
      ),
      savedMemberCount: (place.savedMemberCount ?? 0) + (saved ? 1 : 0),
    };
  }
  private connectionIds(profileId: string, direction: "followers" | "following") {
    const accounts = Object.values(this.db.accounts);
    if (direction === "following") {
      const owner = this.accountForProfile(profileId);
      return owner?.followingIds ?? mockFollowingIds(profileId);
    }
    const accountIds = new Set(accounts.map((item) => item.profile.id));
    const removed = new Set(this.accountForProfile(profileId)?.removedFollowerIds ?? []);
    const approved = this.db.followRequests
      .filter((request) => request.recipientId === profileId && request.state === "approved")
      .map((request) => request.senderId);
    return [...new Set([
      ...mockFollowerIds(profileId).filter((id) => !accountIds.has(id)),
      ...approved,
      ...accounts.filter((item) => item.followingIds.includes(profileId)).map((item) => item.profile.id),
    ])].filter((id) => !removed.has(id));
  }
  private accountForProfile(id: string) {
    return Object.values(this.db.accounts).find(({ profile }) => profile.id === id);
  }
  private isPrivate(id: string) {
    const owner = this.accountForProfile(id);
    return owner ? owner.profile.visibility === "private" : privateMockProfiles.has(id);
  }
  /** Either side blocked the other (only the viewer's own blocks exist in the mock). */
  private blocked(viewer: Account, id: string) {
    return viewer.blockedIds.includes(id) || !!this.accountForProfile(id)?.blockedIds.includes(viewer.profile.id);
  }
  // ---- notifications (lib/data/notifications.ts) ----

  private notificationItems(account: Account): Omit<Notification, "read">[] {
    // Received requests: actionable while pending (the profile is private),
    // kept without an action once the recipient decided them.
    const requests = this.db.followRequests
      .filter((request) => request.recipientId === account.profile.id && (
        request.decidedByRecipient ||
        (request.state === "pending" && account.profile.visibility === "private")))
      .flatMap((request): Omit<Notification, "read">[] => {
        const actor = this.summaryOf(request.senderId);
        return actor ? [{
          id: `notification-${request.id}`,
          kind: "followRequestReceived",
          createdAt: request.createdAt,
          actor,
          followRequestId: request.state === "pending" ? request.id : null,
        }] : [];
      });
    const samples: Omit<Notification, "read">[] = account.profile.id !== demoProfile.id ? [] : [
      { id: "n1", kind: "followerAdded", createdAt: "2026-11-30T04:00:00Z", actor: profileSummary(friends[0]), followRequestId: null },
      { id: "n2", kind: "followRequestApproved", createdAt: "2026-11-29T08:00:00Z", actor: profileSummary(friends[1]), followRequestId: null },
    ];
    return [...requests, ...samples]
      .filter((item) => !this.blocked(account, item.actor.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  }
  notifications(): NotificationList {
    const account = this.account();
    const read = new Set(account.readNotificationIds ?? []);
    const items = this.notificationItems(account).map((item) => ({ ...item, read: read.has(item.id) }));
    return { items, unreadCount: items.filter((item) => !item.read).length };
  }
  openNotification(id: string): Notification {
    const account = this.account();
    const item = this.notificationItems(account).find((candidate) => candidate.id === id);
    if (!item) throw new DataError("NOTIFICATION_NOT_FOUND", "알림을 찾을 수 없어요.", "notFound");
    account.readNotificationIds ??= [];
    if (!account.readNotificationIds.includes(id)) {
      account.readNotificationIds.push(id);
      this.persist();
    }
    return { ...item, read: true };
  }
  private summaryOf(id: string): ProfileRef | undefined {
    const info = this.profileInfo(id);
    return info && profileSummary(info);
  }
  private followRequest(request: StoredFollowRequest): FollowRequest {
    const from = this.summaryOf(request.senderId);
    const to = this.summaryOf(request.recipientId);
    if (!from || !to) throw new DataError("NOT_FOUND", "팔로우 요청을 찾을 수 없어요.", "notFound");
    return { id: request.id, from, to, status: request.state, createdAt: request.createdAt };
  }
  private pendingRequest(senderId: string, recipientId: string) {
    return this.db.followRequests.find((request) =>
      request.senderId === senderId && request.recipientId === recipientId && request.state === "pending");
  }
  private otherProfile(account: Account, id: string) {
    if (id === account.profile.id)
      throw new DataError("SELF_RELATIONSHIP", "내 프로필에는 할 수 없는 동작이에요.", "invalid");
    if (!this.profileInfo(id)) throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
  }

  // ---- Relationships (data client: lib/data/relationships.ts) ----

  relationship(id: string): Relationship {
    const account = this.account();
    this.otherProfile(account, id);
    const blocked = this.blocked(account, id);
    const following = !blocked && account.followingIds.includes(id);
    const request = blocked ? undefined : this.pendingRequest(account.profile.id, id);
    return {
      follow: following ? "following" : request ? "requested" : "none",
      requestId: request?.id ?? null,
      closeFriend: following && account.closeFriendIds.includes(id),
      blocked,
    };
  }

  follow(id: string): FollowState {
    const account = this.account();
    this.otherProfile(account, id);
    if (this.blocked(account, id))
      throw new DataError("FOLLOW_UNAVAILABLE", "차단한 프로필은 팔로우할 수 없어요.", "conflict");
    if (account.followingIds.includes(id)) return "following";
    if (this.isPrivate(id)) {
      if (!this.pendingRequest(account.profile.id, id)) {
        this.db.followRequests.push({
          id: `request-${crypto.randomUUID()}`,
          senderId: account.profile.id,
          recipientId: id,
          state: "pending",
          createdAt: new Date().toISOString(),
        });
        this.persist();
      }
      return "requested";
    }
    this.updateFollowing(account, [...account.followingIds, id], account.closeFriendIds);
    return "following";
  }

  unfollow(id: string) {
    const account = this.account();
    this.otherProfile(account, id);
    // Unfollowing also ends the close friend designation (not restored on refollow).
    this.updateFollowing(account, account.followingIds.filter((item) => item !== id),
      account.closeFriendIds.filter((item) => item !== id));
  }

  private updateFollowing(account: Account, following: string[], closeFriends: string[]) {
    const previous = { following: account.followingIds, closeFriends: account.closeFriendIds };
    account.followingIds = [...new Set(following)];
    account.closeFriendIds = closeFriends;
    account.profile.followingCount = account.followingIds.length;
    try {
      this.persist();
    } catch (error) {
      account.followingIds = previous.following;
      account.closeFriendIds = previous.closeFriends;
      account.profile.followingCount = previous.following.length;
      throw error;
    }
  }

  followRequests(direction: "received" | "sent"): FollowRequest[] {
    const account = this.account();
    return this.db.followRequests
      .filter((request) => request.state === "pending" && (direction === "received"
        // Received requests only wait while the profile is private.
        ? request.recipientId === account.profile.id && account.profile.visibility === "private"
        : request.senderId === account.profile.id))
      .filter((request) => !this.blocked(account, direction === "received" ? request.senderId : request.recipientId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((request) => this.followRequest(request));
  }

  decideFollowRequest(id: string, decision: "approve" | "reject" | "cancel"): FollowRequest {
    const account = this.account();
    const request = this.db.followRequests.find((item) => item.id === id);
    const received = request?.recipientId === account.profile.id;
    const sent = request?.senderId === account.profile.id;
    if (!request || (!received && !sent))
      throw new DataError("NOT_FOUND", "팔로우 요청을 찾을 수 없어요.", "notFound");
    if (received ? decision === "cancel" : decision !== "cancel")
      throw new DataError("FOLLOW_REQUEST_NOT_YOURS", "이 요청을 처리할 수 없어요.", "forbidden");
    if (request.state !== "pending")
      throw new DataError("FOLLOW_REQUEST_ALREADY_HANDLED", "이미 처리된 팔로우 요청이에요.", "conflict");
    request.state = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : "cancelled";
    if (received) request.decidedByRecipient = true;
    this.persist();
    return this.followRequest(request);
  }

  closeFriends(): ProfileRef[] {
    const account = this.account();
    return account.closeFriendIds
      .filter((id) => account.followingIds.includes(id))
      .flatMap((id) => this.summaryOf(id) ?? []);
  }

  setCloseFriend(id: string, closeFriend: boolean) {
    const account = this.account();
    this.otherProfile(account, id);
    if (closeFriend && !account.followingIds.includes(id))
      throw new DataError("FOLLOW_REQUIRED", "내가 팔로우한 프로필만 친한 친구로 지정할 수 있어요.", "conflict");
    account.closeFriendIds = closeFriend
      ? [...new Set([...account.closeFriendIds, id])]
      : account.closeFriendIds.filter((item) => item !== id);
    this.persist();
  }

  blockedProfiles(): ProfileRef[] {
    return this.account().blockedIds.flatMap((id) => this.summaryOf(id) ?? []);
  }

  setBlocked(id: string, blocked: boolean) {
    const account = this.account();
    this.otherProfile(account, id);
    if (!blocked) {
      account.blockedIds = account.blockedIds.filter((item) => item !== id);
      this.persist();
      return;
    }
    // Blocking ends follows both ways, close friends and pending requests.
    account.blockedIds = [...new Set([...account.blockedIds, id])];
    account.followingIds = account.followingIds.filter((item) => item !== id);
    account.closeFriendIds = account.closeFriendIds.filter((item) => item !== id);
    account.removedFollowerIds = [...new Set([...account.removedFollowerIds, id])];
    account.profile.followingCount = account.followingIds.length;
    for (const request of this.db.followRequests) {
      if (request.state !== "pending") continue;
      if (request.senderId === account.profile.id && request.recipientId === id) request.state = "cancelled";
      if (request.senderId === id && request.recipientId === account.profile.id) request.state = "rejected";
    }
    this.persist();
  }

  // ---- Safety (data client: lib/data/safety.ts) ----

  reportSnapshot(target: ReportTarget): ReportSnapshot {
    const account = this.account();
    return { version: this.reportable(account, target).version };
  }

  report({ target, version, reason, note }: { target: ReportTarget; version: string; reason: ReportReason; note?: string }): ReportReceipt {
    const account = this.account();
    const text = normalizeText(note ?? "");
    if (!REPORT_REASONS.includes(reason))
      throw new DataError("REPORT_REASON_REQUIRED", "신고 사유를 골라 주세요.", "invalid");
    if (textLength(text) > 1000)
      throw new DataError("REPORT_NOTE_TOO_LONG", "추가 설명은 1,000자 이하로 입력해 주세요.", "invalid");
    const current = this.reportable(account, target);
    if (current.authorId === account.profile.id)
      throw new DataError("REPORT_OWN_CONTENT", "내 프로필이나 내가 쓴 글은 신고할 수 없어요.", "invalid");
    // The reporter must have seen the current content.
    if (current.version !== version)
      throw new DataError("REPORT_CONTENT_CHANGED", "신고 화면을 연 뒤 내용이 바뀌었어요. 최신 내용을 확인하고 다시 신고해 주세요.", "conflict");
    // The same profile reporting the same target and version gets its existing report.
    const key = JSON.stringify(target);
    const existing = this.db.reports.find((item) =>
      item.reporterId === account.profile.id && JSON.stringify(item.target) === key && item.version === version);
    if (existing) return { id: existing.id, createdAt: existing.createdAt, alreadyReported: true };
    const stored: StoredReport = {
      id: `report-${crypto.randomUUID()}`,
      reporterId: account.profile.id,
      target,
      version,
      reason,
      note: text || null,
      createdAt: new Date().toISOString(),
    };
    this.db.reports.push(stored);
    this.persist();
    return { id: stored.id, createdAt: stored.createdAt, alreadyReported: false };
  }

  /** A reportable target the current profile can see: its author and content version. */
  private reportable(account: Account, target: ReportTarget) {
    const missing = () => new DataError("NOT_FOUND", "신고할 대상을 찾을 수 없어요.", "notFound");
    if (target.kind === "profile") {
      const profile = this.profileInfo(target.profileId);
      if (!profile) throw missing();
      const { nickname, bio, photo } = profile;
      return { authorId: target.profileId, version: contentVersion(JSON.stringify([nickname, bio, photo?.id ?? null])) };
    }
    if (target.kind === "post") {
      const post = [...this.db.posts, ...samplePosts].find(({ id }) => id === target.postId);
      if (!post || this.blocked(account, post.profileId)) throw missing();
      // Posts cannot be edited yet: one version.
      return { authorId: post.profileId, version: "1" };
    }
    const review = [...sampleReviews, ...this.followingReviews(account)]
      .find(({ record }) => record.id === target.reviewId);
    if (!review || this.blocked(account, review.record.author.id)) throw missing();
    const { rating, review: text, photos } = review.record;
    return {
      authorId: review.record.author.id,
      version: contentVersion(JSON.stringify([rating, text, photos.map(({ id }) => id)])),
    };
  }

  private profileInfo(id: string): Schema["ProfileInfo"] | undefined {
    const base = this.accountForProfile(id)?.profile ??
      otherProfiles.find((item) => item.id === id);
    if (!base) return undefined;
    const { username, nickname, photo, bio } = base;
    return {
      id, username, nickname, photo, bio,
      followerCount: this.connectionIds(id, "followers").length,
      followingCount: this.connectionIds(id, "following").length,
    };
  }
  private attachedPhotos(account: Account, ids: unknown): Schema["MediaRef"][] {
    if (!Array.isArray(ids) || ids.length > 10 || new Set(ids).size !== ids.length ||
        ids.some((id) => typeof id !== "string")) {
      throw new ApiError("VALIDATION_FAILED", "사진은 중복 없이 최대 10장까지 첨부할 수 있어요.", 422);
    }
    return ids.map((id) => {
      const media = this.db.media[id];
      if (media?.profileId === account.profile.id) return { id, url: media.url };
      const attached = Object.values(account.records)
        .flatMap((record) => record.representativeRecord?.photos ?? [])
        .find((photo) => photo.id === id);
      if (attached) return attached;
      throw new ApiError("MEDIA_NOT_AVAILABLE", "첨부할 수 없는 사진이에요. 사진을 다시 선택해 주세요.", 422);
    });
  }

  private canReadPlaceRecord(viewer: Account, owner: Account, record: PlaceRecord) {
    if (viewer.profile.id === owner.profile.id) return true;
    return !owner.profile.restricted && record.visibility === "public" &&
      (owner.profile.visibility !== "private" || viewer.followingIds.includes(owner.profile.id));
  }

  private profileReviews(viewer: Account, profileId: string, placeId?: string): ReviewFeedEntry[] {
    const owner = this.accountForProfile(profileId);
    if (!owner) {
      return sampleReviews.filter(({ record }) => record.author.id === profileId &&
        (placeId === undefined || record.placeId === placeId));
    }

    const author = profileSummary(owner.profile);
    const isOwner = viewer.profile.id === profileId;
    const records = placeId === undefined ? Object.values(owner.records) : [owner.records[placeId]];
    return records.flatMap((savedRecord) => {
      const review = savedRecord?.representativeRecord;
      if (!review || (!isOwner && review.restricted) || !this.canReadPlaceRecord(viewer, owner, savedRecord)) return [];
      const place = places.find(({ id }) => id === savedRecord.placeId);
      if (!place) return [];
      const { id, rating, review: text, photos, updatedAt } = review;
      return [{
        place,
        record: { id: `${author.id}:${id}`, placeId: place.id, author, rating, review: text, photos, updatedAt, writtenAt: review.writtenAt ?? updatedAt },
      }];
    });
  }

  private followingReviews(viewer: Account, placeId?: string) {
    return [...new Set(viewer.followingIds)]
      .flatMap((profileId) => this.profileReviews(viewer, profileId, placeId))
      .sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
  }
  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const result = await this.dispatch<unknown>(method, path, body);
    if (method === "GET" && result && typeof result === "object" && "items" in result && "nextCursor" in result && !path.includes("/connections?")) {
      const page = result as { items: unknown[]; nextCursor: string | null };
      if (page.nextCursor === null) return paginate(page.items, new URL(path, "http://plasurf.test").searchParams) as T;
    }
    if (method === "POST" && path === "/api/v1/map/places/query" && result && typeof result === "object" && "items" in result) {
      const options = body as { cursor?: string; limit?: number };
      const params = new URLSearchParams();
      if (options.cursor) params.set("cursor", options.cursor);
      if (options.limit) params.set("limit", String(options.limit));
      return paginate((result as { items: unknown[] }).items, params) as T;
    }
    return result as T;
  }
  private async dispatch<T>(
    method: string,
    rawPath: string,
    body?: unknown,
  ): Promise<T> {
    if (method === "POST" && rawPath === "/api/v1/media") {
      const account = this.account();
      const file = body instanceof FormData ? body.get("file") : null;
      if (!(file instanceof Blob) || !file.size)
        throw new ApiError("IMAGE_INVALID", "사진 파일을 확인해 주세요.", 422);
      if (
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
          file.type,
        )
      )
        throw new ApiError(
          "IMAGE_TYPE_UNSUPPORTED",
          "지원하지 않는 사진 형식이에요.",
          415,
        );
      if (file.size > 10 * 1024 * 1024)
        throw new ApiError(
          "IMAGE_TOO_LARGE",
          "사진은 한 장당 10MB 이하로 선택해 주세요.",
          413,
        );
      const bytes = new Uint8Array(await file.arrayBuffer());
      const signature = Array.from(bytes.slice(0, 12));
      const valid =
        file.type === "image/jpeg"
          ? signature[0] === 0xff &&
          signature[1] === 0xd8 &&
          signature[2] === 0xff
          : file.type === "image/png"
            ? signature.slice(0, 8).join() === "137,80,78,71,13,10,26,10"
            : file.type === "image/gif"
              ? String.fromCharCode(...signature.slice(0, 6)).match(
                /^GIF8[79]a$/,
              )
              : String.fromCharCode(...signature.slice(0, 4)) === "RIFF" &&
              String.fromCharCode(...signature.slice(8, 12)) === "WEBP";
      if (!valid)
        throw new ApiError("IMAGE_INVALID", "사진 파일을 읽지 못했어요.", 422);
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const id = `media-${crypto.randomUUID()}`;
      this.db.media[id] = {
        profileId: account.profile.id,
        url: `data:${file.type};base64,${btoa(binary)}`,
      };
      try {
        this.persist();
      } catch (error) {
        delete this.db.media[id];
        throw error;
      }
      return { id } as T;
    }
    throw new ApiError("NOT_FOUND", "요청한 화면을 찾을 수 없어요.", 404);
  }
}
