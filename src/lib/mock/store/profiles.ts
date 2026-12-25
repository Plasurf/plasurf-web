import type { ProfileInfo } from "../data";
import { places, profileSummary } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import type { MyProfile, Page as DataPage, ProfilePatch, ProfileView, SavedPlace, Review, ProfileRef } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { normalizeUsername, USERNAME_HOLD_DAYS, usernameProblem } from "../../data/username";
import { otherProfiles } from "./database";
import { AccountsStore } from "./accounts";
import { profileUnavailable, tooLong } from "./core";
import { MAX_BIO, MAX_NICKNAME, MAX_PROFILES, MAX_USERNAME_QUERY } from "../../data/profiles";
import { SIGNUP_CODE_MINUTES, SIGNUP_SENDS_PER_10_MINUTES } from "../../data/accounts";

/** Profiles (lib/data/profiles.ts). */
export abstract class ProfilesStore extends AccountsStore {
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
        released = next.username;
        next.username = name;
      }
    }
    if (patch.nickname !== undefined) {
      const nickname = normalizeText(patch.nickname ?? "");
      if (textLength(nickname) > MAX_NICKNAME) throw tooLong("닉네임은", MAX_NICKNAME);
      next.nickname = nickname || null;
    }
    if (patch.bio !== undefined) {
      // Trim the ends, keep inner line breaks and spaces.
      const bio = normalizeText(patch.bio ?? "");
      if (textLength(bio) > MAX_BIO) throw tooLong("소개는", MAX_BIO);
      next.bio = bio || null;
    }
    if (patch.photoId !== undefined)
      next.photo = patch.photoId === null ? null : this.attachable(account, [patch.photoId])[0];
    // Checked last (API: 입력 → 사진 → 사용자명 사용 여부).
    if (released && this.usernameTaken(next.username))
      throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
    if (patch.visibility) next.visibility = patch.visibility;
    const previous = account.profile;
    account.profile = next;
    // The released name stays unavailable to others for 30 days.
    if (released) this.db.usernameHolds[released] = this.now() + USERNAME_HOLD_DAYS * 86_400_000;
    // Turning public approves every waiting request: each sender hears it, no new-follower notice.
    if (previous.visibility === "private" && next.visibility === "public")
      for (const request of this.db.followRequests)
        if (request.recipientId === next.id && request.state === "pending") this.approveFollowRequest(request);
    this.persist();
    return this.myProfile();
  }

  profileView(id: string): { profile: ProfileView } {
    const viewer = this.account();
    return { profile: this.viewOf(viewer, this.visibleProfile(viewer, id)) };
  }

  searchProfiles(query: string, cursor?: string): DataPage<ProfileRef> {
    const viewer = this.account();
    const term = normalizeText(query).toLowerCase();
    if (!term || textLength(term) > MAX_USERNAME_QUERY)
      throw new DataError("VALIDATION_FAILED", "사용자명 검색어를 확인해 주세요.", "invalid");
    const candidates = new Map<string, ProfileInfo>(otherProfiles.map((profile) => [profile.id, profile]));
    for (const { profile } of Object.values(this.db.accounts)) {
      if ((profile.restricted && profile.id !== viewer.profile.id) || this.withdrawn(profile.id)) candidates.delete(profile.id);
      else candidates.set(profile.id, profile);
    }
    const matches = [...candidates.values()]
      // Prefix match, in code point order of the username (API: 프로필 검색).
      .filter(({ id, username }) => username.startsWith(term) && !this.blocked(viewer, id))
      .sort((a, b) => (a.username < b.username ? -1 : a.username > b.username ? 1 : 0))
      .map(profileSummary);
    return this.page(matches, cursor, 20);
  }

  profileConnections(id: string, direction: "followers" | "following", cursor?: string, limit = 20): DataPage<ProfileView> {
    const viewer = this.account();
    this.visibleProfile(viewer, id);
    if (!this.listsVisible(viewer, id))
      throw new DataError("FORBIDDEN", "이 목록은 비공개예요.", "forbidden");
    // Newest follow first (ids are kept in follow order); only profiles I can see.
    const people = [...this.connectionIds(id, direction)].reverse()
      .filter((personId) => !this.blocked(viewer, personId) && !this.hidden(personId))
      .flatMap((personId) => {
        const info = this.profileInfo(personId);
        return info ? [this.viewOf(viewer, info)] : [];
      });
    return this.page(people, cursor, limit);
  }

  /** Offset pages for the mock; cursors are opaque to screens. */
  protected page<T>(items: T[], cursor: string | undefined, limit: number): DataPage<T> {
    const offset = cursor === undefined ? 0 : Number(cursor);
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new DataError("INVALID_CURSOR", "목록을 다시 불러와 주세요.", "invalid");
    return { items: items.slice(offset, offset + limit), nextCursor: offset + limit < items.length ? String(offset + limit) : null };
  }

  /**
   * What the API's ProfileView adds for the viewer: visibility (null while
   * blocked), which lists may be read, and the content version reports use.
   */
  profileAccess(id: string) {
    const viewer = this.account();
    this.visibleProfile(viewer, id);
    const blocked = this.blocked(viewer, id);
    const self = id === viewer.profile.id;
    const following = viewer.followingIds.includes(id);
    return {
      visibility: blocked ? null : this.isPrivate(id) ? "private" as const : "public" as const,
      canViewSavedPlaces: self || (!blocked && (!this.isPrivate(id) || following)),
      canViewConnections: this.listsVisible(viewer, id),
    };
  }

  /**
   * A profile's saved places I can see, newest save first then place ID
   * descending; `q` matches the name like my records list (NFC, any case).
   */
  profileSavedPlaces(id: string, query = ""): SavedPlace[] {
    const viewer = this.account();
    const owner = this.recordOwner(viewer, id);
    const term = normalizeText(query).toLowerCase();
    const savedAt = (placeId: string) => owner?.savedAt?.[placeId] ?? "";
    return places
      .filter((place) => !term || normalizeText(place.name).toLowerCase().includes(term))
      .filter((place) => {
        if (!owner) return savedByProfile(id, place.id);
        const record = owner.records[place.id];
        return record?.saved && this.canReadPlaceRecord(viewer, owner, record);
      })
      .sort((a, b) => savedAt(b.id).localeCompare(savedAt(a.id)) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0))
      .map(({ id: placeId, name, address, position, primaryType, businessStatus, photo }) => ({
        id: placeId, name, address, position, primaryType, businessStatus, photo,
        effectiveIconCode: owner?.records[placeId]?.savedPlaceIconCode ?? primaryType.iconCode,
      }));
  }

  /** The profile's current review of the place, or null when there is none the viewer may read. */
  profileReview(id: string, placeId: string): Review | null {
    const viewer = this.account();
    if (!this.reviewsReadable(viewer, id)) return null;
    return this.profileReviews(viewer, id, placeId)[0]?.record ?? null;
  }


  // ---- My profiles (policy: 여러 프로필 사용, 개별 프로필 삭제) ----

  /** The account's active profiles, its default first marked. */
  myProfiles(): (ProfileRef & { isDefault: boolean })[] {
    this.account();
    const accountId = this.accountId();
    const defaultId = this.defaultProfileId(accountId);
    return this.profileKeys(accountId).map((key) => ({ ...profileSummary(this.db.accounts[key].profile), isDefault: this.db.accounts[key].profile.id === defaultId }));
  }

  /** Another profile on the account (public, empty); the acting profile stays. At most MAX_PROFILES. */
  createProfile(input: { username: string; nickname?: string | null; bio?: string | null }): MyProfile {
    const owner = this.ownerOf(this.account());
    const accountId = this.accountId();
    if (this.profileKeys(accountId).length >= MAX_PROFILES)
      throw new DataError("PROFILE_LIMIT_REACHED", `프로필은 ${MAX_PROFILES}개까지 만들 수 있어요.`, "conflict");
    const username = normalizeUsername(input.username);
    const problem = usernameProblem(username);
    if (problem) throw new DataError("USERNAME_INVALID", problem, "invalid");
    if (this.usernameTaken(username))
      throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
    const nickname = normalizeText(input.nickname ?? "");
    if (textLength(nickname) > MAX_NICKNAME) throw tooLong("닉네임은", MAX_NICKNAME);
    const bio = normalizeText(input.bio ?? "");
    if (textLength(bio) > MAX_BIO) throw tooLong("소개는", MAX_BIO);
    const id = crypto.randomUUID();
    const profile: MyProfile = {
      id: `profile-${id}`, username, nickname: nickname || null, photo: null, bio: bio || null,
      followerCount: 0, followingCount: 0, visibility: "public", restricted: false,
    };
    this.db.accounts[`${accountId}~${id}`] = {
      email: owner.email, ownerId: accountId, profile,
      records: {}, followingIds: [], closeFriendIds: [], blockedIds: [], removedFollowerIds: [],
    };
    this.persist();
    return structuredClone(profile);
  }

  /** The profile the next sign-in starts with. */
  setDefaultProfile(profileId: string) {
    this.account();
    const accountId = this.accountId();
    this.ownedKey(accountId, profileId);
    this.db.accounts[accountId].defaultProfileId = profileId;
    this.persist();
  }

  /** Acts as another profile of the account (the API issues a token for it). */
  switchProfile(profileId: string) {
    this.account();
    const session = this.db.session;
    if (session.state !== "authenticated") throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
    if (this.profileDeleted(session.accountId, profileId)) throw profileUnavailable();
    this.ownedKey(session.accountId, profileId);
    this.db.session = { ...session, profileId };
    this.persist();
  }

  /**
   * Picks the profile a token is renewed for (POST /auth/session/refresh):
   * the asked one while it is the account's, the default without one. A
   * deleted profile of the account is 409; another account's or none, 404.
   */
  selectProfile(profileId?: string) {
    const session = this.db.session;
    if (session.state !== "authenticated") return;
    const chosen = profileId ?? this.defaultProfileId(session.accountId);
    if (!this.profileKeys(session.accountId).some((key) => this.db.accounts[key].profile.id === chosen)) {
      if (this.profileDeleted(session.accountId, chosen)) throw profileUnavailable();
      throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
    }
    this.db.session = { ...session, profileId: chosen };
    this.persist();
  }

  /** Mails a code to delete one of my profiles (to the account's address). */
  sendProfileDeletionCode(profileId: string): { challengeId: string; expiresAt: string } {
    const owner = this.ownerOf(this.account());
    const accountId = this.accountId();
    this.ownedKey(accountId, profileId);
    const now = this.now();
    this.db.withdrawalSends ??= {};
    const sendsKey = `profile:${accountId}`;
    const recent = (this.db.withdrawalSends[sendsKey] ?? []).filter((at) => now - at < SIGNUP_CODE_MINUTES * 60_000);
    if (recent.length >= SIGNUP_SENDS_PER_10_MINUTES) {
      // Retry-After: until the oldest send in the window leaves it.
      const wait = Math.max(1, Math.ceil((Math.min(...recent) + SIGNUP_CODE_MINUTES * 60_000 - now) / 1000));
      throw new DataError("EMAIL_CHALLENGE_RATE_LIMITED", "인증 메일은 10분에 5번까지 보낼 수 있어요. 잠시 후 다시 요청해 주세요.", "invalid", wait);
    }
    this.db.withdrawalSends[sendsKey] = [...recent, now];
    const challenge = { id: `challenge-${crypto.randomUUID()}`, accountId, email: owner.email, expiresAt: now + SIGNUP_CODE_MINUTES * 60_000, attempts: 0, profileId };
    this.db.profileDeletionChallenge = challenge;
    this.mail(owner.email, challenge.expiresAt, "profileDeletion");
    this.persist();
    return { challengeId: challenge.id, expiresAt: new Date(challenge.expiresAt).toISOString() };
  }

  /**
   * Deletes one of my profiles with the mailed code: its content, relations
   * and name go (the name is held for USERNAME_HOLD_DAYS). The last profile
   * can't be deleted; deleting the default one names another as default.
   */
  deleteProfile(profileId: string, input: { challengeId: string; code: string; replacementDefaultProfileId?: string }) {
    this.account();
    const accountId = this.accountId();
    const key = this.ownedKey(accountId, profileId);
    const keys = this.profileKeys(accountId);
    if (keys.length <= 1)
      throw new DataError("LAST_PROFILE", "마지막 프로필은 삭제할 수 없어요. 계정 탈퇴를 이용해 주세요.", "conflict");
    const challenge = this.db.profileDeletionChallenge;
    if (!challenge || challenge.id !== input.challengeId || challenge.accountId !== accountId || challenge.profileId !== profileId)
      throw new DataError("EMAIL_CHALLENGE_UNAVAILABLE", "인증 코드를 더 쓸 수 없어요. 코드를 다시 받아 주세요.", "conflict");
    const isDefault = this.defaultProfileId(accountId) === profileId;
    const replacement = input.replacementDefaultProfileId;
    if (isDefault && (!replacement || replacement === profileId || !keys.some((item) => this.db.accounts[item].profile.id === replacement)))
      throw new DataError("VALIDATION_FAILED", "기본으로 쓸 다른 프로필을 골라 주세요.", "invalid");
    this.checkCode(challenge, input.code);
    const removed = this.db.accounts[key];
    const now = this.now();
    // The owner entry keeps the sign-in methods: another profile moves into it.
    if (key === accountId) {
      // The new default moves in; deleting a non-default profile ignores the value sent.
      const wanted = isDefault ? replacement : undefined;
      const movingKey = keys.find((item) => item !== accountId && (!wanted || this.db.accounts[item].profile.id === wanted))!;
      const moving = this.db.accounts[movingKey];
      const { email, password, providers, withdrawal, defaultProfileId } = removed;
      this.db.accounts[accountId] = { ...moving, ownerId: undefined, email, password, providers, withdrawal, defaultProfileId };
      delete this.db.accounts[movingKey];
    } else {
      delete this.db.accounts[key];
    }
    if (isDefault) this.db.accounts[accountId].defaultProfileId = replacement;
    // Its content, relations and requests go with it.
    this.db.posts = this.db.posts.filter((post) => post.profileId !== profileId);
    this.db.followRequests = this.db.followRequests.filter((request) => request.senderId !== profileId && request.recipientId !== profileId);
    for (const entry of Object.values(this.db.accounts)) {
      entry.followingIds = entry.followingIds.filter((id) => id !== profileId);
      entry.closeFriendIds = entry.closeFriendIds.filter((id) => id !== profileId);
      entry.blockedIds = entry.blockedIds.filter((id) => id !== profileId);
    }
    this.db.usernameHolds[removed.profile.username] = now + USERNAME_HOLD_DAYS * 86_400_000;
    (this.db.deletedProfiles ??= {})[profileId] = accountId;
    this.db.profileDeletionChallenge = null;
    // A session acting as it moves to the default profile.
    const session = this.db.session;
    if (session.state === "authenticated" && session.profileId === profileId)
      this.db.session = { ...session, profileId: this.defaultProfileId(accountId) };
    this.persist();
  }

  /** The entry of one of the account's profiles (NOT_FOUND for anything else). */
  private ownedKey(accountId: string, profileId: string) {
    const key = this.profileKeys(accountId).find((item) => this.db.accounts[item].profile.id === profileId);
    if (!key) throw new DataError("NOT_FOUND", "프로필을 찾을 수 없어요.", "notFound");
    return key;
  }
}
