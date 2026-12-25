/** Patches the explore URL; `null` removes a parameter. */
export type ExploreUpdate = (patch: Record<string, string | null>) => void;

/**
 * Explore's first screen (API: 회원 탐색 장소 조회): for members, a
 * recommendation row from GET /discovery/places when it has places (guests
 * get none), the categories from
 * GET /place-options (each one's places by GET /places?categoryCode), and
 * friends' places on the home map (GET /places/map?scope=following).
 */
export type CollectionId = "recommended";

export const RECOMMENDATION_COPY = {
  title: "아직 저장하지 않은 인기 장소",
  description: "많은 사람이 저장했지만 내 목록에는 없는 곳",
};
