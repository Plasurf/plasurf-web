"use client";

import { routes } from "@/shared/routes";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Search } from "lucide-react";
import { MapStatus, type MapLoadState } from "@/features/home/components/home-map-chrome";
import { MapPlaceCard } from "@/features/home/components/map-place-card";
import { MAX_PINS, REASON_BADGE, buildHomeMap, distanceMeters, searchReasons } from "@/features/home/map-places";
import { useMapHighlights } from "@/features/home/queries";
import { useCurrentLocation } from "@/features/location/use-current-location";
import { MapCanvas, type CameraRequest, type RevealRequest } from "@/features/places/components/map-canvas";
import type { MapArea } from "@/features/places/queries";
import type { Category } from "@/lib/data/types";
import { useMobileViewport } from "@/shared/ui/use-mobile-viewport";
import type { ExploreUpdate } from "../curation";
import { useMapSearch, type SearchStart } from "../use-map-search";
import { TypeChips } from "./type-chips";
import styles from "./explore-results-map.module.css";

// Wait for the camera to settle before offering "search here".
const AREA_DELAY = 250;
// Around the current location, open wide (Kakao: larger is farther) so
// nearby matches show up with some context.
const LOCATION_LEVEL = 7;
// "전체 지역": the whole country, pins small.
const OVERVIEW: Omit<CameraRequest, "key"> = { position: { latitude: 35.9, longitude: 127.8 }, level: 13 };
const COMPACT_LEVEL = 6;

// The map has centred on this position (Kakao may round the centre).
const near = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) =>
  Math.abs(a.latitude - b.latitude) < 1e-4 && Math.abs(a.longitude - b.longitude) < 1e-4;

// Search results on a map, inside explore. Opening it asks for no location
// (policy: 현재 위치 이용), so a search starts everywhere and shows the whole
// country; once the member chose to use their location, a new search opens
// wide around it and shows only the matches in that view. "이 지역에서 다시 찾기" re-runs the search
// in the visible area, "전체 지역에서 찾기" everywhere. HOT/OPEN highlights
// stay as pin badges and card chips.
/** The longest wait for the map to settle around the current location. */
const CENTER_WAIT_MS = 2_000;

export function ExploreResultsMap({
  query,
  type,
  types,
  update,
}: {
  query: string;
  type?: string;
  types: Category[];
  update: ExploreUpdate;
}) {
  const router = useRouter();
  const mobile = useMobileViewport();
  const location = useCurrentLocation();
  const [area, setArea] = useState<MapArea>();
  const highlights = useMapHighlights(area);
  const areaTimer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(areaTimer.current), []);
  // Set once the map has settled around the current location, or a moment
  // after the location came (the map moved by hand first): then search where it is.
  const [centered, setCentered] = useState(false);
  const located = !!location.position;
  useEffect(() => {
    if (!located) return;
    const timer = window.setTimeout(() => setCentered(true), CENTER_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [located]);
  const start: SearchStart = location.position
    ? centered || "wait"
    : location.status === "pending" ? "wait" : false;
  const search = useMapSearch(query, area, start);
  const matching = search.results.filter((place) => !type || place.primaryType.code === type);
  const pins = matching.slice(0, MAX_PINS);
  const [previewId, setPreviewId] = useState<string>();
  const preview = pins.find((place) => place.id === previewId);
  const [revealSeq, setRevealSeq] = useState(0);
  const [zoomInSeq, setZoomInSeq] = useState(0);
  const dock = useRef<HTMLDivElement>(null);
  const [now] = useState(Date.now);
  // Only the highlight reasons (HOT/OPEN) apply to search results.
  const curated = useMemo(
    () => buildHomeMap([], (highlights.data ?? []).filter(({ kind }) => kind !== "new"), "all").reasons,
    [highlights.data],
  );

  const revealRequest: RevealRequest | undefined = revealSeq && preview
    ? { position: preview.position, seq: revealSeq, safeBottom: () => dock.current?.getBoundingClientRect().top }
    : undefined;

  const load: MapLoadState = search.error
    ? { kind: "failed", retrying: search.retrying, onRetry: search.retry, text: "검색 결과를 불러오지 못했어요." }
    : search.pending
      ? { kind: "loading", text: `‘${query}’ 찾는 중…` }
      : { kind: "ready", shown: pins.length, capped: matching.length > pins.length || search.truncated, onZoomIn: () => setZoomInSeq((seq) => seq + 1) };
  const nothingHere = search.scope === "area" && !search.pending && !search.error && !matching.length;
  const empty = search.scope === "area"
    ? `이 지역에는 ‘${query}’와 일치하는 장소가 없어요. 지도를 옮기거나 전체 지역에서 찾아보세요.`
    : `‘${query}’와 일치하는 장소가 없어요.`;

  const card = preview && (
    <MapPlaceCard
      place={preview}
      reasons={searchReasons(query, curated.get(preview.id))}
      distance={location.position ? distanceMeters(location.position, preview.position) : undefined}
      now={now}
      onOpenFeed={() => router.push(routes.place(preview.id))}
      onClose={() => setPreviewId(undefined)}
    />
  );

  return (
    <div className={styles.results}>
      <TypeChips places={search.results} types={types} type={type} update={update} />
      <div className={styles.stage}>
        <div className={styles.frame}>
          <MapCanvas
            places={pins}
            selected={preview?.id}
            onSelect={({ id }) => {
              setPreviewId(id);
              if (mobile) setRevealSeq((seq) => seq + 1);
            }}
            markerBadge={({ id }) => {
              const reason = curated.get(id)?.find((item) => item.kind !== "saved");
              return reason && REASON_BADGE[reason.kind];
            }}
            fit={false}
            camera={search.scope === "all" && search.id ? { ...OVERVIEW, key: search.id } : undefined}
            compactFromLevel={COMPACT_LEVEL}
            reveal={revealRequest}
            zoomIn={zoomInSeq}
            onIdle={(next) => {
              window.clearTimeout(areaTimer.current);
              areaTimer.current = window.setTimeout(() => {
                setArea(next);
                if (location.position && near(next.center, location.position)) setCentered(true);
              }, AREA_DELAY);
            }}
            currentLocation={{
              position: location.position,
              locating: location.status === "pending" || location.status === "checking",
              onLocate: location.locate,
              level: LOCATION_LEVEL,
            }}
          />
        </div>
        {search.canSearchHere ? (
          <button type="button" className="area-search button secondary" onClick={search.searchHere}>
            <RefreshCw size={15} aria-hidden="true" />이 지역에서 다시 찾기
          </button>
        ) : nothingHere && (
          // The empty note sits under the map, often below the fold on mobile.
          <button type="button" className="area-search button secondary" onClick={search.searchEverywhere}>
            <Search size={15} aria-hidden="true" />이 지역엔 없어요 · 전체 지역에서 찾기
          </button>
        )}
        {!mobile && card && <div className={styles.card}>{card}</div>}
        {mobile && card && <div className={styles.dock} ref={dock}>{card}</div>}
      </div>
      <div className={styles.status}>
        <MapStatus load={load} empty={empty} legend={false} location={location.status} />
        {location.overlay}
        {search.scope === "area" && !search.pending && (
          <button type="button" className="text-link" onClick={search.searchEverywhere}>
            전체 지역에서 찾기
          </button>
        )}
      </div>
    </div>
  );
}
