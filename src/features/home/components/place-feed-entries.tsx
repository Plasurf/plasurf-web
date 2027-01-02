"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MoreHorizontal, PenLine, Star } from "lucide-react";
import { DeletePostDialog } from "@/features/posts/components/delete-post-dialog";
import { usePlacePosts } from "@/features/posts/queries";
import { useMyProfile } from "@/features/profiles/queries";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import type { FeedReview, MediaRef, Post, ProfileRef } from "@/lib/data/types";
import { Avatar, Loading, LoadError, Modal, MoreButton } from "@/shared/ui/components";
import { formatMonthDay } from "@/shared/ui/format";
import { PlaceImage } from "@/shared/ui/place-image";
import { routes } from "@/shared/routes";
import styles from "./place-feed-entries.module.css";

// The home map's place feed lists reviews and posts about the one place shown
// at its top, so an entry leaves the place out (no name, save, want-to-go or
// share): who, when, the rating, the text and the photos, compact for a pane.

export type PlaceFeedItem = { kind: "review"; review: FeedReview } | { kind: "post"; post: Post };

/** Text longer than this (code points) folds behind 더 보기. */
const FOLD_LENGTH = 120;

export function PlaceFeedEntries({ items, placeName, onAuthor }: {
  items: PlaceFeedItem[];
  placeName: string;
  onAuthor: (author: ProfileRef) => void;
}) {
  return (
    <ul className={styles.entries}>
      {items.map((item, index) => (
        <li key={item.kind === "review" ? `review:${item.review.id}` : `post:${item.post.id}`}>
          <PlaceFeedEntry item={item} placeName={placeName} index={index} onAuthor={onAuthor} />
        </li>
      ))}
    </ul>
  );
}

