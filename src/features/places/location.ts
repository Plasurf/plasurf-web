import type { Region } from "@/lib/data/types";

// How member screens write where a place is (policy: 회원 화면의 주소 표기;
// web: 장소 주소와 방문 안내).

/** What a place says about where it is; a missing field counts as unknown. */
type Located = { address?: string | null; lotAddress?: string | null; region?: Region | null };

/**
 * The area name: the confirmed 시·도, 시·군·구 and 읍·면·동 in order, e.g.
 * "서울특별시 성동구 성수1가1동". Null when none is confirmed.
 */
export function regionName(region: Region | null | undefined) {
  if (!region) return null;
  return [region.sido, region.sigungu, region.eupmyeondong].filter(Boolean).join(" ") || null;
}

/** The area as a short tag beside the category: "성동구 성수1가1동", "마포구". */
export function shortRegionName(region: Region | null | undefined) {
  if (!region) return null;
  return [region.sigungu ?? region.sido, region.eupmyeondong].filter(Boolean).join(" ") || null;
}

/**
 * The one line lists, search results, map cards and pin groups show: the road
 * address, else the lot-number address, else the area name. An address that
 * starts with the confirmed 시·도 and a space loses that part
 * ("서울특별시 성동구 연무장길 12" → "성동구 연무장길 12"). Null when nothing
 * is known: the line is left out.
 */
export function placeAddressLine(place: Located) {
  const address = place.address ?? place.lotAddress;
  if (!address) return regionName(place.region);
  const sido = place.region?.sido;
  if (sido && address.startsWith(`${sido} `)) {
    const rest = address.slice(sido.length + 1);
    if (rest) return rest;
  }
  return address;
}

/**
 * The detail page's address: the full road address, else the full lot-number
 * address, and the lot-number one to unfold when both exist. Without either
 * the area name shows with nothing to copy; without that, 주소 정보 없음.
 */
export function placeAddresses(place: Located):
  | { kind: "address"; main: string; lot: string | null }
  | { kind: "region"; text: string }
  | { kind: "none" } {
  if (place.address) return { kind: "address", main: place.address, lot: place.lotAddress ?? null };
  if (place.lotAddress) return { kind: "address", main: place.lotAddress, lot: null };
  const area = regionName(place.region);
  return area ? { kind: "region", text: area } : { kind: "none" };
}

/** "카페 · 성동구 연무장길 12", leaving out a missing line. */
export function typeAndAddress(type: string, place: Located) {
  const line = placeAddressLine(place);
  return line ? `${type} · ${line}` : type;
}
