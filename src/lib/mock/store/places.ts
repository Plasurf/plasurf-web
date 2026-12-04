import { emptyRecord, places, profileSummary, types } from "../data";
import { savedByProfile } from "../suggestions";
import { DataError } from "../../data/errors";
import type { AreaPlaces, AreaQuery, MapHighlight, Page as DataPage, Place, PlaceDetail, PlaceOptions, ProfileRef, ProfileSuggestion } from "../../data/types";
import { mapHighlights } from "../highlights";
import { descriptions, placeInfo } from "../catalog";
import { suggestedProfiles } from "../suggestions";
import { normalizeText, textLength } from "../../data/text";
import { otherProfiles } from "./database";
import { RecordsStore } from "./records";
import { MAX_PLACE_QUERY } from "../../data/places";

/** Places (lib/data/places.ts). Guests may call these. */
export abstract class PlacesStore extends RecordsStore {
  searchPlaces(query: string): Place[] {
    const viewer = this.viewer();
    const term = normalizeText(query);
    if (!term || textLength(term) > MAX_PLACE_QUERY)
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

  placeDetail(id: string): PlaceDetail {
    const viewer = this.viewer();
    const place = places.find((item) => item.id === id);
    if (!place) throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return {
      place: { ...placeInfo(place), additionalTypes: [] },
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

  placeHighlights(now = this.now()): MapHighlight[] {
    const viewer = this.viewer();
    // NEW is about people I follow: members only.
    const following = viewer
      ? this.followingReviews(viewer).map((entry) => ({ ...entry, place: this.summary(entry.place, viewer) }))
      : [];
    // Guests get OPEN only (scenario: 지도 하이라이트); NEW and HOT are member views.
    return mapHighlights(now, following)
      .filter((item) => viewer || item.kind === "opened")
      .map((item) => item.kind === "new" ? item : { ...item, place: this.placeFor(item.place, viewer) });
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
}
