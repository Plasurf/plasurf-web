import { runMock } from "./mock";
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
  /** NEW·OPEN·HOT candidates for the home map. */
  highlights(): Promise<MapHighlight[]>;
  /** Places to suggest beside the feed. */
  recommended(): Promise<Place[]>;
};

export const places: PlacesClient = {
  search: (query) => runMock((store) => store.searchPlaces(query)),
  searchArea: (area, query) => runMock((store) => store.placesInArea(area, query)),
  followingInArea: (area) => runMock((store) => store.followingPlacesInArea(area)),
  get: (id) => runMock((store) => store.placeDetail(id)),
  savers: (id, cursor) => runMock((store) => store.placeSavers(id, cursor)),
  options: () => runMock((store) => store.placeOptions()),
  description: (id) => runMock((store) => store.placeDescription(id)),
  highlights: () => runMock((store) => store.placeHighlights()),
  recommended: () => runMock((store) => store.recommendedPlaces()),
};
