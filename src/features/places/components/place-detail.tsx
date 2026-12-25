"use client";
import { useRouter } from "next/navigation";
import { routes } from "@/shared/routes";
import { BusinessStatusBadge } from "./business-status";
import layoutStyles from "./place-detail.module.css";
import { SaveButton } from "@/features/places/components/save-button";
import { useAccountId } from "@/features/auth/queries";
import { GuestPlaceDetail } from "./guest-place-detail";
import { useMyProfile } from "@/features/profiles/queries";
import { PlacePosts } from "@/features/posts/components/place-posts";


import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bookmark, Flag, PenLine } from "lucide-react";
import { usePlace, useFollowingRecords, usePlaceSavers } from "@/features/places/queries";

import { visibilityOptions, visitOptions } from "../options";
import { PlaceMemoNote } from "./place-memo-note";
import { PlaceRecordDialogs } from "./place-record-dialogs";
import { usePlaceRecordEditor } from "../use-place-record-editor";
import { Avatar, EmptyState, Loading, TypeIcon } from "@/shared/ui/components";

import { AddressCopyButton } from "./address-copy-button";
import { PlacePhotos } from "./place-photos";
import { regionName } from "../location";
import { FriendReviewsTab } from "./friend-reviews-tab";
import { MyReviewSummary } from "./my-review-summary";
import { PlaceLocation } from "./place-location";
import { TabList, tabId, tabPanelId } from "@/shared/ui/tabs";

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
  const detailQuery = usePlace(id);
  const followingQuery = useFollowingRecords(id);
  const saversQuery = usePlaceSavers(id);

  const detail = detailQuery.data;
  const error = detailQuery.error?.message ?? "";
  const following = followingQuery.data?.items ?? [];
  const savers = saversQuery.data?.items ?? [];
  const router = useRouter();
  const [tab, setTab] = useState<"info" | "following" | "posts">(
    initialTab === "posts" ? "posts" : initialTab === "following" ? "following" : "info",
  );
  const tabs = [
    { key: "info" as const, label: "장소 정보" },
    // The count of all of them (API), not of the pages read so far.
    { key: "following" as const, label: `지인의 리뷰 ${detail?.following?.reviews ?? following.length}` },
    { key: "posts" as const, label: "게시글" },
  ];
  const record = detail?.myRecord ?? undefined;
  const editing = usePlaceRecordEditor(id, record);
  const { openEditor, setEditError, setViewingReview } = editing;
  const reviewRef = useRef<HTMLButtonElement>(null);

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
  const reviewLink = routes.placeReview(id);
  const visit =
    visitOptions.find((v) => v.value === record.visitStatus) ?? visitOptions[2];
  const VisitIcon = record.visitStatus ? visit.icon : Flag;
  const scope =
    visibilityOptions.find((v) => v.value === record.visibility) ??
    visibilityOptions[0];
  const ScopeIcon = scope.icon;

  return (
    <div className={`place-detail-page ${layoutStyles.root}`}>
      <Link className="place-back" href="/explore">
        <ArrowLeft size={16} />
        장소 둘러보기
      </Link>
      <div className="place-introduction">
        <PlacePhotos place={place} />
        <section className="place-overview">
          <div className="place-topline">
            <span className="place-category">
              <b>{place.primaryType.name}</b>
              {/* With no address, the area shows in the location line instead. */}
              {(place.address ?? place.lotAddress) && regionName(place.region) && (
                <>
                  <i />
                  {regionName(place.region)}
                </>
              )}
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
                type={record.savedPlaceIconCode ?? place.primaryType.iconCode}
                size={25}
              />
              <PenLine size={10} className="place-icon-edit" />
            </button>
            <h1>{place.name}</h1>
            <SaveButton id={id} className="place-save-icon" />
          </div>
          {detail.place.description && <p className="place-overview-description">{detail.place.description}</p>}
          <AddressCopyButton place={place} />
          {record.memo ? (
            <PlaceMemoNote
              key={record.memo}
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
        <MyReviewSummary
          review={review}
          buttonRef={reviewRef}
          onOpen={() => {
            setEditError("");
            setViewingReview(true);
          }}
        />
      )}

      <div className="place-reading-main">
        <TabList
          label="장소 상세 보기"
          idPrefix="place"
          tabs={tabs}
          selected={tab}
          onSelect={(next) => {
            setTab(next);
            // Kept in the address: coming Back from an editor shows the same tab.
            router.replace(routes.place(id, next === "info" ? undefined : next), { scroll: false });
          }}
          className="place-tabs"
        />
        <div role="tabpanel" id={tabPanelId("place", tab)} aria-labelledby={tabId("place", tab)}>
          {tab === "info" ? (
            <PlaceLocation place={place} nearby />
          ) : tab === "posts" ? (
            <PlacePosts placeId={id} viewerId={profile?.id} />
          ) : (
            <FriendReviewsTab placeId={id} placeName={place.name} />
          )}
        </div>
      </div>

      <PlaceRecordDialogs id={id} record={record} place={place} profile={profile ?? null} editing={editing} />
    </div>
  );
}
