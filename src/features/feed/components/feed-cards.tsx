"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flag, MapPin, MoreHorizontal, Send, Star } from "lucide-react";
import { SaveButton } from "@/features/places/components/save-button";
import { useMyPlaceRecord, useRecordActions } from "@/features/places/hooks";
import { useMyProfile } from "@/features/profiles/queries";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import type { Post, ReviewFeedEntry, Schema } from "@/lib/api/types";
import { Avatar, Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { useUIStore } from "@/shared/ui/provider";
import type { FeedItem } from "@/lib/data/types";
import layoutStyles from "./feed-layout.module.css";

function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  });
}

export function FeedCards({
  items,
  onAuthor,
}: {
  items: FeedItem[];
  onAuthor: (author: Schema["ProfileSummary"]) => void;
}) {
  return (
    <div className={`ig-posts ${layoutStyles.root}`}>
      {items.map((item, index) => item.kind === "review" ? (
        <PlaceReviewCard
          entry={item.entry}
          key={`review:${item.entry.record.id}`}
          index={index}
          onAuthor={() => onAuthor(item.entry.record.author)}
        />
      ) : (
        <PostCard post={item.post} key={`post:${item.post.id}`} index={index} onAuthor={() => onAuthor(item.post.author)} />
      ))}
    </div>
  );
}

function FeedAuthor({ author, date, review = false, index, onAuthor }: {
  author: Schema["ProfileSummary"];
  date: string;
  review?: boolean;
  index: number;
  onAuthor: () => void;
}) {
  return (
    <button type="button" className="ig-post-author" onClick={onAuthor}>
      <span className="ig-author-ring">
        <Avatar name={author.nickname ?? author.username} photo={author.photo} index={index} />
      </span>
      <span>
        <strong>{author.username}</strong>
        <span className={layoutStyles.entryMeta}>
          <time className="ig-post-date" dateTime={date}>{dateLabel(date)}</time>
          {review && (
            <span className={layoutStyles.reviewMark} title="장소 리뷰" aria-hidden="true">
              <Star size={12} strokeWidth={1.5} />
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

function FeedPlaceLink({ place }: { place: Post["place"] }) {
  return (
    <Link className="ig-post-place" href={`/places/${encodeURIComponent(place.id)}`} aria-label={`${place.name} 장소 정보 보기`} title={place.name}>
      <MapPin size={15} />
      <span>{place.name}</span>
    </Link>
  );
}

function FeedText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const collapsed = !expanded && text.length >= 95;
  return (
    <p className="ig-caption-copy">
      {collapsed ? `${text.slice(0, 95)}…` : text}
      {collapsed && <button type="button" className="ig-more-text" onClick={() => setExpanded(true)}>더 보기</button>}
    </p>
  );
}

function PostCard({ post, index, onAuthor }: { post: Post; index: number; onAuthor: () => void }) {
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const viewer = useMyProfile().data;
  const photo = post.photos[active];
  const count = post.photos.length;
  const others = !!viewer && viewer.id !== post.author.id;
  return (
    <article className="ig-post" aria-label="게시글">
      <header className="ig-post-header">
        <FeedAuthor author={post.author} date={post.createdAt} index={index} onAuthor={onAuthor} />
        <FeedPlaceLink place={post.place} />
        {others && (
          <button className="icon-button" aria-label={`${post.author.username}의 게시글 메뉴`} onClick={() => setMenu(true)}>
            <MoreHorizontal size={23} />
          </button>
        )}
      </header>
      {menu && (
        <Modal title="게시글 메뉴" onClose={() => setMenu(false)}>
          <div className="ig-action-list">
            <Link href={`/places/${post.place.id}`} onClick={() => setMenu(false)}>
              장소 정보 보기
            </Link>
            <button
              className="ig-action-danger"
              onClick={() => {
                setMenu(false);
                setReporting(true);
              }}
            >
              게시글 신고
            </button>
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {reporting && (
        <ReportDialog
          target={{ kind: "post", postId: post.id }}
          subject={`@${post.author.username}님의 게시글`}
          onClose={() => setReporting(false)}
        />
      )}
      {photo && (
        <div className="ig-post-photo">
          <PlaceImage src={photo.url} alt={`게시글 사진 ${active + 1}`} />
          {count > 1 && <>
            <button type="button" className={`${layoutStyles.photoArrow} ${layoutStyles.previousPhoto}`} aria-label="이전 사진" onClick={() => setActive((active + count - 1) % count)}><ChevronLeft size={19} /></button>
            <button type="button" className={`${layoutStyles.photoArrow} ${layoutStyles.nextPhoto}`} aria-label="다음 사진" onClick={() => setActive((active + 1) % count)}><ChevronRight size={19} /></button>
            <span className={layoutStyles.photoCount} aria-live="polite">{active + 1} / {count}</span>
          </>}
        </div>
      )}
      {post.text && (
        <div className={`ig-post-caption ${layoutStyles.postText}`}>
          <div className="ig-post-review"><FeedText text={post.text} /></div>
        </div>
      )}
    </article>
  );
}

function PlaceReviewCard({
  entry,
  index,
  onAuthor,
}: {
  entry: ReviewFeedEntry;
  index: number;
  onAuthor: () => void;
}) {
  const current = useMyPlaceRecord(entry.place.id);
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const viewer = useMyProfile().data;
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const { place, record } = entry;
  const photo = record.photos[0];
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
    <article className="ig-post" aria-label="장소 리뷰">
      <header className="ig-post-header">
        <FeedAuthor author={record.author} date={record.updatedAt} review index={index} onAuthor={onAuthor} />
        <FeedPlaceLink place={place} />
        <button
          className="icon-button"
          aria-label={`${place.name} 게시물 메뉴`}
          onClick={() => setMenu(true)}
        >
          <MoreHorizontal size={23} />
        </button>
      </header>
      {photo && (
        <Link href={`/places/${place.id}`} className="ig-post-photo">
          <PlaceImage src={photo.url} alt={`${place.name} 기록 사진`} />
        </Link>
      )}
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
            {review && <FeedText text={review} />}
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
            {viewer && viewer.id !== record.author.id && (
              <button
                className="ig-action-danger"
                onClick={() => {
                  setMenu(false);
                  setReporting(true);
                }}
              >
                리뷰 신고
              </button>
            )}
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {reporting && (
        <ReportDialog
          target={{ kind: "review", reviewId: record.id }}
          subject={`@${record.author.username}님의 ${place.name} 리뷰`}
          onClose={() => setReporting(false)}
        />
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
