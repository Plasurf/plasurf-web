"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { useFollowingReviewFeed } from "@/features/feed/queries";
import { MapCanvas, type RevealRequest } from "@/features/places/components/map-canvas";
import { useAreaPlaces, usePlace, type MapArea } from "@/features/places/queries";
import { Loading } from "@/shared/ui/components";
import {
  REASON_BADGE,
  buildHomeMap,
  distanceMeters,
  parseHomeMapFilter,
  recentReviews,
  summaryFromDetail,
} from "../map-places";
import { useMapHighlights } from "../queries";
import { useCurrentLocation } from "../use-current-location";
import { MapFilters, MapStatus, setFilterParam, type MapLoadState } from "./home-map-chrome";
import { HomePlaceFeed } from "./home-place-feed";
import { MapPlaceCard } from "./map-place-card";
import { PlaceFeedScreen } from "./place-feed-screen";
import styles from "./home.module.css";

const mobileQuery = "(max-width: 767px)";
// Wait for the camera to settle before loading a new area.
const AREA_DELAY = 250;
// Zoom level (Kakao: larger is farther) from which plain pins become dots.
const COMPACT_LEVEL = 6;

function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function isMobileViewport() {
  return window.matchMedia(mobileQuery).matches;
}

function isMobileOnServer() {
  return false;
}

export function HomeMap({
  placeFeedId,
  onOpenPlaceFeed,
  onClosePlaceFeed,
}: {
  placeFeedId?: string;
  onOpenPlaceFeed: (id: string) => void;
  onClosePlaceFeed: () => void;
}) {
  const params = useSearchParams();
  const filter = parseHomeMapFilter(params.get("layer"));
  const feed = useFollowingReviewFeed();
  const highlights = useMapHighlights();
  const location = useCurrentLocation();
  const mobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, isMobileOnServer);
  // `previewId` is the pin whose card is showing; `panelId` the place whose
  // full feed is open beside the map on desktop.
  const [previewId, setPreviewId] = useState<string>();
  const [panelId, setPanelId] = useState<string>();
  const [area, setArea] = useState<MapArea>();
  const areaTimer = useRef<number>(undefined);
  const mapHeading = useRef<HTMLHeadingElement>(null);
  // Mobile: the card docks at the bottom and may cover the tapped pin; each
  // tap asks the map (once) to bring the previewed pin above it.
  const [revealSeq, setRevealSeq] = useState(0);
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(areaTimer.current), []);

  const areaPlaces = useAreaPlaces(area, "");
  // One clock per visit keeps the memo stable; day labels don't need ticking.
  const [now] = useState(Date.now);
  const map = useMemo(
    () => buildHomeMap(
      areaPlaces.data?.items ?? [],
      recentReviews(feed.data?.items ?? [], now),
      highlights.data ?? [],
      filter,
      now,
      // Requests use a widened, snapped area for caching; pins, counts and
      // the cap follow what is actually on screen.
      { area, keep: [previewId, placeFeedId, panelId] },
    ),
    [areaPlaces.data, feed.data, highlights.data, filter, now, area, previewId, placeFeedId, panelId],
  );
  const lookup = (id?: string) => (id ? map.all.find((place) => place.id === id) : undefined);
  const preview = lookup(previewId);
  const feedId = placeFeedId ?? panelId;
  const listed = lookup(feedId);
  // A place opened by link may not be on the map yet; read it directly.
  const linked = usePlace(listed ? "" : feedId ?? "");
  const feedPlace = listed ?? (linked.data ? summaryFromDetail(linked.data) : undefined);
  const selected = feedId ?? preview?.id;

  function tapPin(id: string) {
    setPreviewId(id);
    if (mobile) setRevealSeq((seq) => seq + 1);
  }

  function closePreview() {
    setPreviewId(undefined);
  }

  const revealRequest: RevealRequest | undefined = revealSeq && preview
    ? { position: preview.position, seq: revealSeq, safeBottom: () => dock.current?.getBoundingClientRect().top }
    : undefined;

  function openFeed(id: string) {
    if (mobile) onOpenPlaceFeed(id);
    else setPanelId(id);
  }

  function closeFeed() {
    setPanelId(undefined);
    onClosePlaceFeed();
    if (!mobile) mapHeading.current?.focus({ preventScroll: true });
  }

  const previewCard = preview && (
    <MapPlaceCard
      place={preview}
      reasons={map.reasons.get(preview.id) ?? [{ kind: "saved" }]}
      distance={location.position ? distanceMeters(location.position, preview.position) : undefined}
      now={now}
      onOpenFeed={() => openFeed(preview.id)}
      onClose={closePreview}
    />
  );

  const unavailable = linked.isPending && !listed ? (
    <Loading text="장소를 불러오는 중…" />
  ) : (
    <div className={styles.feedback} role="alert">
      <span>장소를 불러오지 못했어요.</span>
      <button type="button" className="text-link" disabled={linked.isFetching} onClick={() => void linked.refetch()}>
        다시 시도
      </button>
    </div>
  );

  const load: MapLoadState = feed.isError || areaPlaces.isError
    ? {
        kind: "failed",
        retrying: feed.isFetching || areaPlaces.isFetching,
        onRetry: () => {
          if (feed.isError) void feed.refetch();
          if (areaPlaces.isError) void areaPlaces.refetch();
        },
      }
    : feed.isPending || (filter === "all" && areaPlaces.isPending)
      ? { kind: "loading" }
      : { kind: "ready", shown: map.places.length, capped: map.hidden > 0 || !!areaPlaces.data?.truncated };

  return (
    <>
      <section className={styles.homeMap} aria-labelledby="home-map-heading">
        <header className={styles.mapHeading}>
          <h1 id="home-map-heading" ref={mapHeading} tabIndex={-1}>주변 지인의 장소</h1>
          <MapFilters
            filter={filter}
            counts={map.counts}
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
              fit={feed.isPending || highlights.isPending ? false : "once"}
              compactFromLevel={COMPACT_LEVEL}
              reveal={revealRequest}
              onIdle={(next) => {
                window.clearTimeout(areaTimer.current);
                areaTimer.current = window.setTimeout(() => setArea(next), AREA_DELAY);
              }}
              currentLocation={{
                position: location.position,
                locating: location.status === "pending",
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
        <MapStatus load={load} filter={filter} location={location.status} />
      </section>
      {mobile && placeFeedId && (
        <PlaceFeedScreen key={placeFeedId} onBack={closeFeed}>
          {feedPlace ? (
            <HomePlaceFeed place={feedPlace} recent={map.primary(feedPlace.id)?.kind === "review"} />
          ) : unavailable}
        </PlaceFeedScreen>
      )}
    </>
  );
}
