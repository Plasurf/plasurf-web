"use client";

import { routes } from "@/shared/routes";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { nearbyMapHref } from "@/features/home/map-places";
import { ChevronRight, X } from "lucide-react";
import { useFollowingRecords, usePlaceSavers } from "@/features/places/queries";
import { ProfileListPerson } from "@/features/profiles/components/profile-list-person";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";
import type { Place, ProfileRef } from "@/lib/data/types";
import { Loading, MoreButton, LoadError } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { SaveButton } from "@/features/places/components/save-button";
import styles from "./home.module.css";
import { placeAddressLine } from "@/features/places/location";
import { PlaceFeedEntries, PlaceFeedPosts } from "./place-feed-entries";
import entryStyles from "./place-feed-entries.module.css";
import { TabList, tabId, tabPanelId } from "@/shared/ui/tabs";

/** The place feed's tabs: following members' records, or the place's posts. */
export type PlaceFeedTab = "records" | "posts";
const TABS: { key: PlaceFeedTab; label: string }[] = [
  { key: "records", label: "지인의 기록" },
  { key: "posts", label: "게시글" },
];

export function HomePlaceFeed({
  place,
  recent = false,
  tab = "records",
  onTabChange,
  onClose,
}: {
  place: Place;
  /** The place got a following review recently (a NEW pin). */
  recent?: boolean;
  tab?: PlaceFeedTab;
  onTabChange: (tab: PlaceFeedTab) => void;
  onClose?: () => void;
}) {
  const inPane = !!onClose;
  const panel = useRef<HTMLElement>(null);
  const query = useFollowingRecords(place.id);
  const [author, setAuthor] = useState<ProfileRef>();
  const reviews = [...query.items].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  useEffect(() => {
    if (inPane) panel.current?.focus({ preventScroll: true });
  }, [inPane]);

  return (
    <section
      className={inPane ? styles.placeFeed : styles.screenFeed}
      ref={panel}
      tabIndex={inPane ? -1 : undefined}
      aria-labelledby="home-place-name"
    >
      <header className={styles.placeSummary}>
        <div className={styles.placePhoto}>
          <PlaceImage src={place.photo?.url} />
        </div>
        <div className={styles.placeInfo}>
          <span>
            {recent && <em className={styles.newTag}>NEW</em>}
            {place.primaryType.name}
          </span>
          <h2 id="home-place-name">
            <Link href={routes.place(place.id)} className={styles.placeLink}>
              {place.name}
              <ChevronRight size={17} aria-hidden="true" />
            </Link>
          </h2>
          {placeAddressLine(place) && <p>{placeAddressLine(place)}</p>}
          <Link
            href={nearbyMapHref(place.position)}
            className={`text-link ${styles.nearbyLink}`}
          >
            이 근처 더 찾아보기
            <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <div className={styles.placeActions}>
          {/* The place's own action, once: the cards below are all about it. */}
          <SaveButton id={place.id} savedByMe={place.savedByMe} />
          {onClose && (
            <button type="button" className="icon-button" aria-label="장소 피드 닫기" onClick={onClose}>
              <X size={19} />
            </button>
          )}
        </div>
      </header>
      <TabList
        label="장소 피드 보기"
        idPrefix="place-feed"
        tabs={TABS}
        selected={tab}
        onSelect={onTabChange}
        className={`place-tabs ${styles.feedTabs}`}
      />
      <div
        className={styles.feedBody}
        role="tabpanel"
        id={tabPanelId("place-feed", tab)}
        aria-labelledby={tabId("place-feed", tab)}
      >
        {tab === "posts" ? (
          <PlaceFeedPosts placeId={place.id} placeName={place.name} onAuthor={setAuthor} />
        ) : query.isError ? (
          <LoadError className={styles.feedback} message="이 장소의 기록을 불러오지 못했어요." retrying={query.isFetching} onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <Loading text="장소 기록을 불러오는 중…" />
        ) : reviews.length ? (
          <>
            <div className={entryStyles.heading}>
              <span>지인 리뷰 {reviews.length}개 · 최신순</span>
            </div>
            <PlaceFeedEntries items={reviews.map((review) => ({ kind: "review", review }))} placeName={place.name} onAuthor={setAuthor} />
            <MoreButton query={query} className={`text-link ${entryStyles.moreList}`} />
          </>
        ) : (
          <PlaceSavers placeId={place.id} onPerson={setAuthor} />
        )}
      </div>
      {author && <ProfilePreview profile={author} onClose={() => setAuthor(undefined)} />}
    </section>
  );
}

// Saved-only places have no following review yet: show who saved them instead.
function PlaceSavers({
  placeId,
  onPerson,
}: {
  placeId: string;
  onPerson: (profile: ProfileRef) => void;
}) {
  const savers = usePlaceSavers(placeId);
  const people = savers.items;
  if (savers.isPending) return <Loading text="저장한 지인을 불러오는 중…" />;
  if (!people.length)
    return <p className={styles.feedback}>이 장소에 남은 지인의 기록이 없어요.</p>;
  return (
    <div className={styles.savers}>
      <p className={styles.feedback}>아직 리뷰는 없지만 지인 {people.length}명이 저장했어요.</p>
      <ul>
        {people.map((profile, index) => (
          <li key={profile.id}>
            {/* Savers are people I follow, never me. */}
            <ProfileListPerson profile={profile} index={index} own={false} onOpen={() => onPerson(profile)} onNavigate={() => {}} />
          </li>
        ))}
      </ul>
      {savers.hasNextPage && (
        <button
          type="button"
          className="text-link"
          disabled={savers.isFetchingNextPage}
          onClick={() => void savers.fetchNextPage()}
        >
          더 보기
        </button>
      )}
    </div>
  );
}
