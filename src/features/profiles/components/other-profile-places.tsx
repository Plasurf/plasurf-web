"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, LayoutGrid, Map, Search } from "lucide-react";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { useProfileRecord } from "@/features/profiles/queries";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import { ReviewViewer } from "@/features/reviews/components/review-viewer";
import { isDataError } from "@/lib/data/errors";
import { MAX_PLACE_QUERY } from "@/lib/data/places";
import type { ProfileView, SavedPlace } from "@/lib/data/types";
import { routes } from "@/shared/routes";
import { EmptyState, LoadError, Loading, Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { ProfilePlaceCard } from "./profile-place-card";

/**
 * Another profile's saved places it lets me see: searched by name, shown as
 * photos or on a map; opening one shows that profile's record of it.
 */
export function OtherProfilePlaces({ person, places }: { person: ProfileView; places: SavedPlace[] }) {
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(false);
  const [selected, setSelected] = useState<SavedPlace>();
  const shown = places.filter((place) => place.name.includes(query.trim()));
  return (
    <>
      <div className="profile-view-tabs">
        <h2 className="other-profile-collection-heading">
          <Bookmark size={15} />
          저장한 장소
        </h2>
      </div>
      <div className="profile-collection-tools">
        <span className="profile-result-count" aria-live="polite">
          {shown.length}곳
        </span>
        <label className="profile-place-search">
          <Search size={16} />
          <input
            aria-label={`${person.username}의 장소 이름 검색`}
            placeholder="장소 찾기"
            value={query}
            maxLength={MAX_PLACE_QUERY}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="profile-view-switch">
          <button
            aria-label="사진으로 보기"
            aria-pressed={!map}
            onClick={() => setMap(false)}
          >
            <LayoutGrid size={19} />
          </button>
          <button
            aria-label="지도로 보기"
            aria-pressed={map}
            onClick={() => setMap(true)}
          >
            <Map size={19} />
          </button>
        </div>
      </div>
      {!shown.length ? (
        <EmptyState
          title={
            query.trim()
              ? "조건에 맞는 장소가 없어요"
              : "공개된 저장 장소가 없어요"
          }
          description={
            query.trim()
              ? "다른 장소 이름으로 찾아보세요."
              : "이 프로필이 공개한 장소가 여기에 모여요."
          }
        />
      ) : map ? (
        <div className="profile-places-map">
          <MapCanvas places={shown} onSelect={setSelected} />
        </div>
      ) : (
        <div className="place-grid place-gallery">
          {shown.map((place) => (
            <PublicProfilePlaceCard
              key={place.id}
              place={place}
              profileId={person.id}
              onOpen={() => setSelected(place)}
              openLabel={`${place.name}, ${person.nickname ?? person.username}의 기록 보기`}
            />
          ))}
        </div>
      )}
      {selected && (
        <PublicPlaceRecord
          key={selected.id}
          profile={person}
          place={selected}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  );
}

function PublicProfilePlaceCard({
  place,
  profileId,
  onOpen,
  openLabel,
}: {
  place: SavedPlace;
  profileId: string;
  onOpen: () => void;
  openLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: "160px" });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const query = useProfileRecord(profileId, visible ? place.id : "");
  const failed =
    query.isError &&
    !isDataError(query.error, "notFound");
  return (
    <div ref={ref} className="profile-card-slot"><ProfilePlaceCard
      place={place}
      iconCode={place.effectiveIconCode}
      review={query.data}
      loading={query.isPending}
      onRetry={failed ? () => void query.refetch() : undefined}
      onOpen={onOpen}
      openLabel={openLabel}
    /></div>
  );
}

function PublicPlaceRecord({
  profile,
  place,
  onClose,
}: {
  profile: ProfileView;
  place: SavedPlace;
  onClose: () => void;
}) {
  const recordQuery = useProfileRecord(profile.id, place.id);
  const [reporting, setReporting] = useState(false);
  const record = recordQuery.data;
  const busy = recordQuery.isPending;
  const error =
    isDataError(recordQuery.error, "notFound")
      ? ""
      : (recordQuery.error?.message ?? "");
  if (!busy && record)
    return reporting ? (
      <ReportDialog
        target={{ kind: "review", reviewId: record.id }}
        version={record.version}
        subject={`@${profile.username}님의 ${place.name} 리뷰`}
        onClose={() => setReporting(false)}
      />
    ) : (
      <ReviewViewer
        review={record}
        profile={profile}
        placeName={place.name}
        placeHref={routes.place(place.id)}
        onClose={onClose}
        onReport={() => setReporting(true)}
      />
    );
  return (
    <Modal title={place.name} onClose={onClose}>
      {busy ? (
        <Loading text="장소 기록을 불러오는 중…" />
      ) : error ? (
        <LoadError className="follow-suggestion-feedback" message={error} retrying={recordQuery.isFetching} onRetry={() => void recordQuery.refetch()} />
      ) : (
        <div className="public-place-empty">
          <PlaceImage src={place.photo?.url} alt={place.name} />
          <p>공개된 기록이 없어요.</p>
        </div>
      )}
      <div className="modal-actions">
        <Link
          href={routes.place(place.id)}
          className="button secondary"
          onClick={onClose}
        >
          장소 정보 보기
        </Link>
      </div>
    </Modal>
  );
}
