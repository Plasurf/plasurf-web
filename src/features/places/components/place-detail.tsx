"use client";
import { RestrictedBadge } from "@/shared/ui/restriction";
import { BUSINESS_STATUS_LABEL, BusinessStatusBadge } from "./business-status";
import layoutStyles from "./place-detail.module.css";
import { SaveButton } from "@/features/places/components/save-button";
import { useAccountId } from "@/features/auth/queries";
import { GuestPlaceDetail } from "./guest-place-detail";
import { useMyProfile } from "@/features/profiles/queries";
import { PlacePosts } from "@/features/posts/components/place-posts";

import { useUIStore } from "@/shared/ui/provider";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { nearbyMapHref } from "@/features/home/map-places";
import { ArrowLeft, ArrowUpRight, Bookmark, ChevronRight, Copy, Flag, MapPin, PenLine, ShieldAlert, Star } from "lucide-react";
import type { FeedReview } from "@/lib/data/types";
import { ReportDialog } from "@/features/relationships/components/report-dialog";
import { usePlace, useFollowingRecords, usePlaceSavers } from "@/features/places/queries";

import { visibilityOptions, visitOptions } from "../options";
import { PlaceMemoNote } from "./place-memo-note";
import { PlaceRecordDialogs } from "./place-record-dialogs";
import { usePlaceRecordEditor } from "../use-place-record-editor";
import { usePlaceDescription } from "../queries";
import { Avatar, EmptyState, Loading, TypeIcon } from "@/shared/ui/components";
import { MapCanvas } from "@/features/places/components/map-canvas";

import { PlaceImage } from "@/shared/ui/place-image";

export function PlaceDetailScreen(props: { id: string; initialTab?: string }) {
  // Guests see public place information only (policy: 로그인 여부에 따른 열람).
  return useAccountId() ? <MemberPlaceDetail {...props} /> : <GuestPlaceDetail id={props.id} />;
}

