"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useMyProfile } from "@/features/profiles/queries";
import { DeletePostDialog } from "@/features/posts/components/delete-post-dialog";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import type { Post } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { routes } from "@/shared/routes";
import { FeedAuthor, FeedPlaceLink, FeedText } from "./feed-card-parts";
import layoutStyles from "./feed-layout.module.css";

/** Edited after it was posted; shown as 수정됨 (policy: 게시글). Versions are opaque, so the times decide. */
function isEdited(post: Post) {
  return post.updatedAt !== post.createdAt;
}

export function PostCard({ post, index, onAuthor }: { post: Post; index: number; onAuthor: () => void }) {
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const viewer = useMyProfile().data;
  const photo = post.photos[active];
  const count = post.photos.length;
  const mine = !!viewer && viewer.id === post.author.id;
  const placeHref = routes.place(post.place.id);
  return (
    <article className="feed-card" aria-label="게시글">
      <header className="feed-card-header">
        <FeedAuthor author={post.author} date={post.createdAt} edited={isEdited(post)} index={index} onAuthor={onAuthor} />
        <FeedPlaceLink place={post.place} />
        {viewer && (
          <button className="icon-button" aria-label={mine ? "내 게시글 메뉴" : `${post.author.username}의 게시글 메뉴`} onClick={() => setMenu(true)}>
            <MoreHorizontal size={23} />
          </button>
        )}
      </header>
      {menu && (
        <Modal title="게시글 메뉴" onClose={() => setMenu(false)}>
          <div className="action-list">
            {mine ? <>
              <Link href={routes.editPost(post.place.id, post.id)} onClick={() => setMenu(false)}>
                수정
              </Link>
              <button
                className="action-danger"
                onClick={() => {
                  setMenu(false);
                  setDeleting(true);
                }}
              >
                삭제
              </button>
            </> : <>
              <Link href={placeHref} onClick={() => setMenu(false)}>
                장소 정보 보기
              </Link>
              <button
                className="action-danger"
                onClick={() => {
                  setMenu(false);
                  setReporting(true);
                }}
              >
                게시글 신고
              </button>
            </>}
            <button onClick={() => setMenu(false)}>취소</button>
          </div>
        </Modal>
      )}
      {deleting && <DeletePostDialog postId={post.id} onClose={() => setDeleting(false)} />}
      {reporting && (
        <ReportDialog
          target={{ kind: "post", postId: post.id }}
          version={post.version}
          subject={`@${post.author.username}님의 게시글`}
          onClose={() => setReporting(false)}
        />
      )}
      {photo && (
        <div className="feed-card-photo">
          <PlaceImage src={photo.url} alt={`게시글 사진 ${active + 1}`} />
          {count > 1 && <>
            <button type="button" className={`${layoutStyles.photoArrow} ${layoutStyles.previousPhoto}`} aria-label="이전 사진" onClick={() => setActive((active + count - 1) % count)}><ChevronLeft size={19} /></button>
            <button type="button" className={`${layoutStyles.photoArrow} ${layoutStyles.nextPhoto}`} aria-label="다음 사진" onClick={() => setActive((active + 1) % count)}><ChevronRight size={19} /></button>
            <span className={layoutStyles.photoCount} aria-live="polite">{active + 1} / {count}</span>
          </>}
        </div>
      )}
      {post.text && (
        <div className={`feed-card-caption ${layoutStyles.postText}`}>
          <div className="feed-card-review"><FeedText text={post.text} /></div>
        </div>
      )}
    </article>
  );
}
