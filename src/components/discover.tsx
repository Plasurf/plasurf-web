"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/api/types";
import { places, types } from "@/lib/mock/data";
import { EmptyState, Loading, PlaceCard } from "./ui";
import { SocialFeed } from "./social-feed";

export function Discover() {
  const params = useSearchParams();
  return params.get("q")?.trim() ? <ExploreScreen /> : <SocialFeed />;
}

export function ExploreScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q")?.trim() ?? "";
  const type = params.get("type") ?? "all";
  const [category, setCategory] = useState(type);
  const [draft, setDraft] = useState(query);
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setCategory(type);
  }, [type]);
  useEffect(() => {
    setDraft(query);
    if (!query) {
      setResults([]);
      setBusy(false);
      setError("");
      return;
    }
    let active = true;
    setBusy(true);
    setError("");
    api
      .search(query)
      .then((p) => {
        if (active) setResults(p.items);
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
  }, [query, revision]);
  const shown = (query ? results : places).filter(
    (p) => category === "all" || p.primaryType.code === category,
  );
  return (
    <div className="ig-explore">
      <div className="ig-page-title">
        <h1>{query ? `‘${query}’ 검색 결과` : "탐색"}</h1>
        <Link href="/map" className="text-link">
          지도에서 보기
        </Link>
      </div>
      <form
        className="ig-explore-search"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(
            draft.trim()
              ? `/explore?q=${encodeURIComponent(draft.trim())}`
              : "/explore",
          );
        }}
      >
        <Search size={18} />
        <input
          aria-label="검색할 장소 이름"
          placeholder="검색"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
        />
        {draft && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => {
              setDraft("");
              router.push("/explore");
            }}
          >
            <X size={17} />
          </button>
        )}
      </form>
      <div className="ig-explore-categories">
        <button
          onClick={() => setCategory("all")}
          className={category === "all" ? "active" : ""}
        >
          전체
        </button>
        {types.map((t) => (
          <button
            key={t.code}
            onClick={() => setCategory(t.code)}
            className={category === t.code ? "active" : ""}
          >
            {t.name}
          </button>
        ))}
      </div>
      {busy ? (
        <Loading />
      ) : error ? (
        <EmptyState
          title="검색 결과를 불러오지 못했어요"
          description={error}
          action={
            <button
              className="button"
              onClick={() => setRevision((r) => r + 1)}
            >
              다시 시도
            </button>
          }
        />
      ) : shown.length ? (
        <div className="place-grid ig-gallery ig-explore-grid">
          {shown.map((p) => (
            <PlaceCard key={p.id} place={p} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="검색 결과가 없어요"
          description="‘오후’, ‘서울’, ‘성수’ 같은 다른 장소 이름으로 검색해 보세요."
          action={
            <Link className="button secondary" href="/explore">
              전체 장소 보기
            </Link>
          }
        />
      )}
    </div>
  );
}
