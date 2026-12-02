"use client";
import { SaveButton } from "@/features/places/components/save-button";
import { useMyRecordIndex } from "@/features/places/hooks";

import Link from "next/link";
import { Bookmark, ChevronRight, MapPin, RefreshCw } from "lucide-react";
import type { Place } from "@/lib/api/types";
import { TypeIcon } from "@/shared/ui/components";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { PlaceImage } from "@/shared/ui/place-image";

export function PlacesMap({
  places,
  selected,
  onSelect,
  label,
  onRefresh,
}: {
  places: Place[];
  selected?: string;
  onSelect: (place: Place) => void;
  label: string;
  onRefresh?: () => void;
}) {
  const records = useMyRecordIndex();
  const active = places.find((place) => place.id === selected) ?? places[0];
  return (
    <div className="map-layout explore-map-layout">
      <aside className="map-results" aria-label="지도에 표시한 장소">
        <div className="map-result-header">
          <p>
            {label}
            <strong>{places.length}</strong>
          </p>
        </div>
        <div className="map-result-list">
          {places.map((place) => (
            <button
              key={place.id}
              type="button"
              className={`map-result ${active?.id === place.id ? "selected" : ""}`}
              aria-pressed={active?.id === place.id}
              onClick={() => onSelect(place)}
            >
              <PlaceImage src={place.photo?.url} />
              <span>
                <small>
                  <TypeIcon type={place.primaryType.code} size={12} />
                  {place.primaryType.name}
                </small>
                <strong>{place.name}</strong>
                <span>{place.address.replace("서울 ", "")}</span>
                {records[place.id]?.saved && (
                  <em>
                    <Bookmark size={11} fill="currentColor" />
                    저장됨
                  </em>
                )}
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </aside>
      <div className="interactive-map">
        <MapCanvas places={places} selected={active?.id} onSelect={onSelect} />
        {onRefresh && (
          <button className="area-search button secondary" onClick={onRefresh}>
            <RefreshCw size={15} />이 지역 다시 살펴보기
          </button>
        )}
        {active && (
          <div className="map-selected-card">
            <PlaceImage src={active.photo?.url} />
            <div>
              <small>{active.primaryType.name}</small>
              <Link href={`/places/${active.id}`}>
                <strong>{active.name}</strong>
                <ChevronRight size={18} />
              </Link>
              <span>
                <MapPin size={12} />
                {active.address.replace("서울 ", "")}
              </span>
            </div>
            <SaveButton id={active.id} />
          </div>
        )}
      </div>
    </div>
  );
}
