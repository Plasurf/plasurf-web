import type { Place, Schema } from "@/lib/api/types";

export type CollectionId = "following" | "popular";

/** Patches the explore URL; `null` removes a parameter. */
export type ExploreUpdate = (patch: Record<string, string | null>) => void;

export type Collection = {
  id: CollectionId;
  title: string;
  description: string;
  places: Place[];
};

export type TypeShelf = {
  type: Schema["PlaceType"];
  cover?: string;
  count: number;
};

const bySavedCount = (a: Place, b: Place) => b.savedMemberCount - a.savedMemberCount;

// Curation is composed on the client from the discovery source until the
// contract has a recommendation endpoint. `savedIds` keeps "new to me"
// collections honest after the viewer saves something.
export function buildCollections(places: Place[], savedIds: ReadonlySet<string>): Collection[] {
  const collections: Collection[] = [
    {
      id: "following",
      title: "지인이 저장한 곳",
      description: "팔로우한 사람들이 모은 장소",
      places: places.filter((place) => place.savedByFollowing).sort(bySavedCount),
    },
    {
      id: "popular",
      title: "아직 저장하지 않은 인기 장소",
      description: "많은 사람이 저장했지만 내 목록에는 없는 곳",
      places: places.filter((place) => !savedIds.has(place.id)).sort(bySavedCount),
    },
  ];
  return collections.filter((collection) => collection.places.length > 0);
}

export function placesOfType(places: Place[], code: string): Place[] {
  return places.filter((place) => place.primaryType.code === code).sort(bySavedCount);
}

export function buildTypeShelves(places: Place[], types: Schema["PlaceType"][]): TypeShelf[] {
  return types
    .map((type) => {
      const matching = placesOfType(places, type.code);
      return { type, count: matching.length, cover: matching.find((place) => place.photo)?.photo?.url };
    })
    .filter((shelf) => shelf.count > 0);
}

export function parseCenter(value: string | null): Place["position"] | undefined {
  const [latitude, longitude] = (value ?? "").split(",").map(Number);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return undefined;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  return { latitude, longitude };
}

/** The explore map opened around a position (place detail, home map feed). */
export function nearbyMapHref({ latitude, longitude }: Place["position"]) {
  return `/explore?display=map&at=${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}
