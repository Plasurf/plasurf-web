import type * as Api from "../../api/contract";
import { friends, places } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import { RECOVERY_SESSION_MINUTES } from "../../data/accounts";
import { normalizeText, tooLongMessage } from "../../data/text";
import { mockFollowerIds, mockFollowingIds } from "../connections";
import { samplePosts } from "../posts";
import { DATABASE_VERSION, STORAGE_KEY, contentVersion, seedMediaUrls, expires, initial, initialDevSettings, memberSession, otherProfiles, privateMockProfiles, sampleReviews, seedFollowRequests, type Account, type Database, type OAuthProvider, type Storage, type StoredFollowRequest } from "./database";
import { accessPaths, mediaRefs, profileRefOf, publicFields, type AreaQuery, type SeedProfile, type ReviewEntry, type SeedReview, type StoredPlace, type StoredPost, type StoredRecord } from "./model";

/** The API's default page size (limit 1–100, default 20). */
export const DEFAULT_PAGE = 20;

/** Social sign-ins of an account; ones saved before this field signed up with Kakao. */
export function providersOf(account: Account): OAuthProvider[] {
  return account.providers ?? ["kakao"];
}

/** Text over its limit: 400 VALIDATION_FAILED (API: 공통 오류), worded by tooLongMessage. */
export function tooLong(subject: string, max: number) {
  return new DataError("VALIDATION_FAILED", tooLongMessage(subject, max), "invalid");
}

/** Code point order (API: 코드 포인트 순서); UTF-16 `<` differs past the BMP. */
export function byCodePoint(a: string, b: string) {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const difference = x[i].codePointAt(0)! - y[i].codePointAt(0)!;
    if (difference) return difference;
  }
  return x.length - y.length;
}

/** IDs in ascending order (they are ASCII). */
export function byId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** A place name as `q` compares it: trimmed, NFC, case ignored (API: 장소 이름 검색). */
export function nameKey(value: string) {
  return normalizeText(value).toLowerCase();
}

/**
 * The version of what a profile shows (API: ProfileView.version): changes
 * only when its username, nickname, bio or photo does. Reports compare it.
 */
export function profileVersion({ username, nickname, bio, photoId }: SeedProfile) {
  return contentVersion(JSON.stringify([username, nickname, bio, photoId]));
}

/** A deleted profile was chosen (a renewal or a switch): 409 PROFILE_UNAVAILABLE. */
export function profileUnavailable() {
  return new DataError("PROFILE_UNAVAILABLE", "삭제된 프로필이라 더 쓸 수 없어요.", "conflict");
}

/** The mock store's state, persistence and helpers shared by every area. */
export abstract class StoreCore {
  protected db: Database;
  /** Uploads issued but not yet checked and converted (the fake API's media status pending). */
  readonly pendingMedia = new Set<string>();

  constructor(private storage: Storage) {
    this.db = StoreCore.open(storage.getItem(STORAGE_KEY));
    // Tidying saved data on load isn't a member's change: the simulated full
    // storage must not stop the store from opening.
    this.write();
  }

  /** Saved data as the store uses it (older saves get the fields added since). */
  private static open(raw: string | null): Database {
    let db: Database;
    try {
      const saved = raw ? JSON.parse(raw) : null;
      db = saved?.version === DATABASE_VERSION && saved.accounts && saved.session ? saved : initial();
    } catch {
      db = initial();
    }
    db.media ??= {};
    db.posts ??= [];
    db.followRequests ??= seedFollowRequests();
    db.reports ??= [];
    db.usernameHolds ??= {};
    db.events ??= [];
    db.dev = { ...initialDevSettings(), ...db.dev };
    for (const account of Object.values(db.accounts)) {
      // Saves before follows were kept had only a count.
      account.followingIds ??=
        ((account.profile as { followingCount?: number }).followingCount ?? 0) > 0 ? friends.map((p) => p.id) : [];
      account.closeFriendIds ??= [];
      account.blockedIds ??= [];
      account.removedFollowerIds ??= [];
    }
    return db;
  }

