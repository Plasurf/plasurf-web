"use client";

import { routes } from "@/shared/routes";
import { BusinessStatusBadge } from "@/features/places/components/business-status";
import { useState } from "react";
import Link from "next/link";
import { CalendarHeart, ChevronRight, Flame, MapPin, MessageSquareText, Newspaper, Star, X } from "lucide-react";
import { SaveButton } from "@/features/places/components/save-button";
import { useMyPlaceRecord, useRecordActions } from "@/features/places/my-records";
import { usePlace, usePlaceSavers, useRepresentativeReview } from "@/features/places/queries";
import type { FeedReview, Place, ProfileRef } from "@/lib/data/types";
import { Avatar, TypeIcon } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { useUIStore } from "@/shared/ui/provider";
import { REASON_BADGE, formatDistance, relativeDays, type MapReason } from "../map-places";
import styles from "./map-place-card.module.css";
import type { PlaceFeedTab } from "./home-place-feed";
import { placeAddressLine } from "@/features/places/location";

const displayName = (profile: ProfileRef) => profile.nickname ?? profile.username;

// A pin's preview: the strongest reason it is on the map comes first, then
// the same place row on every card, then a body and action for that reason.
export function MapPlaceCard({
  place,
  reasons,
  distance,
  now,
  onOpenFeed,
  opensFeed = false,
  onClose,
}: {
  place: Place;
  reasons: MapReason[];
  distance?: number;
  now: number;
  /** NEW cards' 리뷰 보기 (and 피드 보기 with `opensFeed`), with the tab to open on. */
  onOpenFeed: (tab: PlaceFeedTab) => void;
  /**
   * The home map: every card opens the place feed (피드 보기 in place of 장소
   * 보기 where the main button doesn't already); the name still links the page.
   */
  opensFeed?: boolean;
  onClose?: () => void;
}) {
  const counts = useFollowingCounts(place.id);
  // Open on what is there: following members' records, else the place's posts.
  const feedTab: PlaceFeedTab = counts && !counts.reviews && !counts.savedProfiles ? "posts" : "records";
  const [primary, ...others] = reasons;
  // NEW names the review it was chosen for: the card reads that one review.
  const fresh = useRepresentativeReview(primary.kind === "review" ? primary.reviewId : undefined).data;
  const photo = primary.kind === "review" ? fresh?.photos[0]?.url ?? place.photo?.url : place.photo?.url;
  const extraBadges = others.map((reason) => REASON_BADGE[reason.kind]).filter(Boolean);

  return (
    <article className={styles.card} aria-label={`${place.name} 미리보기`} data-reason={primary.kind}>
      <header className={styles.reason}>
        {REASON_BADGE[primary.kind] && <span className={styles.badge}>{REASON_BADGE[primary.kind]}</span>}
        <p><ReasonLine reason={primary} placeId={place.id} now={now} fresh={fresh} /></p>
        {onClose && (
          <button type="button" className={styles.close} aria-label="미리보기 닫기" onClick={onClose}>
            <X size={17} />
          </button>
        )}
      </header>
      <div className={styles.place}>
        <PlaceImage className={styles.photo} src={photo} fallbackSrc={place.photo?.url} />
        <div className={styles.placeText}>
          <Link href={routes.place(place.id)} className={styles.name}>
            {place.name}
          </Link>
          <span className={styles.meta}>
            <TypeIcon type={place.primaryType.iconCode} size={13} />
            {place.primaryType.name}
            {distance !== undefined && <> · {formatDistance(distance)}</>}
            <BusinessStatusBadge status={place.businessStatus} />
            {extraBadges.map((badge) => <em key={badge} className={styles.chip}>{badge}</em>)}
          </span>
        </div>
        {/* Trending and saved cards already save from their main button. */}
        {(primary.kind === "review" || primary.kind === "opened") && <SaveButton id={place.id} savedByMe={place.savedByMe} className={styles.save} />}
      </div>
      <ReasonBody reason={primary} place={place} now={now} fresh={fresh} />
      <footer className={styles.actions}>
        <PrimaryAction reason={primary} place={place} onOpenFeed={() => onOpenFeed(feedTab)} />
        {opensFeed && primary.kind !== "review" ? (
          <button type="button" className={`button secondary ${styles.detail}`} onClick={() => onOpenFeed(feedTab)}>
            <Newspaper size={16} aria-hidden="true" />
            피드 보기
          </button>
        ) : (
          <Link href={routes.place(place.id)} className={`button secondary ${styles.detail}`}>
            장소 보기
          </Link>
        )}
      </footer>
    </article>
  );
}

function ReasonLine({ reason, placeId, now, fresh }: { reason: MapReason; placeId: string; now: number; fresh?: FeedReview }) {
  switch (reason.kind) {
    case "search":
      return <>‘{reason.query}’ 검색 결과</>;
    case "review":
      return fresh ? <>{displayName(fresh.author)} 님이 새 리뷰를 남겼어요</> : <>지인이 새 리뷰를 남겼어요</>;
    case "trending":
      return <>이번 주 {reason.weeklySaves}명이 저장했어요</>;
    case "opened": {
      const [, month, day] = reason.openedOn.split("-").map(Number);
      return <>{month}월 {day}일에 문을 열었어요 · {relativeDays(reason.openedOn, now)}</>;
    }
    case "saved":
      return <SaversLine placeId={placeId} />;
  }
}

