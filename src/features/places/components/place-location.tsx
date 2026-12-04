"use client";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { nearbyMapHref } from "@/features/home/map-places";
import type { PlaceInfo } from "@/lib/data/types";
import { BUSINESS_STATUS_LABEL } from "./business-status";
import { MapCanvas } from "./map-canvas";
import { placeLocationText } from "../location";

/** 위치: address, details, a map preview and (for members) the nearby map. */
export function PlaceLocation({ place, nearby = false }: { place: PlaceInfo; nearby?: boolean }) {
  // No address or area: the map pin and 방문 안내 show where it is.
  const location = placeLocationText(place);
  return (
    <section className="place-information">
      <h2>위치</h2>
      <div className="place-location">
        <MapPin size={20} />
        <div>
          {location && <strong>{location.text}</strong>}
          {place.locationDetail && <p>{place.locationDetail}</p>}
          <small>
            {place.primaryType.name} · {BUSINESS_STATUS_LABEL[place.businessStatus]}
          </small>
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
