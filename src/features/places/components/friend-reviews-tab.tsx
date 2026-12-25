"use client";
import { useState } from "react";
import { ShieldAlert, Star } from "lucide-react";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import type { FeedReview } from "@/lib/data/types";
import { Avatar, Loading, MoreButton } from "@/shared/ui/components";
import { formatDate } from "@/shared/ui/format";
import { useFollowingRecords } from "../queries";

/** 지인의 리뷰: followed profiles' reviews of this place, each reportable. */
export function FriendReviewsTab({ placeId, placeName }: { placeId: string; placeName: string }) {
  const followingQuery = useFollowingRecords(placeId);
  const following = followingQuery.data?.items ?? [];
  const [reportingReview, setReportingReview] = useState<FeedReview | null>(null);
  return (
    <>
      <section className="place-review-list" aria-label="지인의 리뷰">
        {followingQuery.isPending ? <Loading text="지인의 리뷰를 불러오는 중" /> : followingQuery.error ? <div role="alert"><p>{followingQuery.error.message}</p><button className="text-link" onClick={() => void followingQuery.refetch()}>다시 시도</button></div> : following.length ? (
          following.map((r, i) => (
            <article className="reading-review" key={r.id}>
              <div className="reading-review-author">
                <Avatar
                  name={r.author.nickname ?? r.author.username}
                  photo={r.author.photo}
                  index={i}
                />
                <span>
                  <strong>
                    {r.author.nickname ?? r.author.username}
                  </strong>
                  <small>{formatDate(r.updatedAt)}</small>
                </span>
                {r.rating !== null && (
                  <span className="review-score">
                    <Star size={15} fill="currentColor" />
                    {r.rating.toFixed(1)}
                  </span>
                )}
                <button
                  type="button"
                  className="icon-button reading-review-report"
                  aria-label={`@${r.author.username}님의 리뷰 신고`}
                  title="리뷰 신고"
                  onClick={() => setReportingReview(r)}
                >
                  <ShieldAlert size={15} />
                </button>
              </div>
              {r.review && <p>{r.review}</p>}
              {r.photos.length > 0 && (
                <div className="reading-review-photos">
                  {r.photos.map((p) => (
                    <img
                      key={p.id}
                      src={p.url}
                      alt="지인 리뷰에 첨부된 장소 사진"
                    />
                  ))}
                </div>
              )}
            </article>
          ))
        ) : (
          <p className="place-review-empty">아직 지인의 리뷰가 없어요.</p>
        )}
        <MoreButton query={followingQuery} />
      </section>
      {reportingReview && (
        <ReportDialog
          target={{ kind: "review", reviewId: reportingReview.id }}
          version={reportingReview.version}
          subject={`@${reportingReview.author.username}님의 ${placeName} 리뷰`}
          onClose={() => setReportingReview(null)}
        />
      )}
    </>
  );
}