  /**
   * Picks up what another tab saved (the real API is one server for every
   * tab): the fake server calls this before each request, so a tab never
   * answers from, or writes back, a state another tab has changed since.
   */
  syncFromStorage() {
    let raw: string | null;
    try {
      raw = this.storage.getItem(STORAGE_KEY);
    } catch {
      return;
    }
    if (!raw || raw === this.saved) return;
    this.db = StoreCore.open(raw);
    this.saved = raw;
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private listeners = new Set<() => void>();
  /** Bumps on every saved change, so a view can tell its snapshot is stale. */
  protected version = 0;

  /** Watch saved changes (the Mock panel re-renders on them). */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** The last state that reached storage, to return to when a save fails. */
  private saved?: string;

  /**
   * Save the current state. If it can't be saved, the store goes back to the
   * last saved state, so memory never keeps a change that wasn't stored and
   * a method doesn't need to undo its own changes.
   */
  protected persist() {
    // The Mock panel can make the browser storage look full.
    if (this.db.dev?.storageFull) {
      this.revert();
      throw this.storageError();
    }
    this.write();
  }

  /** Save without the simulated full storage (development settings). */
  protected write() {
    const json = JSON.stringify(this.db);
    try {
      this.storage.setItem(STORAGE_KEY, json);
    } catch {
      this.revert();
      throw this.storageError();
    }
    this.saved = json;
    this.version++;
    for (const listener of this.listeners) listener();
  }

  private revert() {
    if (this.saved) this.db = JSON.parse(this.saved);
  }

  private storageError() {
    return new DataError("STORAGE_UNAVAILABLE", "브라우저 저장 공간을 사용할 수 없어요. 저장 공간 설정을 확인해 주세요.", "unavailable");
  }

  /** The store's clock: real time, moved forward by the Mock panel. */
  protected now() {
    return Date.now() + (this.db.dev?.clockOffset ?? 0);
  }

  /** The store's clock (the Mock panel can move it), for the fake API's tokens. */
  currentTime() {
    return this.now();
  }

  /**
   * Runs a request without the signed-in session, as the API treats a
   * request that carries no access token. Nothing is saved meanwhile.
   */
  asGuest<T>(run: () => T): T {
    const session = this.db.session;
    this.db.session = { state: "anonymous" };
    try {
      return run();
    } finally {
      this.db.session = session;
    }
  }

  /**
   * Runs a request as one profile of the signed-in account (the profile in
   * its access token). A request that changes the session keeps the change.
   */
  asProfile<T>(profileId: string, run: () => T): T {
    const session = this.db.session;
    if (session.state !== "authenticated" || session.profileId === profileId) return run();
    const acting = { ...session, profileId };
    this.db.session = acting;
    try {
      return run();
    } finally {
      // The cookie's profile may have been deleted by this request (another tab's).
      if (this.db.session === acting)
        this.db.session = this.ownsProfile(session.accountId, session.profileId) ? session
          : { ...session, profileId: this.defaultProfileId(session.accountId) };
    }
  }

  /**
   * The recovery cookie a pending withdrawal gets on signing in: at most
   * RECOVERY_SESSION_MINUTES, never past the withdrawal's recovery deadline.
   */
  protected recoveryCookie(accountId: string) {
    const deadline = Date.parse(this.db.accounts[accountId]!.withdrawal!.recoveryDeadline);
    return { accountId, expiresAt: Math.min(this.now() + RECOVERY_SESSION_MINUTES * 60_000, deadline) };
  }

  /** Whether a profile of the account was deleted (its tokens can't be used any more). */
  profileDeleted(accountId: string, profileId: string) {
    return this.db.deletedProfiles?.[profileId] === accountId;
  }

  /** Whether a profile is an active profile of the account (an access token's claim). */
  ownsProfile(accountId: string, profileId: string) {
    return this.profileKeys(accountId).some((key) => this.db.accounts[key].profile.id === profileId);
  }

  /** The acting profile's entry: its records, follows and blocks. */
  protected account() {
    this.expireSession();
    if (this.db.session.state !== "authenticated")
      throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
    const key = this.actingKey();
    if (!key)
      throw new DataError("AUTHENTICATION_REQUIRED", "다시 로그인해 주세요.", "unauthenticated");
    return this.db.accounts[key];
  }

  /** The key of the session's acting profile entry, if it still exists. */
  protected actingKey(): string | undefined {
    const session = this.db.session;
    if (session.state !== "authenticated") return undefined;
    return this.profileKeys(session.accountId).find((key) => this.db.accounts[key].profile.id === session.profileId);
  }

  /** Every profile entry of an account, its own first (policy: 여러 프로필 사용). */
  protected profileKeys(accountId: string): string[] {
    if (!this.db.accounts[accountId]) return [];
    return [accountId, ...Object.keys(this.db.accounts).filter((key) => this.db.accounts[key].ownerId === accountId)];
  }

  /** The entry holding an entry's sign-in methods and withdrawal. */
  protected ownerOf(entry: Account): Account {
    return entry.ownerId ? this.db.accounts[entry.ownerId] ?? entry : entry;
  }

  /** The profile a new sign-in of the account starts with. */
  protected defaultProfileId(accountId: string): string {
    const owner = this.db.accounts[accountId];
    const ids = this.profileKeys(accountId).map((key) => this.db.accounts[key].profile.id);
    return owner.defaultProfileId && ids.includes(owner.defaultProfileId) ? owner.defaultProfileId : owner.profile.id;
  }

  protected expireSession() {
    if (
      this.db.session.state !== "anonymous" &&
      new Date(this.db.session.expiresAt).getTime() <= this.now()
    ) {
      this.db.session = { state: "anonymous" };
      this.persist();
    }
  }

  protected signup() {
    this.expireSession();
    if (this.db.session.state !== "signupRequired")
      throw new DataError("AUTHENTICATION_REQUIRED", "가입을 다시 시작해 주세요.", "unauthenticated");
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

  /**
   * The provider answered for the person at this browser (`db.identity`).
   * - an account with this provider linked signs in (a pending withdrawal
   *   gets the recovery cookie instead: withdrawalPending; past its deadline
   *   accountUnavailable)
   * - otherwise signupRequired: a social account linked to no account is
   *   nobody yet, whatever its email. The sign-up starts with no email
   *   (the person types the one to register); a new account gets its own key.
   */
  simulateOAuthRedirect(provider: OAuthProvider = "kakao"): "signedIn" | "signupRequired" | "withdrawalPending" | "accountUnavailable" {
    const own = this.db.accounts[this.db.identity];
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.db.withdrawalRecovery = null;
    this.db.signupMethod = null;
    const account = own && providersOf(own).includes(provider) ? own : undefined;
    if (!account) {
      if (own) this.db.identity = `surfer-${this.now()}`;
      this.db.session = { state: "signupRequired", expiresAt: expires(this.now()) };
      this.db.signupMethod = { kind: "social", provider };
      this.persist();
      return "signupRequired";
    }
    if (account.withdrawal) {
      this.db.session = { state: "anonymous" };
      const pending = Date.parse(account.withdrawal.recoveryDeadline) > this.now();
      if (pending) this.db.withdrawalRecovery = this.recoveryCookie(this.db.identity);
      this.persist();
      return pending ? "withdrawalPending" : "accountUnavailable";
    }
    this.db.session = memberSession(this.db.identity, this.defaultProfileId(this.db.identity), this.now());
    this.persist();
    return "signedIn";
  }

  /** The signed-in account, or undefined for a guest (public places only). */
  protected viewer() {
    this.expireSession();
    const key = this.actingKey();
    return key ? this.db.accounts[key] : undefined;
  }

  /** A place as the viewer may see it: guests get no member records (viewer null). */
  protected placeFor(place: StoredPlace, viewer: Account | undefined): Api.PlaceSummary {
    return viewer ? this.summary(place, viewer) : { ...publicFields(place), viewer: null };
  }


  /** May the viewer see this profile's follower and following lists? */
  protected listsVisible(viewer: Account, id: string) {
    if (id === viewer.profile.id) return true;
    return !this.blocked(viewer, id) && (!this.isPrivate(id) || viewer.followingIds.includes(id));
  }

  /** A profile the viewer may look up: hidden when unknown or restricted. */
  protected visibleProfile(viewer: Account, id: string) {
    const info = this.profileInfo(id);
    if (!info || this.withdrawn(id) || (id !== viewer.profile.id && this.accountForProfile(id)?.profile.restricted))
      throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
    return info;
  }

  /**
   * Another profile as the viewer may see it (API: ProfileView): its
   * visibility (null while blocked), which lists may be read, and the
   * content version reports use.
   */
  protected viewOf(viewer: Account, info: SeedProfile): Api.ProfileView {
    const { id, bio, followerCount, followingCount } = info;
    // Counts follow the lists' visibility (policy: 저장 수와 관계 수).
    const visible = this.listsVisible(viewer, id);
    const blocked = this.blocked(viewer, id);
    const self = id === viewer.profile.id;
    return {
      ...profileRefOf(info),
      // A block either way shows only the ProfileRef part: no bio.
      bio: self || !blocked ? bio : null,
      visibility: blocked ? null : this.isPrivate(id) ? "private" : "public",
      canViewSavedPlaces: self || (!blocked && (!this.isPrivate(id) || viewer.followingIds.includes(id))),
      canViewConnections: visible,
      followerCount: visible ? followerCount : null,
      followingCount: visible ? followingCount : null,
      version: profileVersion(info),
    };
  }

  /** Access to a profile's records: blocks and private profiles keep them. */
  protected recordOwner(viewer: Account, id: string) {
    this.visibleProfile(viewer, id);
    if (this.blocked(viewer, id))
      throw new DataError("FORBIDDEN", "차단한 프로필의 기록은 볼 수 없어요.", "forbidden");
    const owner = this.accountForProfile(id);
    if (!owner && privateMockProfiles.has(id) && !viewer.followingIds.includes(id))
      throw new DataError("FORBIDDEN", "비공개 프로필이에요.", "forbidden");
    return owner;
  }

  /**
   * Posts follow the author's profile visibility (policy: 게시글): public
   * profiles' posts for any member, private ones for approved followers.
   */
  protected visiblePosts(account: Account): Api.Post[] {
    const canSee = (authorId: string) => {
      if (authorId === account.profile.id) return true;
      if (this.blocked(account, authorId) || this.withdrawn(authorId) || this.accountForProfile(authorId)?.profile.restricted) return false;
      return !this.isPrivate(authorId) || account.followingIds.includes(authorId);
    };
    // Newest first; the same time falls back to the higher id, as in the feed.
    return [...this.db.posts, ...samplePosts]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
      .flatMap((post) => canSee(post.profileId) ? this.postFor(post, account) : []);
  }

  /** A post as the viewer reads it (API: Post); none when its author or place is unknown. */
  protected postFor(post: StoredPost, viewer: Account): Api.Post[] {
    const author = this.profileRef(post.profileId);
    const place = places.find(({ id }) => id === post.placeId);
    if (!author || !place) return [];
    const { id, text, photoIds, createdAt, updatedAt, version } = post;
    return [{
      id, place: this.summary(place, viewer), author, text: text || null,
      photos: mediaRefs(photoIds, (mediaId) => accessPaths.postPhoto(id, mediaId)),
      createdAt, updatedAt, version: String(version),
      // Only the author learns whether the post itself is restricted (API: 게시글 응답 형식).
      ...(post.profileId === viewer.profile.id ? { restricted: post.restricted ?? false } : {}),
    }];
  }

  protected inBounds(place: StoredPlace, bounds: AreaQuery["bounds"]) {
    const { latitude, longitude } = place.position;
    return latitude >= bounds.south && latitude <= bounds.north && longitude >= bounds.west && longitude <= bounds.east;
  }

  /** A place with what the member's records say about it (API: PlaceSummary viewer). */
  protected summary(place: StoredPlace, account: Account): Api.PlaceSummary {
    const saved = account.records[place.id]?.saved ?? false;
    return {
      ...publicFields(place),
      viewer: {
        savedByMe: saved,
        savedByFollowing: account.followingIds.some((id) => savedByProfile(id, place.id)),
        savedProfileCount: place.savedProfileCount + (saved ? 1 : 0),
        visitStatus: account.records[place.id]?.visitStatus ?? null,
      },
    };
  }

  /** A place of the catalog, or 404. */
  protected place(id: string, message = "장소를 찾을 수 없어요."): StoredPlace {
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", message, "notFound");
    return place;
  }

  protected connectionIds(profileId: string, direction: "followers" | "following") {
    const accounts = Object.values(this.db.accounts);
    if (direction === "following") {
      const owner = this.accountForProfile(profileId);
      return owner?.followingIds ?? mockFollowingIds(profileId);
    }
    const accountIds = new Set(accounts.map((item) => item.profile.id));
    const removed = new Set(this.accountForProfile(profileId)?.removedFollowerIds ?? []);
    const approved = this.db.followRequests
      .filter((request) => request.recipientId === profileId && request.status === "approved")
      .map((request) => request.senderId);
    return [...new Set([
      ...mockFollowerIds(profileId).filter((id) => !accountIds.has(id)),
      ...approved,
      ...accounts.filter((item) => item.followingIds.includes(profileId)).map((item) => item.profile.id),
    ])].filter((id) => !removed.has(id));
  }

  /** A profile whose account scheduled its withdrawal: hidden from everyone. */
  protected withdrawn(profileId: string) {
    const entry = this.accountForProfile(profileId);
    return !!entry && !!this.ownerOf(entry).withdrawal;
  }

  protected accountForProfile(id: string) {
    return Object.values(this.db.accounts).find(({ profile }) => profile.id === id);
  }

  protected isPrivate(id: string) {
    const owner = this.accountForProfile(id);
    return owner ? owner.profile.visibility === "private" : privateMockProfiles.has(id);
  }

  /** Either side blocked the other (only the viewer's own blocks exist in the mock). */
  protected blocked(viewer: Account, id: string) {
    return viewer.blockedIds.includes(id) || !!this.accountForProfile(id)?.blockedIds.includes(viewer.profile.id);
  }

  /** A profile as the API references it (ProfileRef), or undefined when unknown. */
  protected profileRef(id: string): Api.ProfileRef | undefined {
    const base = this.profileBase(id);
    return base && profileRefOf(base);
  }

  /** A store account's or sample member's profile, without counts. */
  protected profileBase(id: string) {
    return this.accountForProfile(id)?.profile ?? otherProfiles.find((item) => item.id === id);
  }

  /** The display URL of a member image: uploaded ones and the seed's. */
  mediaUrl(id: string): string | undefined {
    return this.db.media[id]?.url ?? seedMediaUrls[id];
  }

  /**
   * A profile's current photo, if the viewer may see it (API: 프로필 사진
   * 열람): the same rule as opening the profile, so private and blocked
   * profiles' photos show and hidden ones' don't. The viewer's own account's
   * active profiles show even while restricted. Anything else is 404.
   */
  profilePhotoUrl(profileId: string, mediaId: string): string {
    const viewer = this.account();
    const gone = () => new DataError("NOT_FOUND", "사진을 찾을 수 없어요.", "notFound");
    const owner = this.accountForProfile(profileId);
    const sameAccount = !!owner && this.ownerOf(owner) === this.ownerOf(viewer);
    if (!sameAccount) {
      try {
        this.visibleProfile(viewer, profileId);
      } catch {
        throw gone();
      }
    } else if (this.withdrawn(profileId)) throw gone();
    const url = this.profileBase(profileId)?.photoId === mediaId ? this.mediaUrl(mediaId) : undefined;
    if (!url) throw gone();
    return url;
  }

  protected followRequest(request: StoredFollowRequest): Api.FollowRequest {
    const from = this.profileRef(request.senderId);
    const to = this.profileRef(request.recipientId);
    if (!from || !to) throw new DataError("NOT_FOUND", "팔로우 요청을 찾을 수 없어요.", "notFound");
    return { id: request.id, from, to, status: request.status, createdAt: request.createdAt };
  }

  protected pendingRequest(senderId: string, recipientId: string) {
    return this.db.followRequests.find((request) =>
      request.senderId === senderId && request.recipientId === recipientId && request.status === "pending");
  }

  /**
   * The target of a relationship request: hidden ones (withdrawing account,
   * restricted profile) are 404 like missing ones; unblocking takes any that exists.
   */
  protected otherProfile(account: Account, id: string, { hiddenToo = false } = {}) {
    if (id === account.profile.id)
      throw new DataError("FORBIDDEN", "내 프로필에는 할 수 없는 동작이에요.", "forbidden");
    if (!this.profileInfo(id) || (!hiddenToo && this.hidden(id)))
      throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
  }

  /**
   * Whether the viewer may read this profile's reviews at all (API: 리뷰 ID로
   * 대표 리뷰 조회): not hidden, no block either way, a private sample
   * profile only for its followers. profileReviews checks each record.
   */
  protected reviewsReadable(viewer: Account, id: string) {
    if (id === viewer.profile.id) return true;
    if (!this.profileInfo(id) || this.hidden(id) || this.blocked(viewer, id)) return false;
    return !!this.accountForProfile(id) || !privateMockProfiles.has(id) || viewer.followingIds.includes(id);
  }

  /** Not shown to others: the account is withdrawing or the profile is restricted. */
  protected hidden(id: string) {
    return this.withdrawn(id) || !!this.accountForProfile(id)?.profile.restricted;
  }

  /**
   * Approves a waiting request (by the recipient or by turning public): the
   * sender follows the recipient and hears about it (FOLLOW_REQUEST_APPROVED).
   */
  protected approveFollowRequest(request: StoredFollowRequest) {
    request.status = "approved";
    const sender = this.accountForProfile(request.senderId);
    if (sender && !sender.followingIds.includes(request.recipientId)) {
      sender.followingIds = [...sender.followingIds, request.recipientId];
    }
    (this.db.events ??= []).push({
      id: `event-${crypto.randomUUID()}`, kind: "followRequestApproved", actorId: request.recipientId,
      recipientId: request.senderId, createdAt: new Date(this.now()).toISOString(),
    });
  }


  /** A profile with its follower and following counts (the lists' lengths). */
  protected profileInfo(id: string): SeedProfile | undefined {
    const base = this.profileBase(id);
    if (!base) return undefined;
    const { username, nickname, photoId, bio } = base;
    return {
      id, username, nickname, photoId, bio,
      followerCount: this.connectionIds(id, "followers").length,
      followingCount: this.connectionIds(id, "following").length,
    };
  }

  /** Images to attach to a review or post: media ids, checked (see attachable). */
  protected attachedPhotos(account: Account, ids: unknown, limit: number): string[] {
    if (!Array.isArray(ids) || ids.length > limit || new Set(ids).size !== ids.length ||
        ids.some((id) => typeof id !== "string")) {
      throw new DataError("VALIDATION_FAILED", `사진은 중복 없이 최대 ${limit}장까지 첨부할 수 있어요.`, "invalid");
    }
    return this.attachable(account, ids, (id) => Object.values(account.records)
      .some((record) => record.representativeReview?.photoIds.includes(id)));
  }

  /**
   * Images to attach (API: 첨부 사진). Missing, someone else's or failed images
   * are 400 VALIDATION_FAILED; then any still being prepared is 409
   * MEDIA_NOT_READY. `kept` finds images already attached elsewhere.
   */
  protected attachable(account: Account, ids: string[], kept: (id: string) => boolean = () => false): string[] {
    const refs = ids.map((id) => {
      if (this.pendingMedia.has(id)) return "pending" as const;
      return this.db.media[id]?.profileId === account.profile.id || kept(id) ? id : undefined;
    });
    if (refs.some((ref) => ref === undefined))
      throw new DataError("VALIDATION_FAILED", "첨부할 수 없는 사진이에요. 사진을 다시 선택해 주세요.", "invalid");
    // The Mock panel can make the next attachment find its image still being prepared.
    const forced = ids.length > 0 && !!this.db.dev?.mediaNotReady;
    if (forced) {
      this.db.dev!.mediaNotReady = false;
      this.persist();
    }
    if (forced || refs.includes("pending"))
      throw new DataError("MEDIA_NOT_READY", "사진을 아직 처리하고 있어요. 잠시 후 다시 시도해 주세요.", "conflict");
    return refs as string[];
  }

  /**
   * Policy: 장소 저장 사실과 대표 리뷰. Public records for any member (approved
   * followers of a private profile), close-friend records only for profiles
   * the author named a close friend, private records for nobody else.
   */
  protected canReadPlaceRecord(viewer: Account, owner: Account, record: StoredRecord) {
    if (viewer.profile.id === owner.profile.id) return true;
    if (owner.profile.restricted || this.blocked(viewer, owner.profile.id)) return false;
    if (owner.profile.visibility === "private" && !viewer.followingIds.includes(owner.profile.id)) return false;
    if (record.visibility === "public") return true;
    return record.visibility === "closeFriends" && owner.closeFriendIds.includes(viewer.profile.id);
  }

  protected profileReviews(viewer: Account, profileId: string, placeId?: string): ReviewEntry[] {
    const owner = this.accountForProfile(profileId);
    if (owner?.withdrawal) return [];
    if (!owner) {
      return sampleReviews.filter((review) => review.authorId === profileId &&
        (placeId === undefined || review.placeId === placeId)).flatMap((review) => this.seedEntry(review));
    }

    const author = this.profileRef(profileId)!;
    const isOwner = viewer.profile.id === profileId;
    const records = placeId === undefined ? Object.values(owner.records) : [owner.records[placeId]];
    return records.flatMap((savedRecord) => {
      const review = savedRecord?.representativeReview;
      if (!review || (!isOwner && review.restricted) || !this.canReadPlaceRecord(viewer, owner, savedRecord)) return [];
      const place = places.find(({ id }) => id === savedRecord.placeId);
      if (!place) return [];
      // Others read it under the author's id: one id across profiles.
      const id = `${author.id}:${review.id}`;
      const { rating, text, photoIds, createdAt, updatedAt, version } = review;
      return [{
        place,
        review: {
          id, rating, text, photos: mediaRefs(photoIds, (mediaId) => accessPaths.reviewPhoto(id, mediaId)),
          createdAt, updatedAt, version, author, placeId: place.id,
        },
      }];
    });
  }

  /** A seeded review as edited since (its author edited it in another tab), as others read it. */
  protected seedEntry(seed: SeedReview): ReviewEntry[] {
    const place = places.find(({ id }) => id === seed.placeId);
    const author = this.profileRef(seed.authorId);
    if (!place || !author) return [];
    const { id, rating, text, photoIds, createdAt, updatedAt, version } = { ...seed, ...this.db.reviewEdits?.[seed.id] };
    return [{
      place,
      review: {
        id, rating, text, photos: mediaRefs(photoIds, (mediaId) => accessPaths.reviewPhoto(id, mediaId)),
        createdAt, updatedAt, version, author, placeId: place.id,
      },
    }];
  }

  protected followingReviews(viewer: Account, placeId?: string) {
    return [...new Set(viewer.followingIds)]
      .flatMap((profileId) => this.profileReviews(viewer, profileId, placeId))
      .sort((a, b) => b.review.updatedAt.localeCompare(a.review.updatedAt));
  }
}
