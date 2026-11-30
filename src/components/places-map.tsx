"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Bookmark,
  ChevronRight,
  MapPin,
  RefreshCw,
  Search,
  UsersRound,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/api/types";
import { usePlasurf } from "./provider";
import { EmptyState, Loading, SaveButton, TypeIcon } from "./ui";
import { MapCanvas } from "./map-canvas";

export function PlacesMap() {
  const params = useSearchParams();
  const query = params.get("q")?.trim() ?? "";
  const { records } = usePlasurf();
  const [view, setView] = useState<"saved" | "following" | "search">(
    query ? "search" : "saved",
  );
  const [items, setItems] = useState<Place[]>([]);
  const [selected, setSelected] = useState<string>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    const promise =
      view === "saved"
        ? api.records("saved").then((p) => p.items.map((e) => e.place))
        : view === "search"
          ? api.search(query).then((p) => p.items)
          : api
              .map({
                view: "following",
                limit: 20,
                bounds: {
                  south: 37.53,
                  north: 37.56,
                  west: 127.03,
                  east: 127.07,
                },
              })
              .then((p) => p.items);
    promise
      .then((p) => {
        if (active) {
          setItems(p);
          setSelected((old) => (p.some((x) => x.id === old) ? old : p[0]?.id));
        }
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
  }, [view, query, records, revision]);
  const active = items.find((p) => p.id === selected);
  return (
    <div className="map-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR TASTE, ON THE MAP</span>
          <h1>취향 따라, 발걸음 따라</h1>
          <p>좋아하는 장소를 하나의 지도에서 만나 보세요.</p>
        </div>
      </div>
      <div className="map-layout">
        <aside className="map-results">
          <div className="map-result-header">
            <div className="map-tabs">
              <button
                onClick={() => setView("saved")}
                className={view === "saved" ? "active" : ""}
              >
                <Bookmark size={16} />내 장소
              </button>
              <button
                onClick={() => setView("following")}
                className={view === "following" ? "active" : ""}
              >
                <UsersRound size={16} />
                지인 장소
              </button>
              {query && (
                <button
                  onClick={() => setView("search")}
                  className={view === "search" ? "active" : ""}
                >
                  <Search size={16} />
                  검색
                </button>
              )}
            </div>
            <p>
              {view === "search"
                ? `‘${query}’ 검색 결과`
                : view === "saved"
                  ? "내가 저장한 장소"
                  : "지인이 저장한 장소"}
              <strong>{items.length}</strong>
            </p>
          </div>
          {busy ? (
            <Loading />
          ) : error ? (
            <EmptyState title="지도를 불러오지 못했어요" description={error} />
          ) : items.length ? (
            <div className="map-result-list">
              {items.map((p) => (
                <button
                  key={p.id}
                  className={`map-result ${selected === p.id ? "selected" : ""}`}
                  onClick={() => setSelected(p.id)}
                >
                  <img src={p.photo?.url} alt="" />
                  <span>
                    <small>
                      <TypeIcon type={p.primaryType.code} size={12} />
                      {p.primaryType.name}
                    </small>
                    <strong>{p.name}</strong>
                    <span>{p.address.replace("서울 ", "")}</span>
                    {records[p.id]?.saved && (
                      <em>
                        <Bookmark size={11} fill="currentColor" />내 장소에
                        저장됨
                      </em>
                    )}
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <EmptyState
              title="아직 표시할 장소가 없어요"
              description="발견하기에서 마음에 드는 장소를 저장해 보세요."
              action={
                <Link className="text-link" href="/">
                  장소 둘러보기
                </Link>
              }
            />
          )}
        </aside>
        <div className="interactive-map">
          <MapCanvas
            places={items}
            selected={selected}
            onSelect={(p) => setSelected(p.id)}
          />
          {view === "following" && (
            <button
              className="area-search button secondary"
              onClick={() => setRevision((r) => r + 1)}
              disabled={busy}
            >
              <RefreshCw size={15} />이 지역 다시 살펴보기
            </button>
          )}
          {active && (
            <div className="map-selected-card">
              <img src={active.photo?.url} alt="" />
              <div>
                <small>{active.primaryType.name}</small>
                <Link href={`/places/${active.id}`}>
                  <strong>{active.name}</strong>
                  <ChevronRight size={18} />
                </Link>
                <span>
                  <MapPin size={12} />
                  {active.address.replace("서울 ", "")}
                </span>
              </div>
              <SaveButton id={active.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
