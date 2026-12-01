"use client";

import { useState } from "react";
import { Bookmark, LocateFixed, Minus, Plus } from "lucide-react";
import type { Place } from "@/lib/api/types";
import { usePlasurf } from "@/shared/session/use-plasurf";
import { TypeIcon } from "@/shared/ui/components";

type MapPlace = Pick<Place, "id" | "name" | "position" | "primaryType"> & {
  effectiveIconCode?: string;
};

export function MapCanvas<T extends MapPlace>({
  places,
  selected,
  onSelect,
  simple = false,
}: {
  places: T[];
  selected?: string;
  onSelect?: (place: T) => void;
  simple?: boolean;
}) {
  const { records } = usePlasurf();
  const [zoom, setZoom] = useState(1);
  return (
    <div
      className={`map-canvas ${simple ? "map-simple" : ""}`}
      aria-label="성수 지역 장소 지도 예시"
    >
      <div className="map-world" style={{ transform: `scale(${zoom})` }}>
        <svg
          className="map-drawing"
          viewBox="0 0 1000 750"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="blocks"
              width="115"
              height="105"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-12)"
            >
              <rect width="115" height="105" fill="#f1f0ea" />
              <rect x="9" y="9" width="94" height="84" rx="6" fill="#e7e5de" />
              <rect
                x="20"
                y="20"
                width="30"
                height="27"
                rx="3"
                fill="#eeece6"
              />
              <rect
                x="58"
                y="22"
                width="32"
                height="55"
                rx="3"
                fill="#eeece6"
              />
            </pattern>
          </defs>
          <rect width="1000" height="750" fill="url(#blocks)" />
          <path
            d="M-50 660 Q260 510 580 665 T1100 600 L1100 850 H-50Z"
            fill="#c5e0ed"
          />
          <path
            d="M60 240 Q200 270 295 390 L255 620 L30 670 L-40 500Z"
            fill="#d9e6cb"
          />
          <path
            d="M103 342 Q180 355 228 430 L180 550 L80 586 L41 480Z"
            fill="#c9ddb7"
          />
          <path
            d="M0 190 L1000 440 M240 0 L455 750 M-50 510 L1060 230 M630 -50 L770 800"
            fill="none"
            stroke="#d5d2c9"
            strokeWidth="24"
          />
          <path
            d="M0 190 L1000 440 M240 0 L455 750 M-50 510 L1060 230 M630 -50 L770 800"
            fill="none"
            stroke="#fffdf7"
            strokeWidth="17"
          />
          <path d="M-50 75 L1050 352" stroke="#ded1ad" strokeWidth="27" />
          <path d="M-50 75 L1050 352" stroke="#fff6dc" strokeWidth="19" />
          <path
            d="M160 330 Q220 445 180 565 M40 480 L245 500"
            stroke="#f2f5e7"
            strokeWidth="7"
            fill="none"
          />
          <path
            d="M415 0 L576 750"
            stroke="#d6d4cd"
            strokeWidth="5"
            strokeDasharray="8 6"
          />
        </svg>
        <span className="map-label label-forest">
          서울숲<span>SEOUL FOREST</span>
        </span>
        <span className="map-label label-seongsu">성수동</span>
        <span className="map-label label-road">연무장길</span>
        <span className="map-label label-river">한강</span>
        <span className="station station-forest">수인분당 · 서울숲</span>
        <span className="station station-seongsu">2 · 성수</span>
        {places.map((p) => {
          const x = Math.max(
            12,
            Math.min(88, 18 + ((p.position.longitude - 127.035) / 0.026) * 72),
          );
          const y = Math.max(
            14,
            Math.min(83, 20 + ((37.552 - p.position.latitude) / 0.016) * 65),
          );
          const record = records[p.id];
          return (
            <button
              key={p.id}
              className={`map-marker ${selected === p.id ? "marker-selected" : ""} ${record?.saved ? "marker-saved" : ""}`}
              style={{ left: `${x}%`, top: `${y}%` }}
              aria-label={`${p.name}${record?.saved ? ", 저장됨" : ""}`}
              aria-pressed={selected === p.id}
              onClick={() => onSelect?.(p)}
            >
              <span className="marker-icon">
                <TypeIcon
                  type={
                    p.effectiveIconCode ??
                    record?.savedPlaceIconCode ??
                    p.primaryType.code
                  }
                  size={20}
                />
                {record?.saved && (
                  <Bookmark
                    className="marker-bookmark"
                    size={10}
                    fill="currentColor"
                  />
                )}
              </span>
              {!simple && <span className="marker-name">{p.name}</span>}
            </button>
          );
        })}
      </div>
      {!simple && (
        <>
          <div className="map-caption">성수 지역 · 지도 예시</div>
          <div className="map-controls">
            <button
              aria-label="지도 확대"
              onClick={() => setZoom((z) => Math.min(1.8, z + 0.2))}
              disabled={zoom >= 1.8}
            >
              <Plus size={19} />
            </button>
            <button
              aria-label="지도 축소"
              onClick={() => setZoom((z) => Math.max(1, z - 0.2))}
              disabled={zoom <= 1}
            >
              <Minus size={19} />
            </button>
            <button aria-label="지도 원래 크기로" onClick={() => setZoom(1)}>
              <LocateFixed size={19} />
            </button>
          </div>
          <div className="map-scale">
            250 m <span />
          </div>
        </>
      )}
    </div>
  );
}
