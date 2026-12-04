import { api, ok } from "../api/client";
import { toPlace, toPlaceDetail, toProfileRef } from "../api/convert";
import { runMock } from "./mock";
import { dataClient } from "./run";

/** A place name search, in code points (see text.ts). */
export const MAX_PLACE_QUERY = 200;
/** The member API's cap on places per map request (GET /places/map). */
export const MAP_PLACE_LIMIT = 200;
import type {
  AreaPlaces, AreaQuery, MapHighlight, Page, Place, PlaceDetail, PlaceOptions, ProfileRef,
} from "./types";

/**
 * Finding and reading public places (product policy: 장소와 회원 기록, 장소와
 * 프로필 검색, 공개 범위와 피드 및 지도). Guests can use everything here and get
 * public information only; members also get the records they may see.
 */
export type PlacesClient = {
  /**
   * Name search everywhere, a page at a time (the first page without a
   * cursor). Closed places are left out, suspended ones kept.
   */
  search(query: string, cursor?: string): Promise<Page<Place>>;
  /** Name search inside a map area, nearest to its centre first. */
  searchArea(area: AreaQuery, query: string): Promise<AreaPlaces>;
  /** Places in a map area saved by profiles I follow (members only). */
  followingInArea(area: AreaQuery): Promise<AreaPlaces>;
  /**
   * A place's page with its introduction, including closed places reached
   * by a saved list or link.
   */
  get(placeId: string): Promise<PlaceDetail>;
  /** Profiles I follow who saved the place (members only). */
  savers(placeId: string, cursor?: string): Promise<Page<ProfileRef>>;
  /** Categories and the icons a saved place can use. */
  options(): Promise<PlaceOptions>;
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

/** Search pages: the API's default size. */
const SEARCH_PAGE = 20;

function areaQuery({ bounds, center, limit }: AreaQuery) {
  return { ...bounds, centerLatitude: center.latitude, centerLongitude: center.longitude, limit };
}

export const places = dataClient<PlacesClient>("places", {
  async search(query, cursor) {
    const page = await ok(api.GET("/places", { params: { query: { q: query, cursor, limit: SEARCH_PAGE } } }));
    return { items: page.items.map(toPlace), nextCursor: page.nextCursor };
  },
  async searchArea(area, query) {
    const result = await ok(api.GET("/places/map", { params: { query: { ...areaQuery(area), q: query || undefined } } }));
    return { items: result.items.map(toPlace), truncated: result.truncated };
  },
  async followingInArea(area) {
    const result = await ok(api.GET("/places/map", { params: { query: { ...areaQuery(area), scope: "following" } } }));
    return { items: result.items.map(toPlace), truncated: result.truncated };
  },
  get: async (placeId) => toPlaceDetail(await ok(api.GET("/places/{placeId}", { params: { path: { placeId } } }))),
  async savers(placeId, cursor) {
    const page = await ok(api.GET("/places/{placeId}/savers", { params: { path: { placeId }, query: { scope: "following", cursor } } }));
    return { items: await Promise.all(page.items.map(toProfileRef)), nextCursor: page.nextCursor };
  },
  options: () => ok(api.GET("/place-options")),
  // TODO(api 2단계): GET /discovery/map-highlights, /discovery/places.
  highlights: () => runMock((store) => store.placeHighlights()),
  recommended: () => runMock((store) => store.recommendedPlaces()),
});
