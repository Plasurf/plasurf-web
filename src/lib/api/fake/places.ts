import { MAP_PLACE_LIMIT } from "../../data/places";
import { invalid, limit, number, oneOf, requireMember, text } from "./params";
import { route } from "./router";

// Place discovery (member.yaml → member/places.yaml).

route("get", "/places", ({ engine, query }) => {
  return engine.searchPlaces(
    { q: text(query, "q"), categoryCode: text(query, "categoryCode") },
    text(query, "cursor"),
    limit(query),
  );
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
  // The category narrows the candidates before the limit, as q does.
  const filter = { q: text(query, "q"), categoryCode: text(query, "categoryCode") };
  const following = oneOf(query, "scope", ["following"] as const) === "following";
  if (following) requireMember(engine);
  return following ? engine.followingPlacesInArea(area, filter) : engine.placesInArea(area, filter);
});

route("get", "/places/{placeId}", ({ engine, params }) => engine.placeDetail(params.placeId));

route("get", "/place-options", ({ engine }) => engine.placeOptions());

route("get", "/places/{placeId}/savers", ({ engine, params, query }) => {
  requireMember(engine);
  // limit, then the scope, then the cursor and the place (API: 검사 순서).
  const size = limit(query);
  const scope = oneOf(query, "scope", ["visible", "following"] as const) ?? "visible";
  return engine.placeSavers(params.placeId, scope, text(query, "cursor"), size);
});
