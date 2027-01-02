"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { X } from "lucide-react";
import { MapCanvas, type RevealRequest } from "@/features/places/components/map-canvas";
import { useAreaPlaces, usePlace, type MapArea } from "@/features/places/queries";
import type { Place } from "@/lib/data/types";
import { Loading, LoadError } from "@/shared/ui/components";
import { useMobileViewport } from "@/shared/ui/use-mobile-viewport";
import {
  DEFAULT_REASONS,
  REASON_BADGE,
  buildHomeMap,
  distanceMeters,
  parseCenter,
  parseHomeMapFilter,
  selectionEnds,
  summaryFromDetail,
  type HomeMapPlaces,
} from "../map-places";
import { useMapHighlights } from "../queries";
import { useCurrentLocation } from "@/features/location/use-current-location";
import { EMPTY, MapFilters, MapStatus, setFilterParam, setMapParams, type MapLoadState } from "./home-map-chrome";
import { readMapCamera, saveMapCamera } from "../map-camera";
import { DEFAULT_MAP_VIEW } from "@/features/places/default-map-view";
import { HomePlaceFeed, type PlaceFeedTab } from "./home-place-feed";
import { MapPlaceCard } from "./map-place-card";
import { PlaceFeedScreen } from "./place-feed-screen";
import styles from "./home.module.css";

// Wait for the camera to settle before loading a new area.
const AREA_DELAY = 250;
// Zoom level (Kakao: larger is farther) from which pins become dots, as in explore.
const COMPACT_LEVEL = 6;

