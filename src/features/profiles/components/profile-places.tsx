"use client";

import { MAX_PLACE_QUERY } from "@/lib/data/places";
import type { MyPlaceEntry } from "@/lib/data/types";
import { useState } from "react";
import Link from "next/link";
import { LayoutGrid, Map, Search } from "lucide-react";
import { EmptyState, Loading } from "@/shared/ui/components";
import { MapCanvas } from "@/features/places/components/map-canvas";
import { ProfilePlaceCard } from "./profile-place-card";
import { OwnPlaceRecord } from "./own-place-record";
import { filterProfileEntries, type ProfileFilter } from "../collection";

export function ProfilePlaces({
  entries,
  busy,
  error,
  filter,
  query,
  onQueryChange,
}: {
  entries: MyPlaceEntry[];
  busy: boolean;
  error: string;
  filter: ProfileFilter;
  query: string;
  onQueryChange: (query: string) => void;
}) {
  const [map, setMap] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const selected = entries.find((entry) => entry.place.id === selectedId);
  const shown = filterProfileEntries(entries, filter, query);
  return (
    <>
      <div className="profile-collection-tools">
        <span className="profile-result-count" aria-live="polite">
          {!busy && ` ${shown.length}곳`}
        </span>
        <label className="profile-place-search">
          <Search size={16} />
          <input
            aria-label="프로필의 장소 이름 검색"
            placeholder="장소 찾기"
            value={query}
            maxLength={MAX_PLACE_QUERY}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </label>
        <div className="profile-view-switch">
          <button
            type="button"
            aria-label="사진으로 보기"
            aria-pressed={!map}
            onClick={() => setMap(false)}
          >
            <LayoutGrid size={19} />
          </button>
          <button
            type="button"
            aria-label="지도로 보기"
            aria-pressed={map}
            onClick={() => setMap(true)}
          >
            <Map size={19} />
          </button>
        </div>
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <EmptyState title="목록을 불러오지 못했어요" description={error} />
      ) : !shown.length ? (
        <EmptyState
          title={
            query.trim()
              ? "조건에 맞는 장소가 없어요"
              : filter === "saved"
                ? "아직 저장한 장소가 없어요"
                : filter === "recorded"
                  ? "아직 남긴 기록이 없어요"
                  : entries.length
                    ? "조건에 맞는 장소가 없어요"
                    : "아직 모아둔 장소가 없어요"
          }
          description={
            entries.length || query.trim()
              ? "다른 조건이나 장소 이름으로 찾아보세요."
              : "저장한 장소와 남긴 리뷰·메모·방문 표시가 여기에 모여요."
          }
          action={
            <Link href="/explore" className="text-link">
              장소 둘러보기
            </Link>
          }
        />
      ) : map ? (
        <div className="profile-places-map">
          <MapCanvas
            places={shown.map((e) => ({ ...e.place, effectiveIconCode: e.record.savedPlaceIconCode ?? undefined, savedByMe: e.record.saved }))}
            onSelect={(place) => setSelectedId(place.id)}
          />
        </div>
      ) : (
        <div className="place-grid place-gallery">
          {shown.map((entry) => (
            <ProfilePlaceCard
              key={entry.place.id}
              place={entry.place}
              iconCode={entry.record.savedPlaceIconCode}
              review={entry.record.representativeRecord}
              privateRecord={entry.record}
              onOpen={() => setSelectedId(entry.place.id)}
              openLabel={`${entry.place.name} 내 기록 보기`}
            />
          ))}
        </div>
      )}
      {selected && (
        <OwnPlaceRecord
          key={selected.place.id}
          entry={selected}
          onClose={() => setSelectedId(undefined)}
        />
      )}
    </>
  );
}
