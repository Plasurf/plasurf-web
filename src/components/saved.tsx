"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bookmark, Check, Flag, LayoutGrid, Map, Search } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { EmptyState, Loading, PlaceCard } from "./ui";
import { MapCanvas } from "./map-canvas";

export function SavedPlaces() {
  const params = useSearchParams();
  const { records } = usePlasurf();
  const [view, setView] = useState<"saved" | "recorded">(
    params.get("view") === "recorded" ? "recorded" : "saved",
  );
  const [filter, setFilter] = useState("all");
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
    (e) =>
      (filter === "all" ||
        (filter === "unset"
          ? !e.record.visitStatus
          : e.record.visitStatus === filter)) &&
      e.place.name.includes(query.trim()),
  );
  const savedCount = Object.values(records).filter((r) => r.saved).length;
  const visitedCount = Object.values(records).filter(
    (r) => r.saved && r.visitStatus === "visited",
  ).length;
  return (
    <div>
      <div className="page-heading">
        <div>
          <span className="eyebrow">A COLLECTION OF YOUR TASTE</span>
          <h1>
            내 장소<span className="heading-dot">.</span>
          </h1>
          <p>다시 가고 싶은 곳, 오래 기억하고 싶은 순간.</p>
        </div>
        <Link className="button secondary" href="/">
          <Search size={17} />
          새로운 장소 찾기
        </Link>
      </div>
      <div className="saved-summary">
        <div>
          <span className="summary-icon">
            <Bookmark size={22} />
          </span>
          <span>
            <small>차곡차곡 모은 장소</small>
            <strong>
              {savedCount}
              <em>곳</em>
            </strong>
          </span>
        </div>
        <div>
          <span className="summary-icon yellow">
            <Flag size={22} />
          </span>
          <span>
            <small>다음에 가고 싶은 곳</small>
            <strong>
              {
                Object.values(records).filter(
                  (r) => r.saved && r.visitStatus === "wantToGo",
                ).length
              }
              <em>곳</em>
            </strong>
          </span>
        </div>
        <div>
          <span className="summary-icon green">
            <Check size={22} />
          </span>
          <span>
            <small>다녀온 장소</small>
            <strong>
              {visitedCount}
              <em>곳</em>
            </strong>
          </span>
        </div>
        <span className="summary-doodle" aria-hidden="true">
          ✳
        </span>
      </div>
      <div className="tab-bar">
        <div role="tablist" aria-label="내 장소 목록">
          <button
            role="tab"
            aria-selected={view === "saved"}
            className={view === "saved" ? "active" : ""}
            onClick={() => setView("saved")}
          >
            저장한 장소 <span>{savedCount}</span>
          </button>
          <button
            role="tab"
            aria-selected={view === "recorded"}
            className={view === "recorded" ? "active" : ""}
            onClick={() => setView("recorded")}
          >
            기록이 있는 장소{" "}
            <span>
              {
                Object.values(records).filter(
                  (r) => r.memo || r.visitStatus || r.representativeRecord,
                ).length
              }
            </span>
          </button>
        </div>
        <div className="view-switch">
          <button
            aria-label="목록으로 보기"
            aria-pressed={!map}
            className={!map ? "active" : ""}
            onClick={() => setMap(false)}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            aria-label="지도로 보기"
            aria-pressed={map}
            className={map ? "active" : ""}
            onClick={() => setMap(true)}
          >
            <Map size={18} />
          </button>
        </div>
      </div>
      <div className="list-toolbar">
        <div className="category-chips">
          {[
            ["all", "전체"],
            ["wantToGo", "가고 싶어요"],
            ["visited", "다녀왔어요"],
            ["unset", "미설정"],
          ].map(([key, label]) => (
            <button
              className={`chip ${filter === key ? "selected" : ""}`}
              key={key}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="inline-search">
          <Search size={17} />
          <input
            aria-label="내 장소 이름 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="내 장소에서 찾기"
          />
        </label>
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
                ? "첫 번째 취향을 모아 볼까요?"
                : "아직 남긴 기록이 없어요"
          }
          description={
            view === "saved"
              ? "마음에 드는 장소의 북마크를 눌러 내 장소로 남겨 보세요."
              : "장소 상세에서 메모, 방문 상태, 대표 기록을 남길 수 있어요."
          }
          action={
            <Link href="/" className="button">
              장소 둘러보기
            </Link>
          }
        />
      ) : map ? (
        <div className="saved-map">
          <MapCanvas
            places={shown.map((e) => e.place)}
            onSelect={(p) => window.location.assign(`/places/${p.id}`)}
          />
        </div>
      ) : (
        <div className="place-grid saved-grid">
          {shown.map((e) => (
            <PlaceCard key={e.place.id} place={e.place} compact />
          ))}
        </div>
      )}
      <p className="collection-endnote">취향은 작은 발견에서 시작돼요.</p>
    </div>
  );
}
