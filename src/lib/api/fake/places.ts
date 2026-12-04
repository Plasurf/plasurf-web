import { DataError } from "../../data/errors";
import { MAP_PLACE_LIMIT } from "../../data/places";
import { apiPlaceSummary, apiProfileRef, apiPublicFields, apiRecord, recordExists } from "./convert";
import { invalid, limit, number, oneOf, requireMember, text } from "./params";
import { route } from "./router";

// Place discovery (member.yaml → member/places.yaml).

route("get", "/places", ({ engine, query }) => {
  const page = engine.searchPlaces(
    { q: text(query, "q"), categoryCode: text(query, "categoryCode") },
    text(query, "cursor"),
    limit(query),
  );
  return { items: page.items.map(apiPlaceSummary), nextCursor: page.nextCursor };
});

route("get", "/places/map", ({ engine, query }) => {
  const bounds = {
    south: number(query, "south", { required: true })!,
    west: number(query, "west", { required: true })!,
    north: number(query, "north", { required: true })!,
    east: number(query, "east", { required: true })!,
  };
  if (bounds.south > bounds.north || bounds.west > bounds.east || bounds.south < -90 || bounds.north > 90
    || bounds.west < -180 || bounds.east > 180)
    throw invalid("지도 영역을 확인해 주세요.");
  const latitude = number(query, "centerLatitude");
  const longitude = number(query, "centerLongitude");
  if ((latitude === undefined) !== (longitude === undefined)) throw invalid();
  const center = latitude !== undefined && longitude !== undefined ? { latitude, longitude }
    : { latitude: (bounds.south + bounds.north) / 2, longitude: (bounds.west + bounds.east) / 2 };
  const area = { bounds, center, limit: limit(query, MAP_PLACE_LIMIT, MAP_PLACE_LIMIT) };
  const categoryCode = text(query, "categoryCode");
  const following = oneOf(query, "scope", ["following"] as const) === "following";
  if (following) requireMember(engine);
  const result = following ? engine.followingPlacesInArea(area) : engine.placesInArea(area, text(query, "q") ?? "");
  const items = categoryCode ? result.items.filter((place) => place.primaryType.code === categoryCode) : result.items;
  return { items: items.map(apiPlaceSummary), truncated: result.truncated };
});

route("get", "/places/{placeId}", ({ engine, params }) => {
  const detail = engine.placeDetail(params.placeId);
  const { place } = detail;
  return {
    place: {
      ...apiPublicFields(place, place),
      description: place.description,
      photos: place.photos,
      locationDetail: place.locationDetail,
      categories: [place.primaryType, ...place.additionalTypes],
      labels: [],
    },
    viewer: engine.placeViewer(params.placeId),
    myRecord: recordExists(detail.myRecord) ? apiRecord(detail.myRecord) : null,
  };
});

route("get", "/place-options", ({ engine }) => engine.placeOptions());

route("get", "/places/{placeId}/savers", ({ engine, params, query }) => {
  requireMember(engine);
  const scope = oneOf(query, "scope", ["visible", "following"] as const) ?? "visible";
  if (scope === "visible")
    throw new DataError("FAKE_NOT_IMPLEMENTED", "가짜 서버는 지인 저장 목록(scope=following)만 지원해요.", "unavailable");
  const page = engine.placeSavers(params.placeId, text(query, "cursor"), limit(query));
  return { items: page.items.map(apiProfileRef), nextCursor: page.nextCursor };
});
