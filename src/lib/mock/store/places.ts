import type * as Api from "../../api/contract";
import { categories, places } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import { mapHighlights } from "../highlights";
import { textLength } from "../../data/text";
import { otherProfiles, type Account } from "./database";
import { placeRecord, publicFields, type AreaQuery, type MapBounds, type StoredPlace } from "./model";
import { RecordsStore, SAVED_PLACE_ICONS } from "./records";
import { DEFAULT_PAGE, byCodePoint, byId, nameKey } from "./core";
import { HIGHLIGHTS_PER_KIND, MAX_PLACE_QUERY } from "../../data/places";

/** Public profiles a place needs to be recommended (API: 추천 장소). */
const RECOMMEND_MIN_SAVES = 5;

/** Places and discovery (API: member/places.yaml). Guests may call these. */
export abstract class PlacesStore extends RecordsStore {
  /**
   * Name and/or category search; at least one is needed (API: GET /places).
   * Names equal to `q`, then starting with it, then containing it — case
   * ignored — each in code point order of the name, then place ID.
   */
  searchPlaces({ q = "", categoryCode }: PlaceFilter, cursor?: string, limit = DEFAULT_PAGE): Api.PlacePage {
    const viewer = this.viewer();
    const term = nameKey(q);
    // An empty categoryCode is a code no place has, not an omitted one.
    if ((!term && categoryCode === undefined) || textLength(term) > MAX_PLACE_QUERY)
      throw new DataError("VALIDATION_FAILED", "장소 이름을 입력해 주세요.", "invalid");
    const rank = (place: StoredPlace) => {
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
  placesInArea(area: AreaQuery, { q = "", categoryCode }: PlaceFilter = {}): Api.MapPlaces {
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
  followingPlacesInArea(area: AreaQuery, { q = "", categoryCode }: PlaceFilter = {}): Api.MapPlaces {
    const viewer = this.viewer();
    if (!viewer) return { items: [], truncated: false };
    const term = nameKey(q);
    const matches = places.filter((place) => this.inBounds(place, area.bounds) && matchesFilter(place, term, categoryCode) &&
      viewer.followingIds.some((id) => savedByProfile(id, place.id)));
    const { items, truncated } = nearest(matches, area);
    return { items: items.map((place) => this.summary(place, viewer)), truncated };
  }

  /**
   * A place's page (API: GET /places/{placeId}): public information, and
   * for members what their records say (viewer) and their own record (null
   * until they first change something).
   */
  placeDetail(id: string): Api.PlaceDetail {
    const viewer = this.viewer();
    const place = this.place(id);
    const { description, photos, locationDetail, primaryCategory, additionalCategories } = place;
    return {
      place: {
        ...publicFields(place), description, photos, locationDetail,
        categories: [primaryCategory, ...additionalCategories], labels: [],
      },
      viewer: viewer ? this.detailViewer(place, viewer) : null,
      myRecord: viewer?.records[id] ? placeRecord(viewer.records[id]) : null,
    };
  }

  /** What the member's records and the people they follow say about a place (API: PlaceDetailViewer). */
  private detailViewer(place: StoredPlace, viewer: Account): Api.PlaceDetailViewer {
    const following = otherProfiles.filter((profile) => viewer.followingIds.includes(profile.id) && savedByProfile(profile.id, place.id));
    return {
      ...this.summary(place, viewer).viewer!,
      followingSavedProfileCount: following.length,
      followingReviewCount: this.followingReviews(viewer, place.id).length,
    };
  }

  /** Profiles I follow who saved the place (members only), a page at a time. */
  /**
   * Profiles that saved the place (API: 장소를 저장한 프로필 조회): `following`
   * the ones I follow, `visible` every save I may see, mine included. The
   * mock knows each save of its own profiles and the sample members'; the
   * seed's member count (savedProfileCount) also stands for members it does
   * not list. Newest save first, then profile ID descending.
   */
  placeSavers(id: string, scope: "visible" | "following", cursor?: string, limit = DEFAULT_PAGE): Api.ProfilePage {
    const viewer = this.viewer();
    // The cursor is checked before the place (API: 검사 순서).
    this.page([], cursor, limit);
    this.place(id);
    if (!viewer) return { items: [], nextCursor: null };
    // Sample members: saves without a time, public.
    const samples = otherProfiles
      .filter((profile) => savedByProfile(profile.id, id) && (scope === "visible" || viewer.followingIds.includes(profile.id)) &&
        !this.hidden(profile.id) && !this.blocked(viewer, profile.id) &&
        (!this.isPrivate(profile.id) || viewer.followingIds.includes(profile.id)))
      .map((profile) => ({ id: profile.id, savedAt: "" }));
    // The store's own profiles (mine too): their saves as each record allows.
    const own = Object.values(this.db.accounts)
      .filter((owner) => owner.records[id]?.saved && !this.hidden(owner.profile.id) &&
        (scope === "visible" ? true : owner.profile.id !== viewer.profile.id && viewer.followingIds.includes(owner.profile.id)) &&
        this.canReadPlaceRecord(viewer, owner, owner.records[id]))
      .map((owner) => ({ id: owner.profile.id, savedAt: owner.savedAt?.[id] ?? "" }));
    const seen = new Set<string>();
    const all = [...own, ...samples]
      .filter(({ id: profileId }) => !seen.has(profileId) && !!seen.add(profileId))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0))
      .flatMap(({ id: profileId }) => this.profileRef(profileId) ?? []);
    return this.page(all, cursor, limit);
  }

  placeOptions(): Api.PlaceOptions {
    return {
      categories,
      savedPlaceIcons: SAVED_PLACE_ICONS,
    };
  }

  /** A place as the viewer may see it in lists (a post's place, for example). */
  placeCard(id: string): Api.PlaceSummary {
    return this.placeFor(this.place(id), this.viewer());
  }

  /**
   * NEW·OPEN·HOT inside the bounds (all of them without bounds), closed
   * places left out, at most HIGHLIGHTS_PER_KIND of each kind.
   */
  placeHighlights(now = this.now(), bounds?: MapBounds): Api.MapHighlights {
    const viewer = this.viewer();
    // NEW is about people I follow: members only.
    const following = viewer ? this.followingReviews(viewer) : [];
    // Guests get OPEN only (scenario: 지도 하이라이트); NEW and HOT are member views.
    const all = mapHighlights(now, following)
      .filter((item) => item.place.businessStatus !== "closed")
      .filter((item) => viewer || item.kind === "open")
      .filter((item) => !bounds || this.inBounds(item.place, bounds))
      .map((item): Api.MapHighlight => ({ ...item, place: this.placeFor(item.place, viewer) }));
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
  recommendedPlaces(cursor?: string, limit = DEFAULT_PAGE): Api.PlacePage {
    const viewer = this.viewer();
    if (!viewer) return this.page<Api.PlaceSummary>([], cursor, limit);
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
  private publicSaves(viewer: Account, place: StoredPlace) {
    const own = Object.values(this.db.accounts).filter(({ profile, records }) =>
      profile.id !== viewer.profile.id && records[place.id]?.saved && records[place.id]?.visibility === "public" &&
      !this.isPrivate(profile.id) && !this.hidden(profile.id) && !this.blocked(viewer, profile.id)).length;
    return place.savedProfileCount + own;
  }

  /**
   * Profiles to suggest following (members only, API: 추천 프로필): friends of
   * friends — profiles followed by the ones I follow and can see — counted by
   * how many of them follow each, most first, then profile ID descending.
   */
  suggestedProfiles(): Api.ProfileRecommendationPage["items"] {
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
function matchesFilter(place: StoredPlace, term: string, categoryCode?: string) {
  return (!term || nameKey(place.name).includes(term)) && (categoryCode === undefined || place.primaryCategory.code === categoryCode);
}

/**
 * The `limit` places nearest the centre, ties by place ID (API: 지도 안의 장소
 * 조회). Distance is planar, with longitude scaled by the centre's latitude.
 */
function nearest(candidates: StoredPlace[], { center, limit }: AreaQuery) {
  const scale = Math.cos((center.latitude * Math.PI) / 180);
  const distance = ({ position }: StoredPlace) =>
    ((position.longitude - center.longitude) * scale) ** 2 + (position.latitude - center.latitude) ** 2;
  const sorted = [...candidates].sort((a, b) => distance(a) - distance(b) || byId(a.id, b.id));
  return { items: sorted.slice(0, limit), truncated: sorted.length > limit };
}
