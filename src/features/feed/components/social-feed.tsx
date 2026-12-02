"use client";
import layoutStyles from "./feed-layout.module.css";
import { SaveButton } from "@/features/places/components/save-button";
import { useMyPlaceRecord } from "@/features/places/hooks";
import { useRecordActions } from "@/features/places/hooks";
import { useUIStore } from "@/shared/ui/provider";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Flag, MapPin, MoreHorizontal, Send, Star } from "lucide-react";
import { useFeed } from "@/features/feed/queries";
import type { FeedEntry, Schema } from "@/lib/api/types";

import { HomeSidebar } from "@/features/feed/components/home-sidebar";
import { ProfilePreview } from "@/features/profiles/components/profile-preview";

import { PlaceImage } from "@/shared/ui/place-image";
import { Avatar, EmptyState, Loading, Modal } from "@/shared/ui/components";

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });
}

export function SocialFeed() {
  const feed = useFeed();
  const entries = feed.data?.items ?? [];
  const busy = feed.isPending;
  const error = feed.error?.message ?? "";
  const [friend, setFriend] = useState<Schema["ProfileSummary"]>();
  return (
    <div className={`ig-home ${layoutStyles.root}`}>
      <section
        className="ig-timeline"
        aria-label="팔로잉의 장소 기록"
      >
        <div className="ig-posts">
          {busy ? (
            <Loading />
          ) : error ? (
            <EmptyState title="피드를 불러오지 못했어요" description={error} />
          ) : !entries.length ? (
            <EmptyState
              title="아직 새로운 기록이 없어요"
              description="팔로우한 사람들의 장소 기록이 여기에 모여요."
              action={
                <Link href="/explore" className="button">
                  장소 탐색
                </Link>
              }
            />
          ) : (
            entries.map((entry, i) => (
              <SocialPost
                entry={entry}
                key={entry.record.id}
                index={i}
                onAuthor={() =>
                  setFriend(entry.record.author)
                }
              />
            ))
          )}
        </div>
        {!busy && !error && entries.length > 0 && (
          <div className="ig-feed-end">
            <CheckCircle2 size={42} strokeWidth={1.2} />
            <h2>오늘의 취향을 모두 둘러봤어요</h2>
            <p>다른 장소가 궁금하다면 탐색에서 만나 보세요.</p>
            <Link href="/explore" className="text-link">
              더 많은 장소 둘러보기
            </Link>
          </div>
        )}
      </section>
      <HomeSidebar onProfile={setFriend} />
      {friend && (
        <ProfilePreview
          key={friend.id}
          profile={friend}
          onClose={() => setFriend(undefined)}
        />
      )}
    </div>
  );
}

function SocialPost({
  entry,
  index,
  onAuthor,
}: {
  entry: FeedEntry;
  index: number;
  onAuthor: () => void;
}) {
  const current = useMyPlaceRecord(entry.place.id);
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const { place, record } = entry;
  const myRecord = current.record;
  const wanted = myRecord?.visitStatus === "wantToGo";
  const review = record.review ?? "";
  async function wantToGo() {
    setBusy(true);
    try {
      await patchRecord(place.id, { visitStatus: wanted ? null : "wantToGo" });
      notify(
        wanted
          ? "가고 싶은 장소 표시를 해제했어요."
          : "가고 싶은 장소로 표시했어요.",
      );
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/places/${place.id}`,
      );
      notify("장소 링크를 복사했어요.");
      setShare(false);
      setMenu(false);
    } catch {
      notify("링크를 복사하지 못했어요.", true);
    }
  }
  return (
    <article className="ig-post">
      <header className="ig-post-header">
        <button className="ig-post-author" onClick={onAuthor}>
          <span className="ig-author-ring">
            <Avatar
              name={record.author.nickname ?? record.author.username}
              photo={record.author.photo}
              index={index}
            />
          </span>
          <span>
            <strong>{record.author.username}</strong>
            <time className="ig-post-date" dateTime={record.updatedAt}>
              {dateLabel(record.updatedAt)}
            </time>
          </span>
        </button>
        <Link
          className="ig-post-place"
          href={`/places/${place.id}`}
          aria-label={`${place.name} 장소 정보 보기`}
          title={place.name}
        >
          <MapPin size={15} />
          <span>{place.name}</span>
        </Link>
        <button
          className="icon-button"
          aria-label={`${place.name} 게시물 메뉴`}
          onClick={() => setMenu(true)}
        >
          <MoreHorizontal size={23} />
        </button>
      </header>
      <Link href={`/places/${place.id}`} className="ig-post-photo">
        <PlaceImage src={place.photo?.url} alt={`${place.name} 공간 예시`} />
      </Link>
      <div className="ig-post-actions">
        <button
          aria-label={
            wanted ? "가고 싶은 장소 표시 해제" : "가고 싶은 장소로 표시"
          }
          aria-pressed={wanted}
          className={wanted ? "ig-wanted" : ""}
          title={wanted ? "가고 싶은 장소 표시 해제" : "가고 싶어요"}
          onClick={wantToGo}
          disabled={busy || current.pending || !!current.error}
        >
          <Flag
            size={25}
            fill={wanted ? "currentColor" : "none"}
            strokeWidth={1.8}
          />
        </button>
        <button aria-label="장소 공유" onClick={() => setShare(true)}>
          <Send size={25} strokeWidth={1.8} />
        </button>
        <SaveButton id={place.id} className="ig-save" />
      </div>
      {(review || record.rating !== null) && (
        <div className="ig-post-caption">
          <div className="ig-post-review">
            {review && (
              <p className="ig-caption-copy">
                {expanded || review.length < 95
                  ? review
                  : `${review.slice(0, 95)}…`}
                {!expanded && review.length >= 95 && (
                  <button
                    className="ig-more-text"
                    onClick={() => setExpanded(true)}
                  >
                    더 보기
                  </button>
                )}
              </p>
            )}
            {record.rating !== null && (
              <span
                className="ig-post-rating"
                aria-label={`별점 ${record.rating.toFixed(1)}점`}
              >
                <Star size={13} fill="currentColor" />
                {record.rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      )}
      {menu && (
        <Modal title="게시물 메뉴" onClose={() => setMenu(false)}>
          <div className="ig-action-list">
            <Link href={`/places/${place.id}`} onClick={() => setMenu(false)}>
              장소 정보 보기
            </Link>
            <button onClick={copy}>장소 링크 복사</button>
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {share && (
        <Modal title="장소 공유하기" onClose={() => setShare(false)}>
          <div className="ig-share-place">
            <PlaceImage src={place.photo?.url} />
            <h3>{place.name}</h3>
            <p>{place.address}</p>
          </div>
          <button className="button full-width" onClick={copy}>
            장소 링크 복사
          </button>
        </Modal>
      )}
    </article>
  );
}
