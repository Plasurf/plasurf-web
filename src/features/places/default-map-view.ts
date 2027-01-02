import type { Place } from "@/lib/data/types";

/**
 * Where a new map opens when nothing says where (plasurf-docs: 기본 지도 위치,
 * #154): Seoul City Hall (WGS84) at Kakao level 5, a few neighbouring dongs of
 * central Seoul in view. The home map and the search map start here; maps of
 * given places fit those places instead.
 */
export const DEFAULT_MAP_VIEW: { position: Place["position"]; level: number } = {
  position: { latitude: 37.5666, longitude: 126.9784 },
  level: 5,
};
