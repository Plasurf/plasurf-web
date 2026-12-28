"use client";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { nearbyMapHref } from "@/features/home/map-places";
import type { PlaceInfo } from "@/lib/data/types";
import { BUSINESS_STATUS_LABEL } from "./business-status";
import { MapCanvas } from "./map-canvas";
import { placeAddresses } from "../location";

/** 위치: the address, 방문 안내, a map preview and (for members) the nearby map. */
export function PlaceLocation({ place, nearby = false }: { place: PlaceInfo; nearby?: boolean }) {
  // The map pin and 방문 안내 show where it is whether or not there's an address.
  const addresses = placeAddresses(place);
  return (
    <section className="place-information">
      <h2>위치</h2>
      <div className="place-location">
        <MapPin size={20} />
        <div>
          <strong>
            {addresses.kind === "address" ? addresses.main : addresses.kind === "region" ? addresses.text : "주소 정보 없음"}
          </strong>
          <small>
            {place.primaryType.name} · {BUSINESS_STATUS_LABEL[place.businessStatus]}
          </small>
          {place.locationDetail && (
            <div className="place-visit-guide">
              <h3>방문 안내</h3>
              <p>{place.locationDetail}</p>
            </div>
          )}
        </div>
      </div>
      <div className="place-map-preview">
        <MapCanvas places={[place]} selected={place.id} simple />
      </div>
      {nearby && (
        <Link href={nearbyMapHref(place.position)} className="text-link">
          이 근처 둘러보기
          <ArrowUpRight size={14} />
        </Link>
      )}
    </section>
  );
}
