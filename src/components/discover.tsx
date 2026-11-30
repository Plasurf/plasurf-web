"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bookmark,
  ChevronRight,
  Coffee,
  Compass,
  Map,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { Place } from "@/lib/api/types";
import { places, types } from "@/lib/mock/data";
import { usePlasurf } from "./provider";
import { Avatar, EmptyState, Loading, PlaceCard, TypeIcon } from "./ui";

export function Discover() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.get("q")?.trim() ?? "";
  const { profile } = usePlasurf();
  const [category, setCategory] = useState("all");
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(query);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    setDraft(query);
    setCategory("all");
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
      .then((page) => {
        if (active) setResults(page.items);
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
    <div className="discover-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR NEXT FAVORITE PLACE</span>
          <h1>{query ? "장소 검색" : "오늘의 작은 발견"}</h1>
          <p>
            {query
              ? "찾고 있는 장소를 내 취향으로 이어 보세요."
              : "익숙한 동네에도, 아직 모르는 취향이 있어요."}
          </p>
        </div>
        <span className="greeting">
          <span className="hello-spark">✳</span>반가워요,{" "}
          {profile?.nickname || profile?.username}님
        </span>
      </div>
      {!query && (
        <section className="discovery-hero">
          <div className="hero-copy">
            <span className="hero-label">
              <Sparkles size={15} /> A PLACE FOR YOUR PACE
            </span>
            <h2>
              마음이 머무는 곳,
              <br />
              <span>하나쯤 있나요?</span>
            </h2>
            <p>
              취향이 닿는 공간을 발견하고
              <br />
              다음에 가고 싶은 곳으로 남겨 보세요.
            </p>
            <button
              className="button"
              onClick={() => {
                setCategory("cafe");
                document
                  .getElementById("discover-places")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              <Coffee size={18} />
              오늘은 커피 한 잔
            </button>
            <div className="hero-doodle" aria-hidden="true">
              ✳
            </div>
          </div>
          <div className="hero-photo">
            <img
              src="/images/cafe-1.jpg"
              alt="햇살과 식물이 가득한 카페 공간"
            />
            <div className="hero-photo-caption">
              <span>
                <Map size={14} />
                서울, 성수
              </span>
              <strong>골목 끝에서 만난 나의 취향</strong>
            </div>
            <span className="hero-sticker">
              good places,
              <br />
              <b>good days.</b>
            </span>
          </div>
        </section>
      )}
      {query && (
        <form
          className="search-page-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim())
              router.push(`/?q=${encodeURIComponent(draft.trim())}`);
          }}
        >
          <Search size={22} />
          <input
            aria-label="검색할 장소 이름"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={200}
            placeholder="장소 이름을 검색해 보세요"
          />
          <button
            type="button"
            className="icon-button"
            aria-label="검색어 지우기"
            onClick={() => {
              setDraft("");
              router.push("/");
            }}
          >
            <X size={18} />
          </button>
          <button className="button" type="submit">
            검색
          </button>
        </form>
      )}
      <section id="discover-places" className="places-section">
        <div className="section-heading">
          <div>
            <h2>
              {query ? `‘${query}’ 검색 결과` : "발걸음이 향하는 곳"}
              {!busy && <span className="inline-count">{shown.length}</span>}
            </h2>
            {!query && <p>잠깐의 여유가 필요할 때, 성수에서 만나요.</p>}
          </div>
          <Link
            href={query ? `/map?q=${encodeURIComponent(query)}` : "/map"}
            className="text-link"
          >
            <Map size={16} />
            지도에서 보기
          </Link>
        </div>
        <div className="category-chips" aria-label="장소 유형 필터">
          <button
            className={`chip ${category === "all" ? "selected" : ""}`}
            onClick={() => setCategory("all")}
          >
            <Compass size={17} />
            전체
          </button>
          {types.map((t) => (
            <button
              key={t.code}
              className={`chip ${category === t.code ? "selected" : ""}`}
              onClick={() => setCategory(t.code)}
            >
              <TypeIcon type={t.code} size={17} />
              {t.name}
            </button>
          ))}
        </div>
        {busy ? (
          <Loading />
        ) : error ? (
          <EmptyState
            title="검색 결과를 가져오지 못했어요"
            description={error}
            action={
              <button
                className="button secondary"
                onClick={() => setRevision((v) => v + 1)}
              >
                다시 시도
              </button>
            }
          />
        ) : shown.length ? (
          <div className="place-grid">
            {shown.map((p) => (
              <PlaceCard place={p} key={p.id} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="찾는 장소가 아직 없어요"
            description="다른 이름으로 검색해 보세요. ‘오후’, ‘서울’, ‘성수’로 찾아볼 수 있어요."
            action={
              <Link href="/" className="button secondary">
                전체 장소 둘러보기
              </Link>
            }
          />
        )}
      </section>
      {!query && (
        <section className="friend-discovery-banner">
          <div className="stacked-avatars">
            <Avatar name="지윤" />
            <Avatar name="민수" index={1} />
            <Avatar name="수민" index={2} />
          </div>
          <div>
            <span className="eyebrow">BETTER WITH YOUR PEOPLE</span>
            <h3>좋아하는 사람의, 좋아하는 장소.</h3>
            <p>지인의 기록에서 다음 목적지를 발견해 보세요.</p>
          </div>
          <Link href="/feed" className="button secondary">
            지인의 발견 보기
            <ChevronRight size={17} />
          </Link>
          <Bookmark className="banner-watermark" size={120} strokeWidth={0.8} />
        </section>
      )}
    </div>
  );
}