export function HomeMap({
  placeFeedId,
  placeFeedTab,
  onPlaceFeedTab,
  onOpenPlaceFeed,
  onClosePlaceFeed,
}: {
  placeFeedId?: string;
  placeFeedTab: PlaceFeedTab;
  onPlaceFeedTab: (tab: PlaceFeedTab) => void;
  onOpenPlaceFeed: (id: string, tab?: PlaceFeedTab) => void;
  onClosePlaceFeed: () => void;
}) {
  const params = useSearchParams();
  const filter = parseHomeMapFilter(params.get("layer"));
  // `at`: open around a place (place detail "이 근처 둘러보기").
  const startAt = parseCenter(params.get("at"));
  const location = useCurrentLocation();
  const mobile = useMobileViewport();
  // The pin whose card is showing lives in the address (`place`), so Back
  // from its place brings the card back; the open feed is `placeFeedId`
  // (`placeFeed`) on every width, so resizing keeps it.
  const previewId = params.get("place") || undefined;
  // Where the map was looking in this tab, unless a link says where (`at`).
  const [restored] = useState(() => (startAt ? undefined : readMapCamera()));
  const [area, setArea] = useState<MapArea>();
  const areaTimer = useRef<number>(undefined);
  // The window width at the last idle report: a change means a relayout, not a move.
  const idleWidth = useRef<number>(undefined);
  const mapHeading = useRef<HTMLHeadingElement>(null);
  // Mobile: the card docks at the bottom and may cover the tapped pin; each
  // tap asks the map (once) to bring the previewed pin above it.
  const [revealSeq, setRevealSeq] = useState(0);
  const [zoomInSeq, setZoomInSeq] = useState(0);
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(areaTimer.current), []);

  const areaPlaces = useAreaPlaces(area, "");
  const highlights = useMapHighlights(area);
  // One clock per visit keeps the memo stable; day labels don't need ticking.
  const [now] = useState(Date.now);
  const map = useMemo(
    () => buildHomeMap(
      areaPlaces.data?.items ?? [],
      highlights.data ?? [],
      filter,
      // Requests use a widened, snapped area for caching; pins, counts and
      // the cap follow what is actually on screen.
      { area, keep: [previewId, placeFeedId] },
    ),
    [areaPlaces.data, highlights.data, filter, area, previewId, placeFeedId],
  );
  const lookup = (id?: string) => (id ? map.all.find((place) => place.id === id) : undefined);
  const preview = lookup(previewId);
  const feedId = placeFeedId;
  const listed = lookup(feedId);
  // A place opened by link may not be on the map yet; read it directly.
  const linked = usePlace(listed ? "" : feedId ?? "");
  const feedPlace = listed ?? (linked.data ? summaryFromDetail(linked.data) : undefined);
  const selected = feedId ?? preview?.id;

  // A new area is loading while the previous results stand in: their pins
  // show where they overlap the screen, but counts and the empty state wait
  // for the new results (policy: 지도 재조회와 선택 핀).
  const waiting = highlights.isPlaceholderData || areaPlaces.isPlaceholderData;
  const [counts, setCounts] = useState(map.counts);
  if (!waiting && !sameCounts(counts, map.counts)) setCounts(map.counts);

  // A finished load ends the pin selection once the place left the screen or
  // no longer fits the filter; an open place feed stays.
  const lastPreviewAt = useRef<Place["position"]>(undefined);
  useEffect(() => {
    if (preview) lastPreviewAt.current = preview.position;
  }, [preview]);
  const settled = !waiting && !highlights.isPending && !areaPlaces.isPending && !highlights.isError && !areaPlaces.isError;
  const truncated = !!areaPlaces.data?.truncated;
  useEffect(() => {
    if (!settled || !area || !previewId) return;
    if (selectionEnds(previewId, map, { area, filter, truncated, lastPosition: lastPreviewAt.current })) {
      setMapParams({ place: null });
    }
  }, [settled, area, previewId, map, filter, truncated]);

  function tapPin(id: string) {
    // With a place feed open beside the map, another pin shows its feed,
    // on the tab being read.
    if (placeFeedId && !mobile) {
      onOpenPlaceFeed(id, placeFeedTab);
      return;
    }
    setMapParams({ place: id });
    if (mobile) setRevealSeq((seq) => seq + 1);
  }

  function closePreview() {
    setMapParams({ place: null });
  }

  const revealRequest: RevealRequest | undefined = revealSeq && preview
    ? { position: preview.position, seq: revealSeq, safeBottom: () => dock.current?.getBoundingClientRect().top }
    : undefined;

  function openFeed(id: string, tab?: PlaceFeedTab) {
    onOpenPlaceFeed(id, tab);
  }

  function closeFeed() {
    onClosePlaceFeed();
    if (!mobile) mapHeading.current?.focus({ preventScroll: true });
  }

  const previewCard = preview && (
    <MapPlaceCard
      place={preview}
      reasons={map.reasons.get(preview.id) ?? DEFAULT_REASONS}
      distance={location.position ? distanceMeters(location.position, preview.position) : undefined}
      now={now}
      onOpenFeed={(tab) => openFeed(preview.id, tab)}
      opensFeed
      onClose={closePreview}
    />
  );

  const unavailable = linked.isPending && !listed ? (
    <Loading text="장소를 불러오는 중…" />
  ) : (
    <LoadError className={styles.feedback} message="장소를 불러오지 못했어요." retrying={linked.isFetching} onRetry={() => void linked.refetch()} />
  );

  const load: MapLoadState = highlights.isError || areaPlaces.isError
      ? {
          kind: "failed",
          retrying: highlights.isFetching || areaPlaces.isFetching,
          onRetry: () => {
            if (highlights.isError) void highlights.refetch();
            if (areaPlaces.isError) void areaPlaces.refetch();
          },
        }
      : highlights.isPending || (filter === "all" && areaPlaces.isPending) || waiting
        ? { kind: "loading" }
        : { kind: "ready", shown: map.places.length, capped: map.hidden > 0 || !!areaPlaces.data?.truncated, onZoomIn: () => setZoomInSeq((seq) => seq + 1) };

  return (
    <>
      <section className={styles.homeMap} aria-labelledby="home-map-heading">
        <header className={styles.mapHeading}>
          <h1 id="home-map-heading" ref={mapHeading} tabIndex={-1}>주변 지인의 장소</h1>
          <MapFilters
            filter={filter}
            counts={counts}
            onChange={(next) => {
              closePreview();
              setFilterParam(next);
            }}
          />
        </header>
        <div className={styles.mapStage}>
          <div className={styles.mapFrame}>
            <MapCanvas
              places={map.places}
              selected={selected}
              onSelect={({ id }) => tapPin(id)}
              markerBadge={({ id }) => {
                const reason = map.primary(id);
                return reason && REASON_BADGE[reason.kind];
              }}
              // A link `at` a place keeps that view, a restored camera keeps
              // where the user was; otherwise the default view (Seoul City Hall).
              fit={false}
              initialCenter={startAt}
              camera={startAt ? undefined : restored ? { ...restored, key: "restored" } : { ...DEFAULT_MAP_VIEW, key: "default" }}
              compactFromLevel={COMPACT_LEVEL}
              reveal={revealRequest}
              zoomIn={zoomInSeq}
              onIdle={(next, level) => {
                window.clearTimeout(areaTimer.current);
                areaTimer.current = window.setTimeout(() => setArea(next), AREA_DELAY);
                // Kept only for views the user chose: not while the mobile feed
                // screen covers the map, nor right after the window changed
                // width (the map was laid out again and its centre moved).
                const width = window.innerWidth;
                const resized = idleWidth.current !== undefined && idleWidth.current !== width;
                idleWidth.current = width;
                if (!resized && !(mobile && placeFeedId)) saveMapCamera({ position: next.center, level });
              }}
              currentLocation={{
                position: location.position,
                locating: location.status === "pending" || location.status === "checking",
                onLocate: location.locate,
              }}
            />
          </div>
          {!mobile && feedId ? (
            <aside className={styles.feedOverlay} aria-label="선택한 장소 피드">
              {feedPlace ? (
                <HomePlaceFeed
                  key={feedPlace.id}
                  place={feedPlace}
                  tab={placeFeedTab}
                  onTabChange={onPlaceFeedTab}
                  recent={map.primary(feedPlace.id)?.kind === "review"}
                  onClose={closeFeed}
                />
              ) : (
                <>
                  <button type="button" className={`icon-button ${styles.closeOverlay}`} aria-label="장소 피드 닫기" onClick={closeFeed}>
                    <X size={19} />
                  </button>
                  {unavailable}
                </>
              )}
            </aside>
          ) : !mobile && preview ? (
            <div className={styles.previewCard}>{previewCard}</div>
          ) : null}
          {mobile && preview && !placeFeedId && (
            <div className={styles.previewDock} ref={dock}>{previewCard}</div>
          )}
        </div>
        <MapStatus
          load={load}
          empty={EMPTY[filter]}
          location={location.status}
          // A new member follows no one yet and the map opens empty: offer
          // places to look through and people to follow (the feed's suggestions).
          emptyActions={filter === "all" && (
            <>
              <Link href="/explore" className="text-link">장소 탐색하기</Link>
              <Link href="/feed" className="text-link">팔로우할 사람 찾기</Link>
            </>
          )}
        />
        {location.overlay}
      </section>
      {mobile && placeFeedId && (
        <PlaceFeedScreen key={placeFeedId} onBack={closeFeed}>
          {feedPlace ? (
            <HomePlaceFeed place={feedPlace} recent={map.primary(feedPlace.id)?.kind === "review"} tab={placeFeedTab} onTabChange={onPlaceFeedTab} />
          ) : unavailable}
        </PlaceFeedScreen>
      )}
    </>
  );
}

function sameCounts(a: HomeMapPlaces["counts"], b: HomeMapPlaces["counts"]) {
  return a.all === b.all && a.review === b.review && a.trending === b.trending && a.opened === b.opened;
}
