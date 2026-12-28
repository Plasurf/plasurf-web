"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, MoreHorizontal, Send, Star } from "lucide-react";
import { SaveButton } from "@/features/places/components/save-button";
import { useRecordActions } from "@/features/places/my-records";
import { useMyProfile } from "@/features/profiles/queries";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import type { ReviewEntry } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { PlaceImage } from "@/shared/ui/place-image";
import { useUIStore } from "@/shared/ui/provider";
import { useCopyText } from "@/shared/ui/use-copy-text";
import { routes } from "@/shared/routes";
import { FeedAuthor, FeedPlaceLink, FeedText } from "./feed-card-parts";
import { placeAddressLine } from "@/features/places/location";

export function PlaceReviewCard({
  entry,
  index,
  onAuthor,
}: {
  entry: ReviewEntry;
  index: number;
  onAuthor: () => void;
}) {
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const copyText = useCopyText();
  const viewer = useMyProfile().data;
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const { place, record } = entry;
  const photo = record.photos[0];
  // The current profile's status comes with the place (viewer.visitStatus).
  const wanted = place.visitStatus === "wantToGo";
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
    const copied = await copyText(`${window.location.origin}${routes.place(place.id)}`, {
      done: "장소 링크를 복사했어요.",
      failed: "링크를 복사하지 못했어요.",
    });
    if (copied) {
      setShare(false);
      setMenu(false);
    }
  }
  return (
    <article className="feed-card" aria-label="장소 리뷰">
      <header className="feed-card-header">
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
        <Link href={routes.place(place.id)} className="feed-card-photo">
          <PlaceImage src={photo.url} alt={`${place.name} 기록 사진`} />
        </Link>
      )}
      <div className="feed-card-actions">
        <button
          aria-label={
            wanted ? "가고 싶은 장소 표시 해제" : "가고 싶은 장소로 표시"
          }
          aria-pressed={wanted}
          className={wanted ? "feed-wanted" : ""}
          title={wanted ? "가고 싶은 장소 표시 해제" : "가고 싶어요"}
          onClick={wantToGo}
          disabled={busy}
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
        <SaveButton id={place.id} savedByMe={place.savedByMe} className="feed-card-save" />
      </div>
      {(review || record.rating !== null) && (
        <div className="feed-card-caption">
          <div className="feed-card-review">
            {review && <FeedText text={review} />}
            {record.rating !== null && (
              <span
                className="feed-card-rating"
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
          <div className="action-list">
            <Link href={routes.place(place.id)} onClick={() => setMenu(false)}>
              장소 정보 보기
            </Link>
            <button onClick={copy}>장소 링크 복사</button>
            {viewer && viewer.id !== record.author.id && (
              <button
                className="action-danger"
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
          version={record.version}
          subject={`@${record.author.username}님의 ${place.name} 리뷰`}
          onClose={() => setReporting(false)}
        />
      )}
      {share && (
        <Modal title="장소 공유하기" onClose={() => setShare(false)}>
          <div className="feed-share-place">
            <PlaceImage src={place.photo?.url} />
            <h3>{place.name}</h3>
            {placeAddressLine(place) && <p>{placeAddressLine(place)}</p>}
          </div>
          <button className="button full-width" onClick={copy}>
            장소 링크 복사
          </button>
        </Modal>
      )}
    </article>
  );
}