/** The place's counts of people I follow (detail viewer), read once a pin is chosen. */
function useFollowingCounts(placeId: string) {
  return usePlace(placeId).data?.following;
}

// The line stays generic until the place's counts arrive.
function SaversLine({ placeId }: { placeId: string }) {
  const count = useFollowingCounts(placeId)?.savedProfiles ?? 0;
  return <>{count ? `지인 ${count}명이 저장했어요` : "지인이 저장한 곳이에요"}</>;
}

function ReasonBody({ reason, place, now, fresh }: { reason: MapReason; place: Place; now: number; fresh?: FeedReview }) {
  if (reason.kind === "search")
    return (
      <div className={styles.body}>
        {placeAddressLine(place) && <p className={styles.address}><MapPin size={13} aria-hidden="true" />{placeAddressLine(place)}</p>}
        {place.savedMemberCount !== null && (
          <p className={styles.muted}>{place.savedMemberCount.toLocaleString("ko-KR")}명이 저장했어요</p>
        )}
      </div>
    );
  if (reason.kind === "review") {
    if (!fresh) return null;
    // The chosen review: author, rating and text. The other reviews open from "리뷰 보기".
    return (
      <div className={styles.body}>
        <div className={styles.reviewMeta}>
          <span className={styles.avatars}>
            <Avatar name={displayName(fresh.author)} photo={fresh.author.photo} index={0} />
          </span>
          {fresh.rating != null && (
            <span className={styles.rating}><Star size={12} fill="currentColor" />{fresh.rating.toFixed(1)}</span>
          )}
          <span className={styles.muted}>{relativeDays(fresh.writtenAt, now)}</span>
        </div>
        {fresh.review && <p className={styles.quote}>{fresh.review}</p>}
      </div>
    );
  }
  if (reason.kind === "trending")
    return (
      <div className={styles.body}>
        <p className={styles.stat}>
          <Flame size={14} aria-hidden="true" />
          이 근처에서 요즘 많이 저장하는 곳이에요
        </p>
        {place.savedByFollowing && <Savers placeId={place.id} compact />}
      </div>
    );
  if (reason.kind === "opened") return <OpenedBody place={place} />;
  return (
    <div className={styles.body}>
      <Savers placeId={place.id} />
    </div>
  );
}

function OpenedBody({ place }: { place: Place }) {
  // The introduction comes with the place's page.
  const description = usePlace(place.id).data?.place.description;
  return (
    <div className={styles.body}>
      {description && <p className={styles.quote}>{description}</p>}
      {place.savedMemberCount !== null && (
        <p className={styles.muted}>벌써 {place.savedMemberCount.toLocaleString("ko-KR")}명이 저장했어요</p>
      )}
    </div>
  );
}

function Savers({ placeId, compact = false }: { placeId: string; compact?: boolean }) {
  const savers = usePlaceSavers(placeId);
  // Names from the first page; how many in all from the place's counts.
  const total = useFollowingCounts(placeId)?.savedProfiles;
  const people = savers.items;
  if (!people.length) return null;
  const names = people.slice(0, 2).map(displayName).join(", ");
  const rest = (total ?? people.length) - Math.min(2, people.length);
  return (
    <div className={styles.reviewMeta}>
      <span className={styles.avatars}>
        {people.slice(0, 3).map((profile, index) => (
          <Avatar key={profile.id} name={displayName(profile)} photo={profile.photo} index={index} />
        ))}
      </span>
      <span className={compact ? styles.muted : undefined}>
        {compact ? "지인 " : ""}{names}{rest > 0 && ` 외 ${rest}명`}{compact ? "도 저장했어요" : " 님이 저장했어요"}
      </span>
    </div>
  );
}

function PrimaryAction({ reason, place, onOpenFeed }: { reason: MapReason; place: Place; onOpenFeed: () => void }) {
  const reviewCount = useFollowingCounts(place.id)?.reviews ?? 0;
  if (reason.kind === "review")
    return (
      <button type="button" className={`button ${styles.primary}`} onClick={onOpenFeed}>
        <MessageSquareText size={16} aria-hidden="true" />
        {reviewCount ? `리뷰 ${reviewCount}개 보기` : "리뷰 보기"}
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    );
  if (reason.kind === "opened") return <WantToGo placeId={place.id} />;
  return <SaveButton id={place.id} savedByMe={place.savedByMe} label className={styles.primary} />;
}

// New places are rarely visited yet, so the main action is "want to go".
function WantToGo({ placeId }: { placeId: string }) {
  const { record, pending } = useMyPlaceRecord(placeId);
  const patch = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const [busy, setBusy] = useState(false);
  const active = record?.visitStatus === "wantToGo";
  return (
    <button
      type="button"
      className={`button ${active ? "secondary" : ""} ${styles.primary}`}
      aria-pressed={active}
      disabled={busy || pending}
      onClick={async () => {
        setBusy(true);
        try {
          await patch(placeId, { visitStatus: active ? null : "wantToGo" });
          notify(active ? "가고 싶어요를 취소했어요." : "가고 싶은 곳에 추가했어요.");
        } catch (error) {
          notify((error as Error).message, true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <CalendarHeart size={16} aria-hidden="true" />
      {active ? "가고 싶어요 취소" : "가고 싶어요"}
    </button>
  );
}