function PlaceFeedEntry({ item, placeName, index, onAuthor }: {
  item: PlaceFeedItem;
  placeName: string;
  index: number;
  onAuthor: (author: ProfileRef) => void;
}) {
  const viewer = useMyProfile().data;
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const review = item.kind === "review" ? item.review : undefined;
  const post = item.kind === "post" ? item.post : undefined;
  const author = review?.author ?? post!.author;
  const date = review ? review.updatedAt : post!.createdAt;
  const edited = !!post && post.updatedAt !== post.createdAt;
  const text = review ? review.review ?? "" : post!.text;
  const photos = review ? review.photos : post!.photos;
  const mine = !!viewer && viewer.id === author.id;
  const kindName = review ? "리뷰" : "게시글";
  // Someone else's entry can be reported; my post edited or deleted. My review has nothing here.
  const hasMenu = !!viewer && (!mine || !!post);

  return (
    <article className={styles.entry} aria-label={`@${author.username}의 ${kindName}`}>
      <header className={styles.header}>
        <button type="button" className={styles.author} onClick={() => onAuthor(author)}>
          <Avatar name={author.nickname ?? author.username} photo={author.photo} index={index} />
          <span>
            <strong>{author.username}</strong>
            <small>
              <time dateTime={date}>{formatMonthDay(date)}</time>
              {edited && <> · 수정됨</>}
            </small>
          </span>
        </button>
        {review?.rating != null && (
          <span className={styles.rating} aria-label={`별점 ${review.rating.toFixed(1)}점`}>
            <Star size={13} fill="currentColor" aria-hidden="true" />
            {review.rating.toFixed(1)}
          </span>
        )}
        {hasMenu && (
          <button type="button" className={`icon-button ${styles.menu}`} aria-label={`@${author.username}의 ${kindName} 메뉴`} onClick={() => setMenu(true)}>
            <MoreHorizontal size={18} />
          </button>
        )}
      </header>
      {/* Photos first, then the text, as in the feed. */}
      {photos.length > 0 && <Photos photos={photos} label={`@${author.username}의 ${kindName} 사진`} />}
      {text && <FoldedText text={text} />}
      {menu && (
        <Modal title={`${kindName} 메뉴`} onClose={() => setMenu(false)}>
          <div className="action-list">
            {mine && post ? (
              <>
                <Link href={routes.editPost(post.place.id, post.id)} onClick={() => setMenu(false)}>수정</Link>
                <button className="action-danger" onClick={() => { setMenu(false); setDeleting(true); }}>삭제</button>
              </>
            ) : (
              <button className="action-danger" onClick={() => { setMenu(false); setReporting(true); }}>
                {kindName} 신고
              </button>
            )}
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {deleting && post && <DeletePostDialog postId={post.id} onClose={() => setDeleting(false)} />}
      {reporting && (
        <ReportDialog
          target={review ? { kind: "review", reviewId: review.id } : { kind: "post", postId: post!.id }}
          version={review ? review.version : post!.version}
          subject={review ? `@${author.username}님의 ${placeName} 리뷰` : `@${author.username}님의 게시글`}
          onClose={() => setReporting(false)}
        />
      )}
    </article>
  );
}

function FoldedText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  // Counted in code points, so an emoji isn't cut in half.
  const characters = Array.from(text);
  const folded = !open && characters.length > FOLD_LENGTH;
  return (
    <p className={styles.text}>
      {folded ? `${characters.slice(0, FOLD_LENGTH).join("")}…` : text}
      {folded && <button type="button" className={styles.more} onClick={() => setOpen(true)}>더 보기</button>}
    </p>
  );
}

/**
 * The photos at the pane's width, swiped sideways (scroll snapping); arrows
 * and a count where there are several.
 */
function Photos({ photos, label }: { photos: MediaRef[]; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = photos.length;
  function show(index: number) {
    const node = track.current;
    if (!node) return;
    node.scrollTo({ left: index * node.clientWidth, behavior: "smooth" });
  }
  return (
    <div className={styles.photos} role="group" aria-roledescription="사진 넘기기" aria-label={label}>
      <div
        ref={track}
        className={styles.track}
        onScroll={(event) => {
          const node = event.currentTarget;
          setActive(Math.round(node.scrollLeft / Math.max(node.clientWidth, 1)));
        }}
      >
        {photos.map((photo, index) => (
          <div key={photo.id} className={styles.slide}>
            <PlaceImage src={photo.url} alt={`${label} ${index + 1}`} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <button type="button" className={`${styles.arrow} ${styles.previous}`} aria-label="이전 사진" disabled={active === 0} onClick={() => show(active - 1)}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label="다음 사진" disabled={active === count - 1} onClick={() => show(active + 1)}>
            <ChevronRight size={18} />
          </button>
          <span className={styles.count} aria-live="polite">{active + 1} / {count}</span>
        </>
      )}
    </div>
  );
}

/** The 게시글 tab: the place's posts I may see, with a small way to write one. */
export function PlaceFeedPosts({ placeId, placeName, onAuthor }: {
  placeId: string;
  placeName: string;
  onAuthor: (author: ProfileRef) => void;
}) {
  const query = usePlacePosts(placeId);
  const posts = query.items;
  return (
    <>
      {/* The tab names the list; this line counts it and offers writing one. */}
      <div className={styles.heading}>
        {posts.length > 0 && <span>{posts.length}개 · 최신순</span>}
        <Link href={routes.newPost(placeId)} className={`text-link ${styles.write}`}>
          <PenLine size={14} aria-hidden="true" />
          게시글 쓰기
        </Link>
      </div>
      {query.isPending ? (
        <Loading text="이 장소의 게시글을 불러오는 중…" />
      ) : query.error ? (
        <LoadError className={styles.status} message="이 장소의 게시글을 불러오지 못했어요." retrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : posts.length ? (
        <>
          <PlaceFeedEntries items={posts.map((post) => ({ kind: "post", post }))} placeName={placeName} onAuthor={onAuthor} />
          <MoreButton query={query} className={`text-link ${styles.moreList}`} />
        </>
      ) : (
        <p className={styles.status}>아직 이 장소에 올라온 게시글이 없어요.</p>
      )}
    </>
  );
}
