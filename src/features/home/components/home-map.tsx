"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { useFollowingReviewFeed } from "@/features/feed/queries";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { Loading } from "@/shared/ui/components";
import { RECENT_DAYS, recentPlaces } from "../recent-places";
import { useCurrentLocation } from "../use-current-location";
import { HomePlaceFeed } from "./home-place-feed";
import { PlaceFeedScreen } from "./place-feed-screen";
import styles from "./home.module.css";

const mobileQuery = "(max-width: 767px)";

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
  const feed = useFollowingReviewFeed();
  const location = useCurrentLocation();
  const mobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, isMobileOnServer);
  const [selected, setSelected] = useState<string>();
  const mapHeading = useRef<HTMLHeadingElement>(null);
  const records = feed.data?.items ?? [];
  const places = recentPlaces(records, Date.now()).map(({ place }) => place);
  const place = placeFeedId
    ? records.find(({ place }) => place.id === placeFeedId)?.place
    : places.find(({ id }) => id === selected);
  const activeId = placeFeedId ?? place?.id;

  function openPlaceFeed(id: string) {
    if (!mobile && !placeFeedId) {
      setSelected(id);
      return;
    }

    setSelected(undefined);
    onOpenPlaceFeed(id);
  }

  function closePlaceFeed() {
    setSelected(undefined);
    onClosePlaceFeed();
    if (!mobile) mapHeading.current?.focus({ preventScroll: true });
  }

  const unavailable = feed.isPending ? (
    <Loading text="장소 피드를 불러오는 중…" />
  ) : feed.isError ? (
    <div className={styles.feedback} role="alert">
      <span>장소 피드를 불러오지 못했어요.</span>
      <button type="button" className="text-link" disabled={feed.isFetching} onClick={() => void feed.refetch()}>
        다시 시도
      </button>
    </div>
  ) : (
    <p className={styles.feedback}>이 장소에서 볼 수 있는 지인 기록이 없어요.</p>
  );

  return (
    <>
      <section className={styles.homeMap} aria-labelledby="home-map-heading">
        <header className={styles.mapHeading}>
          <h1 id="home-map-heading" ref={mapHeading} tabIndex={-1}>지인의 새 장소</h1>
          <span>최근 {RECENT_DAYS}일</span>
        </header>
        <div className={styles.mapStage}>
          <div className={styles.mapFrame}>
            <MapCanvas
              places={places}
              selected={place?.id}
              onSelect={({ id }) => openPlaceFeed(id)}
              markerBadge="NEW"
              currentLocation={{
                position: location.position,
                locating: location.status === "pending",
                onLocate: location.locate,
              }}
            />
          </div>
          {!mobile && activeId && (
            <aside className={styles.feedOverlay} aria-label="선택한 장소 피드">
              {place ? (
                <HomePlaceFeed key={place.id} place={place} onClose={closePlaceFeed} />
              ) : (
                <>
                  <button type="button" className={`icon-button ${styles.closeOverlay}`} aria-label="장소 피드 닫기" onClick={closePlaceFeed}>
                    <X size={19} />
                  </button>
                  {unavailable}
                </>
              )}
            </aside>
          )}
        </div>
        {feed.isError ? (
          <div className={styles.feedback} role="alert">
            <span>지인의 장소 기록을 불러오지 못했어요.</span>
            <button type="button" className="text-link" disabled={feed.isFetching} onClick={() => void feed.refetch()}>
              다시 시도
            </button>
          </div>
        ) : feed.isPending ? (
          <p className={styles.feedback} role="status">지인의 장소 기록을 불러오는 중…</p>
        ) : places.length === 0 ? (
          <p className={styles.feedback} role="status">최근 {RECENT_DAYS}일 동안 지인이 남긴 새 기록이 없어요.</p>
        ) : null}
        {location.status === "denied" && (
          <p className={styles.feedback} role="status">브라우저에서 위치 접근을 허용하면 현재 위치를 볼 수 있어요.</p>
        )}
        {location.status === "unavailable" && (
          <p className={styles.feedback} role="status">현재 위치를 확인하지 못했어요.</p>
        )}
      </section>
      {mobile && activeId && (
        <PlaceFeedScreen key={activeId} onBack={closePlaceFeed}>
          {place ? <HomePlaceFeed place={place} /> : unavailable}
        </PlaceFeedScreen>
      )}
    </>
  );
}
