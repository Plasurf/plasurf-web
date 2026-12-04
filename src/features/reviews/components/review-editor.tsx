"use client";
import { routes } from "@/shared/routes";
import { placeLocationText } from "@/features/places/location";
import { IMAGE_ACCEPT } from "@/lib/data/media";
import { MAX_REVIEW_PHOTOS, MAX_REVIEW_TEXT } from "@/lib/data/records";
import { textLength } from "@/lib/data/text";
import { emptyPlaceRecord } from "@/lib/data/place-record";
import layoutStyles from "./review-composer.module.css";

import { useReviewComposer } from "../use-review-composer";
import { ComposerMedia } from "@/shared/ui/composer-media";

import Link from "next/link";

import { ArrowLeft, Check, CheckCheck, Globe, ImagePlus, LockKeyhole, MapPin, UsersRound } from "lucide-react";

import { Avatar, EmptyState, Loading } from "@/shared/ui/components";
import { StarRating } from "@/features/reviews/components/star-rating";

export function ReviewEditor({ id }: { id: string }) {
  const composer = useReviewComposer(id);
  const {
    router, profile, detailQuery, detail, error, busy, uploading,
    restored, setRestored, textOnly, setActivePhoto, draftStatus,
    inputRef, captionRef, rating, review, photos, update, addPhotos, submit,
  } = composer;
  if ((error || detailQuery.error) && !detail)
    return (
      <div className={`post-page post-loading ${layoutStyles.root}`}>
        <EmptyState
          title="장소를 불러오지 못했어요"
          description={error || detailQuery.error?.message || ""}
          action={
            <Link href="/explore" className="button secondary">
              장소 둘러보기
            </Link>
          }
        />
      </div>
    );
  if (!detail)
    return (
      <div className={`post-page post-loading ${layoutStyles.root}`}>
        <Loading text="게시물을 준비하고 있어요" />
      </div>
    );
  // The editor is members only; a guest never gets here without a record.
  const record = detail.myRecord ?? emptyPlaceRecord(detail.place.id);
  const existing = record.representativeRecord;
  // Counted like the server: trimmed, NFC, code points (공통 입력 기준).
  const reviewLength = textLength(review);
  const tooLong = reviewLength > MAX_REVIEW_TEXT;
  const hasContent = rating !== null || reviewLength > 0 || !!photos.length;
  // Emptying an existing review deletes it (policy: 대표 리뷰).
  const deleting = !hasContent && !!existing;
  const visibility = record.visibility ?? "public";
  const VisibilityIcon =
    visibility === "private"
      ? LockKeyhole
      : visibility === "closeFriends"
        ? UsersRound
        : Globe;
  const visibilityLabel =
    visibility === "private"
      ? "나만 보기"
      : visibility === "closeFriends"
        ? "친한 친구"
        : "전체 공개";
  const leave = () => router.push(routes.place(id, "my"));

  return (
    <div className={`post-page ${layoutStyles.root}`}>
      <header className="post-topbar">
        <button
          type="button"
          className="post-back"
          onClick={leave}
          disabled={busy || uploading}
          aria-label="작성을 닫고 장소로 돌아가기"
        >
          <ArrowLeft size={23} />
          <span>닫기</span>
        </button>
        <h1>{existing ? "장소 리뷰 수정" : "새 장소 리뷰"}</h1>
        <button
          type="submit"
          form="post-form"
          className="post-publish"
          disabled={busy || uploading || tooLong || (!hasContent && !existing)}
        >
          {busy
            ? "저장 중…"
            : deleting
              ? "리뷰 삭제"
              : existing
              ? "완료"
              : visibility === "private"
                ? "저장하기"
                : "공유하기"}
        </button>
      </header>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        disabled={busy || uploading}
        aria-label="게시물에 올릴 사진 선택"
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = "";
          void addPhotos(files);
        }}
      />
      <div className={`post-workspace ${textOnly ? "post-text-only" : ""}`}>
        <ComposerMedia composer={composer} hint="이 장소에서의 순간을 함께 남겨보세요." />
        <form
          id="post-form"
          className="post-caption-panel"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="post-author">
            <Avatar name={profile?.nickname ?? "나"} photo={profile?.photo} />
            <div>
              <strong>{profile?.username}</strong>
              <span>{profile?.nickname}</span>
            </div>
            <span className="post-author-visibility">
              <VisibilityIcon size={14} />
              {visibilityLabel}
            </span>
          </div>
          {restored && (
            <div className="post-draft-restored">
              <span>
                <Check size={14} />
                작성하던 글을 불러왔어요.
              </span>
              <button
                type="button"
                disabled={busy || uploading}
                onClick={() => {
                  update({
                    rating: existing?.rating ?? null,
                    review: existing?.review ?? "",
                    photos: existing?.photos ?? [],
                  });
                  setActivePhoto(0);
                  setRestored(false);
                }}
              >
                되돌리기
              </button>
            </div>
          )}
          <label className="visually-hidden" htmlFor="post-caption">
            게시물 문구
          </label>
          <textarea
            ref={captionRef}
            id="post-caption"
            className="post-caption"
            value={review}
            disabled={busy}
            aria-invalid={tooLong || undefined}
            onChange={(e) => update({ review: e.target.value })}
            placeholder="이곳에서의 이야기를 남겨보세요…"
            aria-describedby="post-caption-count"
          />
          <div className="post-caption-tools">
            <button
              type="button"
              className="post-add-media"
              disabled={busy || uploading || photos.length >= MAX_REVIEW_PHOTOS}
              onClick={() => inputRef.current?.click()}
              aria-label="사진 추가"
            >
              <ImagePlus size={22} />
              <span>
                {uploading
                  ? "사진을 불러오는 중…"
                  : photos.length
                    ? `사진 ${photos.length}장`
                    : "사진 추가"}
              </span>
            </button>
            <span id="post-caption-count" className={tooLong ? "field-error" : undefined}>
              {reviewLength.toLocaleString()} / {MAX_REVIEW_TEXT.toLocaleString()}
            </span>
          </div>
          <div className="post-location">
            <MapPin size={20} strokeWidth={1.6} />
            <div>
              <strong>{detail.place.name}</strong>
              <span>{placeLocationText(detail.place)?.text}</span>
            </div>
            <Check size={17} />
          </div>
          <fieldset className="post-rating" disabled={busy}>
            <legend className="visually-hidden">별점</legend>
            <StarRating
              value={rating}
              onChange={(value) => update({ rating: value })}
            />
          </fieldset>
          {error && (
            <p className="field-error post-error" role="alert">
              {error}
            </p>
          )}
          <div className="post-draft-footer" role="status">
            {draftStatus === "saved" ? (
              <>
                <CheckCheck size={14} />
                <span>임시저장됨</span>
              </>
            ) : draftStatus === "failed" ? (
              <span className="field-error">
                임시저장을 사용할 수 없어요. 페이지를 닫기 전에 게시물을 저장해
                주세요.
              </span>
            ) : (
              <span>작성 중인 내용은 자동으로 보관돼요.</span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