function MemberPlaceDetail({
  id,
  initialTab = "info",
}: {
  id: string;
  initialTab?: string;
}) {
  const { data: profile } = useMyProfile();
  const notify = useUIStore((state) => state.notify);
  const detailQuery = usePlace(id);
  const description = usePlaceDescription(id).data;
  const followingQuery = useFollowingRecords(id);
  const saversQuery = usePlaceSavers(id);

  const detail = detailQuery.data;
  const error = detailQuery.error?.message ?? "";
  const following = followingQuery.data?.items ?? [];
  const savers = saversQuery.data?.items ?? [];
  const [reportingReview, setReportingReview] = useState<FeedReview | null>(null);
  const [tab, setTab] = useState<"info" | "following" | "posts">(
    initialTab === "posts" ? "posts" : initialTab === "following" ? "following" : "info",
  );
  const tabs = [
    { key: "info" as const, label: "장소 정보" },
    { key: "following" as const, label: `지인의 리뷰 ${following.length}` },
    { key: "posts" as const, label: "게시글" },
  ];
  const record = detail?.myRecord ?? undefined;
  const editing = usePlaceRecordEditor(id, record);
  const { openEditor, setEditError, setViewingReview } = editing;
  const reviewRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (detail && initialTab === "my")
      reviewRef.current?.scrollIntoView({ block: "center" });
  }, [detail, initialTab]);

  if (error)
    return (
      <EmptyState
        title="장소를 찾을 수 없어요"
        description={error}
        action={
          <Link href="/explore" className="button">
            다른 장소 둘러보기
          </Link>
        }
      />
    );
  if (!detail || !record) return <Loading />;
  const { place } = detail;
  const review = record.representativeRecord;
  const reviewLink = `/places/${id}/review`;
  const visit =
    visitOptions.find((v) => v.value === record.visitStatus) ?? visitOptions[2];
  const VisitIcon = record.visitStatus ? visit.icon : Flag;
  const scope =
    visibilityOptions.find((v) => v.value === record.visibility) ??
    visibilityOptions[0];
  const ScopeIcon = scope.icon;
  const dateLabel = (value: string) =>
    new Date(value).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });

  return (
    <div className={`place-detail-page ${layoutStyles.root}`}>
      <Link className="place-back" href="/explore">
        <ArrowLeft size={16} />
        장소 둘러보기
      </Link>
      <div className="place-introduction">
        <div className="place-cover">
          <PlaceImage src={place.photo?.url} alt={`${place.name} 공간 예시`} />
        </div>
        <section className="place-overview">
          <div className="place-topline">
            <span className="place-category">
              <b>{place.primaryType.name}</b>
              <i />
              서울, 성수
              <BusinessStatusBadge status={place.businessStatus} />
            </span>
            <button
              type="button"
              className={`place-visit-trigger ${record.visitStatus ? "is-set" : ""}`}
              aria-haspopup="dialog"
              onClick={() => openEditor("visit")}
            >
              <VisitIcon size={15} />
              {record.visitStatus ? visit.label : "방문 표시"}
            </button>
          </div>
          <div className="place-title-row">
            <button
              type="button"
              className="place-icon-trigger"
              aria-label="지도 아이콘 변경"
              aria-haspopup="dialog"
              title="지도 아이콘 변경"
              onClick={() => openEditor("icon")}
            >
              <TypeIcon
                type={record.savedPlaceIconCode ?? place.primaryType.code}
                size={25}
              />
              <PenLine size={10} className="place-icon-edit" />
            </button>
            <h1>{place.name}</h1>
            <SaveButton id={id} className="place-save-icon" />
          </div>
          <p className="place-overview-description">{description}</p>
          <button
            className="place-address-copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(place.address);
                notify("주소를 복사했어요.");
              } catch {
                notify("주소를 복사하지 못했어요.", true);
              }
            }}
          >
            <MapPin size={15} />
            {place.address}
            <Copy size={13} />
          </button>
          {record.memo ? (
            <PlaceMemoNote
              text={record.memo}
              onEdit={() => openEditor("memo")}
            />
          ) : (
            <button
              type="button"
              className="place-memo-add"
              aria-haspopup="dialog"
              onClick={() => openEditor("memo")}
            >
              <PenLine size={15} />
              메모 남기기
            </button>
          )}
          <div className="place-social-meta">
            <div className="place-saved-count">
              <Bookmark size={15} />
              <strong>
                {(detail.savedMemberCount ?? 0) -
                  (detail.myRecord?.saved ? 1 : 0) +
                  (record.saved ? 1 : 0)}
                명
              </strong>
              의 취향에 담긴 곳
            </div>
            <button
              type="button"
              className="place-scope-trigger"
              aria-label={`저장과 리뷰 공개 범위: ${scope.label}. 변경하기`}
              aria-haspopup="dialog"
              title={`${scope.label} · 공개 범위 변경`}
              onClick={() => openEditor("visibility")}
            >
              <ScopeIcon size={15} />
              <span>{scope.label}</span>
            </button>
          </div>
          {!review && (
            <Link className="place-write-link" href={reviewLink}>
              <PenLine size={16} />
              리뷰 쓰기
            </Link>
          )}
          {savers.length > 0 && (
            <div className="place-friend-savers">
              <div className="stacked-avatars">
                {savers.map((s, i) => (
                  <Avatar
                    name={s.nickname ?? s.username}
                    photo={s.photo}
                    index={i}
                    key={s.id}
                  />
                ))}
              </div>
              <p>
                <strong>{savers[0].nickname ?? savers[0].username}</strong>님도 모아둔 장소예요.
              </p>
            </div>
          )}
        </section>
      </div>

      {review && (
        <div className="place-personal-content">
          <button
            type="button"
            ref={reviewRef}
            id="my-review"
            className="place-review-summary"
            aria-label="내 리뷰 전체 보기"
            aria-haspopup="dialog"
            onClick={() => {
              setEditError("");
              setViewingReview(true);
            }}
          >
            <span className="place-review-summary-body">
              <span className="place-review-summary-heading">
                <strong>내 리뷰</strong>
                <span>{dateLabel(review.updatedAt)}</span>
                {review.restricted && <RestrictedBadge />}
                {review.rating !== null && (
                  <span className="place-review-summary-score">
                    <Star size={13} fill="currentColor" />
                    {review.rating.toFixed(1)}
                  </span>
                )}
              </span>
              {review.review ? (
                <span className="place-review-excerpt">{review.review}</span>
              ) : review.photos.length ? (
                <span className="place-review-excerpt muted">
                  사진 {review.photos.length}장
                </span>
              ) : null}
            </span>
            {review.photos[0] && (
              <span className="place-review-summary-photo">
                <img src={review.photos[0].url} alt="" />
                {review.photos.length > 1 && (
                  <span>+{review.photos.length - 1}</span>
                )}
              </span>
            )}
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      <div className="place-reading-main">
        <div
          className="place-tabs"
          role="tablist"
          aria-label="장소 상세 보기"
        >
          {tabs.map(({ key, label }, index) => (
            <button
              type="button"
              role="tab"
              key={key}
              id={`place-tab-${key}`}
              aria-selected={tab === key}
              aria-controls="place-tabpanel"
              tabIndex={tab === key ? 0 : -1}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              className={tab === key ? "active" : ""}
              onClick={() => setTab(key)}
              onKeyDown={(e) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                  return;
                e.preventDefault();
                let next = 0;
                if (e.key === "End") next = tabs.length - 1;
                if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
                if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
                setTab(tabs[next].key);
                tabRefs.current[next]?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="place-tabpanel"
          aria-labelledby={`place-tab-${tab}`}
        >
          {tab === "info" ? (
            <section className="place-information">
              <h2>위치</h2>
              <div className="place-location">
                <MapPin size={20} />
                <div>
                  <strong>{place.address}</strong>
                  {place.locationDetail && <p>{place.locationDetail}</p>}
                  <small>
                    {place.primaryType.name} ·{" "}
                    {BUSINESS_STATUS_LABEL[place.businessStatus]}
                  </small>
                </div>
              </div>
              <div className="place-map-preview">
                <MapCanvas places={[place]} selected={id} simple />
              </div>
              <Link
                href={nearbyMapHref(place.position)}
                className="text-link"
              >
                이 근처 둘러보기
                <ArrowUpRight size={14} />
              </Link>
            </section>
          ) : tab === "posts" ? (
            <PlacePosts placeId={id} viewerId={profile?.id} />
          ) : (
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
                        <small>{dateLabel(r.updatedAt)}</small>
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
            </section>
          )}
        </div>
      </div>

      {reportingReview && (
        <ReportDialog
          target={{ kind: "review", reviewId: reportingReview.id }}
          subject={`@${reportingReview.author.username}님의 ${place.name} 리뷰`}
          onClose={() => setReportingReview(null)}
        />
      )}
      <PlaceRecordDialogs id={id} record={record} place={place} profile={profile ?? null} editing={editing} />
    </div>
  );
}
