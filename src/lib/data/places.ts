import { mockClient } from "./mock";

/** A place name search, in code points (see text.ts). */
export const MAX_PLACE_QUERY = 200;
import type {
  AreaPlaces, AreaQuery, MapHighlight, Page, Place, PlaceDetail, PlaceOptions, ProfileRef,
} from "./types";

/**
 * Finding and reading public places (product policy: 장소와 회원 기록, 장소와
 * 프로필 검색, 공개 범위와 피드 및 지도). Guests can use everything here and get
 * public information only; members also get the records they may see.
 */
export type PlacesClient = {
  /** Name search everywhere. Closed places are left out, suspended ones kept. */
  search(query: string): Promise<Place[]>;
  /** Name search inside a map area, nearest to its centre first. */
  searchArea(area: AreaQuery, query: string): Promise<AreaPlaces>;
  /** Places in a map area saved by profiles I follow (empty for guests). */
  followingInArea(area: AreaQuery): Promise<AreaPlaces>;
  /** A place's page, including closed places reached by a saved list or link. */
  get(placeId: string): Promise<PlaceDetail>;
  /** Profiles I follow who saved the place (empty for guests). */
  savers(placeId: string, cursor?: string): Promise<Page<ProfileRef>>;
  /** Categories and the icons a saved place can use. */
  options(): Promise<PlaceOptions>;
  /** Editorial introduction shown on the place page. */
  description(placeId: string): Promise<string>;
  /**
   * NEW·OPEN·HOT for the home map (policy: NEW·OPEN·HOT과 추천): NEW are
   * reviews of profiles I follow first written in the last NEW_DAYS (an edit
   * does not renew them; members only), OPEN places opened in the last
   * OPEN_DAYS, HOT the area's most saved places this week.
   */
  highlights(): Promise<MapHighlight[]>;
  /** Places to suggest beside the feed. */
  recommended(): Promise<Place[]>;
};

/** Policy windows, also used in the map's explanations. */
export const NEW_DAYS = 7;
export const OPEN_DAYS = 30;

export const places = mockClient<PlacesClient>("places", {
  search: (store, query) => store.searchPlaces(query),
  searchArea: (store, area, query) => store.placesInArea(area, query),
  followingInArea: (store, area) => store.followingPlacesInArea(area),
  get: (store, id) => store.placeDetail(id),
  savers: (store, id, cursor) => store.placeSavers(id, cursor),
  options: (store) => store.placeOptions(),
  description: (store, id) => store.placeDescription(id),
  highlights: (store) => store.placeHighlights(),
  recommended: (store) => store.recommendedPlaces(),
});
