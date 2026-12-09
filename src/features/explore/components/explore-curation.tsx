"use client";

import { useAccountId } from "@/features/auth/queries";
import { GuestLoginLink } from "@/shared/layout/guest-shell";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Map, UsersRound } from "lucide-react";
import { useDiscoveryPlaces } from "@/features/feed/queries";
import { usePlacesInCategory } from "@/features/places/queries";
import type { Category } from "@/lib/data/types";
import { EmptyState, Loading, TypeIcon } from "@/shared/ui/components";
import { recommendationCopy, type CollectionId } from "../curation";
import { ExplorePlaceCard } from "./explore-place-card";
import cardStyles from "./explore-place-card.module.css";
import styles from "./explore.module.css";

const ROW_LIMIT = 6;

export function ExploreCuration({ types }: { types: Category[] }) {
  const discovery = useDiscoveryPlaces();
  const guest = !useAccountId();
  const recommended = discovery.data ?? [];
  const copy = recommendationCopy(guest);

  return (
    <div className={styles.curation}>
      {/* The recommendation row only when there is something to recommend. */}
      {discovery.isPending ? (
        <Loading />
      ) : discovery.error ? (
        <p className="field-error" role="alert">
          추천 장소를 불러오지 못했어요. {discovery.error.message}{" "}
          <button type="button" className="text-link" onClick={() => void discovery.refetch()}>다시 시도</button>
        </p>
      ) : recommended.length > 0 && (
        <section className={styles.section} aria-labelledby="collection-recommended">
          <header className={styles.sectionHeader}>
            <div>
              <h2 id="collection-recommended">{copy.title}</h2>
              <p>{copy.description}</p>
            </div>
            {recommended.length > 3 && (
              <Link href="/explore?collection=recommended" className={styles.more}>
                모두 보기 <ChevronRight size={15} aria-hidden="true" />
              </Link>
            )}
          </header>
          <div className={styles.row}>
            {recommended.slice(0, ROW_LIMIT).map((place) => (
              <ExplorePlaceCard key={place.id} place={place} />
            ))}
          </div>
        </section>
      )}
      {types.length > 0 && (
        <section className={styles.section} aria-labelledby="collection-types">
          <header className={styles.sectionHeader}>
            <div>
              <h2 id="collection-types">유형별로 둘러보기</h2>
              <p>오늘 가고 싶은 분위기부터 골라 보세요</p>
            </div>
          </header>
          <div className={styles.categories}>
            {types.map((type) => (
              <Link key={type.code} href={`/explore?type=${type.code}`} className={styles.category}>
                <span className={styles.categoryIcon}><TypeIcon type={type.iconCode} size={17} /></span>
                {type.name}
              </Link>
            ))}
          </div>
        </section>
      )}
      {guest ? (
        // Friends' places are a member's view.
        <GuestLoginLink className={styles.mapPrompt} label="로그인하고 지인의 장소 보기">
          <Map size={20} aria-hidden="true" />
          <span>
            <strong>지인이 모은 장소가 궁금한가요?</strong>
            <small>로그인하면 홈 지도에서 주변의 지인 장소와 새 기록을 볼 수 있어요</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </GuestLoginLink>
      ) : (
        // Friends' saves are the home map's (scope=following), with the places I saved kept.
        <Link href="/?view=map" className={styles.mapPrompt}>
          <UsersRound size={20} aria-hidden="true" />
          <span>
            <strong>지인이 저장한 곳</strong>
            <small>홈 지도에서 팔로우한 사람들이 모은 장소를 지역별로 볼 수 있어요</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function ExploreCollection({
  collection,
  type,
}: {
  collection?: CollectionId;
  type?: Category;
}) {
  const guest = !useAccountId();
  const discovery = useDiscoveryPlaces();
  const inType = usePlacesInCategory(collection ? undefined : type?.code);
  const query = type && !collection ? inType : discovery;
  const shown = (type && !collection ? inType.data : discovery.data) ?? [];
  const title = type && !collection ? type.name : recommendationCopy(guest).title;

  return (
    <section aria-labelledby="explore-collection-heading">
      <Link href="/explore" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" />
        둘러보기
      </Link>
      <div className={styles.resultsHeader}>
        <h2 id="explore-collection-heading">
          {title} {!query.isPending && !(type && inType.hasNextPage) && <span>{shown.length}곳</span>}
        </h2>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <EmptyState
          title="장소를 불러오지 못했어요"
          description={query.error.message}
          action={<button className="button" onClick={() => void query.refetch()}>다시 시도</button>}
        />
      ) : shown.length ? (
        <>
          <div className={cardStyles.grid}>
            {shown.map((place) => (
              <ExplorePlaceCard key={place.id} place={place} />
            ))}
          </div>
          {type && !collection && inType.hasNextPage && (
            <button type="button" className={`button secondary ${styles.loadMore}`} disabled={inType.isFetchingNextPage} onClick={() => void inType.fetchNextPage()}>
              {inType.isFetchingNextPage ? "불러오는 중…" : "더 보기"}
            </button>
          )}
        </>
      ) : (
        <EmptyState
          title="아직 보여드릴 장소가 없어요"
          description="다른 유형을 둘러보거나 장소 이름으로 검색해 보세요."
        />
      )}
    </section>
  );
}
