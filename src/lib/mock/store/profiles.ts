import type { ProfileInfo } from "../data";
import { places, profileSummary } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import type { MyProfile, Page as DataPage, ProfilePatch, ProfileView, SavedPlace, Review, ProfileRef } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { normalizeUsername, USERNAME_HOLD_DAYS, usernameProblem } from "../../data/username";
import { otherProfiles } from "./database";
import { AccountsStore } from "./accounts";
import { tooLong } from "./core";
import { MAX_BIO, MAX_NICKNAME, MAX_USERNAME_QUERY } from "../../data/profiles";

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
        const taken = [...otherProfiles, ...Object.values(this.db.accounts).map(({ profile }) => profile)]
          .some((profile) => profile.username === name);
        if (taken || (this.db.usernameHolds[name] ?? 0) > this.now())
          throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
        released = next.username;
        next.username = name;
      }
    }
    if (patch.nickname !== undefined) {
      const nickname = normalizeText(patch.nickname ?? "");
      if (textLength(nickname) > MAX_NICKNAME) throw tooLong("NICKNAME_TOO_LONG", "닉네임은", MAX_NICKNAME);
      next.nickname = nickname || null;
    }
    if (patch.bio !== undefined) {
      // Trim the ends, keep inner line breaks and spaces.
      const bio = normalizeText(patch.bio ?? "");
      if (textLength(bio) > MAX_BIO) throw tooLong("BIO_TOO_LONG", "소개는", MAX_BIO);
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
    account.profile = next;
    // The released name stays unavailable to others for 30 days.
    if (released) this.db.usernameHolds[released] = this.now() + USERNAME_HOLD_DAYS * 86_400_000;
    // Turning public approves every waiting request (no new-follower notice).
    if (previous.visibility === "private" && next.visibility === "public")
      for (const request of this.db.followRequests)
        if (request.recipientId === next.id && request.state === "pending") request.state = "approved";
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
      throw new DataError("SEARCH_QUERY_REQUIRED", "사용자명 검색어를 확인해 주세요.", "invalid");
    const candidates = new Map<string, ProfileInfo>(otherProfiles.map((profile) => [profile.id, profile]));
    for (const { profile } of Object.values(this.db.accounts)) {
      if ((profile.restricted && profile.id !== viewer.profile.id) || this.withdrawn(profile.id)) candidates.delete(profile.id);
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

}
