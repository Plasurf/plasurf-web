"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, Map, Search } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { EmptyState, Loading, PlaceCard } from "./ui";
import { MapCanvas } from "./map-canvas";

export function ProfilePlaces({
  view,
  filter,
}: {
  view: "saved" | "recorded";
  filter: string;
}) {
  const { records } = usePlasurf();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [map, setMap] = useState(false);
  const [entries, setEntries] = useState<Schema["MyPlaceRecordEntry"][]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    api
      .records(view)
      .then((page) => {
        if (active) setEntries(page.items);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [view, records]);
  const shown = entries.filter(
    (entry) =>
      (filter === "all" ||
        (filter === "private"
          ? entry.record.visibility === "private"
          : filter === "unset"
            ? !entry.record.visitStatus
            : entry.record.visitStatus === filter)) &&
      entry.place.name.includes(query.trim()),
  );
  return (
    <>
      <div className="profile-collection-tools">
        <span className="profile-result-count" aria-live="polite">
          {view === "recorded" ? "리뷰·메모·방문 기록" : ""}
          {!busy && ` ${shown.length}곳`}
        </span>
        <label className="profile-place-search">
          <Search size={16} />
          <input
            aria-label="프로필의 장소 이름 검색"
            placeholder="장소 찾기"
            value={query}
            maxLength={200}
            onChange={(e) => setQuery(e.target.value)}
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
            entries.length
              ? "조건에 맞는 장소가 없어요"
              : view === "saved"
                ? "아직 저장한 장소가 없어요"
                : "아직 남긴 기록이 없어요"
          }
          description={
            entries.length
              ? "다른 조건이나 장소 이름으로 찾아보세요."
              : view === "saved"
                ? "마음에 드는 장소의 북마크를 눌러 모아보세요."
                : "장소에 남긴 리뷰, 메모와 방문 표시가 여기에 모여요."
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
            places={shown.map((e) => e.place)}
            onSelect={(place) => router.push(`/places/${place.id}`)}
          />
        </div>
      ) : (
        <div className="place-grid ig-gallery">
          {shown.map((entry) => (
            <PlaceCard key={entry.place.id} place={entry.place} />
          ))}
        </div>
      )}
    </>
  );
}
