import { emptyRecord, places, profileSummary, types } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import type { AreaPlaces, AreaQuery, MapBounds, MapHighlights, Page as DataPage, Place, PlaceDetail, PlaceOptions, ProfileRef, ProfileSuggestion } from "../../data/types";
import { mapHighlights } from "../highlights";
import { placeInfo } from "../catalog";
import { textLength } from "../../data/text";
import { otherProfiles, type Account } from "./database";
import { RecordsStore, SAVED_PLACE_ICONS } from "./records";
import { DEFAULT_PAGE, byCodePoint, byId, nameKey } from "./core";
import { HIGHLIGHTS_PER_KIND, MAX_PLACE_QUERY } from "../../data/places";

/** Public profiles a place needs to be recommended (API: 추천 장소). */
const RECOMMEND_MIN_SAVES = 5;

/** Places (lib/data/places.ts). Guests may call these. */
export abstract class PlacesStore extends RecordsStore {
  /**
   * Name and/or category search; at least one is needed (API: GET /places).
   * Names equal to `q`, then starting with it, then containing it — case
   * ignored — each in code point order of the name, then place ID.
   */
  searchPlaces({ q = "", categoryCode }: PlaceFilter, cursor?: string, limit = DEFAULT_PAGE): DataPage<Place> {
    const viewer = this.viewer();
    const term = nameKey(q);
    // An empty categoryCode is a code no place has, not an omitted one.
    if ((!term && categoryCode === undefined) || textLength(term) > MAX_PLACE_QUERY)
      throw new DataError("VALIDATION_FAILED", "장소 이름을 입력해 주세요.", "invalid");
    const rank = (place: Place) => {
      const name = nameKey(place.name);
      return name === term ? 0 : name.startsWith(term) ? 1 : 2;
    };
    const matches = places
      // Closed places leave general search; suspended ones stay with a label.
      .filter((place) => place.businessStatus !== "closed" && matchesFilter(place, term, categoryCode))
      .sort((a, b) => rank(a) - rank(b) || byCodePoint(a.name, b.name) || byId(a.id, b.id))
      .map((place) => this.placeFor(place, viewer));
    return this.page(matches, cursor, limit);
  }

  /** Open places in the area matching the filter, nearest the centre first (API: GET /places/map). */
  placesInArea(area: AreaQuery, { q = "", categoryCode }: PlaceFilter = {}): AreaPlaces {
    const viewer = this.viewer();
    const term = nameKey(q);
    const matches = places.filter((place) => place.businessStatus !== "closed" &&
      this.inBounds(place, area.bounds) && matchesFilter(place, term, categoryCode));
    const { items, truncated } = nearest(matches, area);
    return { items: items.map((place) => this.placeFor(place, viewer)), truncated };
  }

  /**
   * Places in the area saved by profiles I follow (members only), closed ones
   * included with their status, in the same order and filter as the map.
   */
  followingPlacesInArea(area: AreaQuery, { q = "", categoryCode }: PlaceFilter = {}): AreaPlaces {
    const viewer = this.viewer();
    if (!viewer) return { items: [], truncated: false };
    const term = nameKey(q);
    const matches = places.filter((place) => this.inBounds(place, area.bounds) && matchesFilter(place, term, categoryCode) &&
      viewer.followingIds.some((id) => savedByProfile(id, place.id)));
    const { items, truncated } = nearest(matches, area);
    return { items: items.map((place) => this.summary(place, viewer)), truncated };
  }

  placeDetail(id: string): PlaceDetail {
    const viewer = this.viewer();
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return {
      place: { ...placeInfo(place), additionalTypes: [] },
      savedMemberCount: viewer ? this.summary(place, viewer).savedMemberCount : null,
      following: null, // the fake server answers these from placeViewer()
      myRecord: viewer ? viewer.records[place.id] ?? emptyRecord(place.id) : null,
    };
  }

  /** Profiles I follow who saved the place (members only), a page at a time. */
  placeSavers(id: string, cursor?: string, limit = DEFAULT_PAGE): DataPage<ProfileRef> {
    const viewer = this.viewer();
    if (!places.some((place) => place.id === id)) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    if (!viewer) return { items: [], nextCursor: null };
    const all = otherProfiles
      .filter((profile) => viewer.followingIds.includes(profile.id) && savedByProfile(profile.id, id))
      .map(profileSummary);
    return this.page(all, cursor, limit);
  }

  placeOptions(): PlaceOptions {
    return {
      categories: types,
      savedPlaceIcons: SAVED_PLACE_ICONS,
    };
  }

  /** A place as the viewer may see it in lists (a post's place, for example). */
  placeCard(id: string): Place {
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.placeFor(place, this.viewer());
  }

  /**
   * What the viewer's member records say about a place (API: PlaceDetail
   * viewer). Null for guests.
   */
  placeViewer(id: string) {
    const viewer = this.viewer();
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    if (!viewer) return null;
    const summary = this.summary(place, viewer);
    const following = otherProfiles.filter((profile) => viewer.followingIds.includes(profile.id) && savedByProfile(profile.id, id));
    return {
      savedByMe: summary.savedByMe,
      savedByFollowing: summary.savedByFollowing,
      savedProfileCount: summary.savedMemberCount ?? 0,
      visitStatus: summary.visitStatus,
      followingSavedProfileCount: following.length,
      followingReviewCount: this.followingReviews(viewer, id).length,
    };
  }

