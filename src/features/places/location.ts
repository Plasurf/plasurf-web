import type { PlaceInfo, Region } from "@/lib/data/types";

/**
 * Where a place is, as text (policy: 공용 장소 정보): the road address, else
 * the lot-number address, else the confirmed area name. Only an address can
 * be copied. Null when nothing is known; the map pin and 방문 안내 remain.
 */
export function placeLocationText(place: Pick<PlaceInfo, "address" | "lotAddress" | "region">) {
  const address = place.address ?? place.lotAddress;
  if (address) return { text: address, copyable: true };
  const area = regionName(place.region);
  return area ? { text: area, copyable: false } : null;
}

/** "성동구 성수1가1동", "마포구", or "서울특별시" for the most precise known levels. */
export function regionName(region: Region | null) {
  if (!region) return null;
  const { sido, sigungu, eupmyeondong } = region;
  return [sigungu ?? sido, eupmyeondong].filter(Boolean).join(" ") || null;
}

/** "카페 · 서울 성동구 …", leaving out a missing address. */
export function typeAndAddress(type: string, address: string | null) {
  return address ? `${type} · ${address}` : type;
}
