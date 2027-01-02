"use client";

import { routes } from "@/shared/routes";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, Search } from "lucide-react";
import { MapStatus, type MapLoadState } from "@/features/home/components/home-map-chrome";
import { MapPlaceCard } from "@/features/home/components/map-place-card";
import { MAX_PINS, REASON_BADGE, buildHomeMap, distanceMeters, parseCenter, searchReasons } from "@/features/home/map-places";
import { readMapCamera } from "@/features/home/map-camera";
import { DEFAULT_MAP_VIEW } from "@/features/places/default-map-view";
import { MAX_MAP_LEVEL, MIN_MAP_LEVEL } from "@/features/places/use-kakao-map";
import { useMapHighlights } from "@/features/home/queries";
import { useCurrentLocation } from "@/features/location/use-current-location";
import { MapCanvas, type CameraRequest, type RevealRequest } from "@/features/places/components/map-canvas";
import type { MapArea } from "@/features/places/queries";
import type { Category } from "@/lib/data/types";
import { useMobileViewport } from "@/shared/ui/use-mobile-viewport";
import type { ExploreUpdate } from "../curation";
import { useMapSearch } from "../use-map-search";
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

// Search results on a map, inside explore. The map opens where the link says
// (`at`, with `level` or the default level), else where this tab's home map
// was last, else the default view (plasurf-docs: 검색 지도 시작 위치), and the
// first search covers what is then in view. Opening it asks for no location.
// "이 지역에서 다시 찾기" re-runs the search in the visible area, "전체 지역에서
// 찾기" everywhere. HOT/OPEN highlights stay as pin badges and card chips.

/** Where the search map opens. */
function startView(params: URLSearchParams): Omit<CameraRequest, "key"> {
  const linked = parseCenter(params.get("at"));
  if (linked) {
    const level = Number(params.get("level"));
    return { position: linked, level: Number.isInteger(level) && level >= MIN_MAP_LEVEL && level <= MAX_MAP_LEVEL ? level : DEFAULT_MAP_VIEW.level };
  }
  return readMapCamera() ?? DEFAULT_MAP_VIEW;
}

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
  const params = useSearchParams();
  // Read once: later moves are the user's.
  const [start] = useState(() => ({ ...startView(new URLSearchParams(params.toString())), key: "start" }));
  const mobile = useMobileViewport();
  const location = useCurrentLocation();
  const [area, setArea] = useState<MapArea>();
  const highlights = useMapHighlights(area);
  const areaTimer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(areaTimer.current), []);
  // The first search waits for the map's first view and covers it.
  const search = useMapSearch(query, area, true);
  // "전체 지역" moves the camera to the whole country, once per such search;
  // the key stays afterwards, so searching here again doesn't jump back.
  const [overview, setOverview] = useState<number>();
  if (search.scope === "all" && search.id && search.id !== overview) setOverview(search.id);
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
            camera={overview ? { ...OVERVIEW, key: overview } : start}
            compactFromLevel={COMPACT_LEVEL}
            reveal={revealRequest}
            zoomIn={zoomInSeq}
            onIdle={(next) => {
              window.clearTimeout(areaTimer.current);
              areaTimer.current = window.setTimeout(() => {
                setArea(next);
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