  /**
   * NEW·OPEN·HOT inside the bounds (all of them without bounds), closed
   * places left out, at most HIGHLIGHTS_PER_KIND of each kind.
   */
  placeHighlights(now = this.now(), bounds?: MapBounds): MapHighlights {
    const viewer = this.viewer();
    // NEW is about people I follow: members only.
    const following = viewer
      ? this.followingReviews(viewer).map((entry) => ({ ...entry, place: this.summary(entry.place, viewer) }))
      : [];
    // Guests get OPEN only (scenario: 지도 하이라이트); NEW and HOT are member views.
    const all = mapHighlights(now, following)
      .filter((item) => item.place.businessStatus !== "closed")
      .filter((item) => viewer || item.kind === "opened")
      .filter((item) => !bounds || this.inBounds(item.place, bounds))
      .map((item) => item.kind === "new" ? item : { ...item, place: this.placeFor(item.place, viewer) });
    const kept = new Map<string, number>();
    const items = all.filter(({ kind }) => {
      const count = (kept.get(kind) ?? 0) + 1;
      kept.set(kind, count);
      return count <= HIGHLIGHTS_PER_KIND;
    });
    return { items, truncated: items.length < all.length };
  }

  /**
   * Places to suggest (API: 추천 장소): saved publicly by at least
   * RECOMMEND_MIN_SAVES public profiles, most saves first, then place ID
   * descending; closed places and the viewer's saved ones left out. Guests
   * get none (no order made from saves), their cursor still checked.
   */
  recommendedPlaces(cursor?: string, limit = DEFAULT_PAGE): DataPage<Place> {
    const viewer = this.viewer();
    if (!viewer) return this.page<Place>([], cursor, limit);
    const candidates = places
      .filter((place) => place.businessStatus !== "closed" && !viewer.records[place.id]?.saved)
      .map((place) => ({ place, saves: this.publicSaves(viewer, place) }))
      .filter(({ saves }) => saves >= RECOMMEND_MIN_SAVES)
      .sort((a, b) => b.saves - a.saves || byId(b.place.id, a.place.id))
      .map(({ place }) => this.placeFor(place, viewer));
    return this.page(candidates, cursor, limit);
  }

  /**
   * The saves a recommendation counts: the seed's member count stands for
   * other members' public saves; the store's own profiles add theirs when the
   * profile is public and shown, the record public, and no block either way.
   */
  private publicSaves(viewer: Account, place: Place) {
    const own = Object.values(this.db.accounts).filter(({ profile, records }) =>
      profile.id !== viewer.profile.id && records[place.id]?.saved && records[place.id]?.visibility === "public" &&
      !this.isPrivate(profile.id) && !this.hidden(profile.id) && !this.blocked(viewer, profile.id)).length;
    return (place.savedMemberCount ?? 0) + own;
  }

  /**
   * Profiles to suggest following (members only, API: 추천 프로필): friends of
   * friends — profiles followed by the ones I follow and can see — counted by
   * how many of them follow each, most first, then profile ID descending.
   */
  suggestedProfiles(): ProfileSuggestion[] {
    const viewer = this.viewer();
    if (!viewer) return [];
    const visible = (id: string) => !this.hidden(id) && !this.blocked(viewer, id) && !!this.profileInfo(id);
    const mine = new Set(this.myProfiles().map(({ id }) => id));
    const counts = new Map<string, number>();
    for (const middle of viewer.followingIds.filter(visible))
      for (const id of this.connectionIds(middle, "following"))
        counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts]
      .filter(([id]) => !mine.has(id) && !viewer.followingIds.includes(id) &&
        !this.pendingRequest(viewer.profile.id, id) && visible(id))
      .sort(([a, x], [b, y]) => y - x || (b < a ? -1 : b > a ? 1 : 0))
      .map(([id, count]) => ({
        profile: this.viewOf(viewer, this.profileInfo(id)!),
        reason: `내가 팔로우하는 ${count}명이 팔로우`,
      }));
  }
}

export type PlaceFilter = { q?: string; categoryCode?: string };

/** `term` is a nameKey; an empty one matches every name. */
function matchesFilter(place: Place, term: string, categoryCode?: string) {
  return (!term || nameKey(place.name).includes(term)) && (categoryCode === undefined || place.primaryType.code === categoryCode);
}

/**
 * The `limit` places nearest the centre, ties by place ID (API: 지도 안의 장소
 * 조회). Distance is planar, with longitude scaled by the centre's latitude.
 */
function nearest(candidates: Place[], { center, limit }: AreaQuery) {
  const scale = Math.cos((center.latitude * Math.PI) / 180);
  const distance = ({ position }: Place) =>
    ((position.longitude - center.longitude) * scale) ** 2 + (position.latitude - center.latitude) ** 2;
  const sorted = [...candidates].sort((a, b) => distance(a) - distance(b) || byId(a.id, b.id));
  return { items: sorted.slice(0, limit), truncated: sorted.length > limit };
}
