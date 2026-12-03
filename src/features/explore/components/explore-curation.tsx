"use client";

import { useAccountId } from "@/features/auth/queries";
import { GuestLoginLink } from "@/shared/layout/guest-shell";
import { useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Map } from "lucide-react";
import { useDiscoveryPlaces } from "@/features/feed/queries";
import { useMyRecordIndex } from "@/features/places/hooks";
import type { Schema } from "@/lib/api/types";
import { EmptyState, Loading, TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { buildCollections, buildTypeShelves, placesOfType, type CollectionId } from "../curation";
import { ExplorePlaceCard } from "./explore-place-card";
import cardStyles from "./explore-place-card.module.css";
import styles from "./explore.module.css";

const ROW_LIMIT = 6;

function useCuration() {
  const discovery = useDiscoveryPlaces();
  const records = useMyRecordIndex();
  const places = useMemo(() => discovery.data ?? [], [discovery.data]);
  const savedIds = useMemo(
    () => new Set(Object.values(records).filter((r) => r.saved).map((r) => r.placeId)),
    [records],
  );
  const guest = !useAccountId();
  const collections = useMemo(() => buildCollections(places, savedIds, guest), [places, savedIds, guest]);
  return { discovery, places, collections, guest };
}

export function ExploreCuration({ types }: { types: Schema["PlaceType"][] }) {
  const { discovery, places, collections, guest } = useCuration();
  const shelves = buildTypeShelves(places, types);

  if (discovery.isPending) return <Loading />;
  if (discovery.error)
    return (
      <EmptyState
        title="추천 장소를 불러오지 못했어요"
        description={discovery.error.message}
        action={
          <button className="button" onClick={() => void discovery.refetch()}>
            다시 시도
          </button>
        }
      />
    );
  if (!places.length)
    return (
      <EmptyState
        title="추천할 장소를 준비하고 있어요"
        description="장소 이름으로 검색하거나 지도에서 지인이 모은 곳을 찾아보세요."
        action={
          <Link href="/?view=map" className="button secondary">
            지도에서 찾기
          </Link>
        }
      />
    );

  return (
    <div className={styles.curation}>
      {collections.map((collection) => (
        <section key={collection.id} className={styles.section} aria-labelledby={`collection-${collection.id}`}>
          <header className={styles.sectionHeader}>
            <div>
              <h2 id={`collection-${collection.id}`}>{collection.title}</h2>
              <p>{collection.description}</p>
            </div>
            {collection.places.length > 3 && (
              <Link href={`/explore?collection=${collection.id}`} className={styles.more}>
                모두 보기 <ChevronRight size={15} aria-hidden="true" />
              </Link>
            )}
          </header>
          <div className={styles.row}>
            {collection.places.slice(0, ROW_LIMIT).map((place) => (
              <ExplorePlaceCard key={place.id} place={place} />
            ))}
          </div>
        </section>
      ))}
      {shelves.length > 0 && (
        <section className={styles.section} aria-labelledby="collection-types">
          <header className={styles.sectionHeader}>
            <div>
              <h2 id="collection-types">유형별로 둘러보기</h2>
              <p>오늘 가고 싶은 분위기부터 골라 보세요</p>
            </div>
          </header>
          <div className={styles.shelves}>
            {shelves.map((shelf) => (
              <Link key={shelf.type.code} href={`/explore?type=${shelf.type.code}`} className={styles.shelf}>
                <PlaceImage src={shelf.cover} className={styles.shelfPhoto} loading="lazy" />
                <span className={styles.shelfLabel}>
                  <TypeIcon type={shelf.type.iconCode} size={15} />
                  {shelf.type.name}
                  <small>{shelf.count}곳</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {guest ? (
        // The home map is about people I follow: it needs an account.
        <GuestLoginLink className={styles.mapPrompt} label="로그인하고 지인의 장소 보기">
          <Map size={20} aria-hidden="true" />
          <span>
            <strong>지인이 모은 장소가 궁금한가요?</strong>
            <small>로그인하면 홈 지도에서 주변의 지인 장소와 새 기록을 볼 수 있어요</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </GuestLoginLink>
      ) : (
        <Link href="/?view=map" className={styles.mapPrompt}>
          <Map size={20} aria-hidden="true" />
          <span>
            <strong>내 주변에서 찾고 있나요?</strong>
            <small>홈 지도에서 주변의 지인 장소와 새 기록, 인기 장소를 볼 수 있어요</small>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function ExploreCollection({
  collection: id,
  type,
}: {
  collection?: CollectionId;
  type?: Schema["PlaceType"];
}) {
  const { discovery, places, collections } = useCuration();
  const collection = collections.find((c) => c.id === id);
  const title = type ? type.name : collection?.title ?? "추천 장소";
  const shown = type ? placesOfType(places, type.code) : collection?.places ?? [];

  return (
    <section aria-labelledby="explore-collection-heading">
      <Link href="/explore" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" />
        둘러보기
      </Link>
      <div className={styles.resultsHeader}>
        <h2 id="explore-collection-heading">
          {title} {!discovery.isPending && <span>{shown.length}곳</span>}
        </h2>
      </div>
      {discovery.isPending ? (
        <Loading />
      ) : shown.length ? (
        <div className={cardStyles.grid}>
          {shown.map((place) => (
            <ExplorePlaceCard key={place.id} place={place} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="아직 보여드릴 장소가 없어요"
          description="다른 모음을 둘러보거나 장소 이름으로 검색해 보세요."
        />
      )}
    </section>
  );
}
