import type { PlaceRecord } from "../api/types";

/** A profile's record for a place it has not touched yet (policy: 내 장소 기록의 구성). */
export function emptyPlaceRecord(placeId: string): PlaceRecord {
  return {
    placeId,
    saved: false,
    savedPlaceIconCode: null,
    memo: null,
    visitStatus: null,
    visibility: null,
    representativeRecord: null,
  };
}
