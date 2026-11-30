"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Globe,
  LockKeyhole,
  MapPin,
  PenLine,
  Star,
  UsersRound,
} from "lucide-react";
import { api } from "@/lib/api/client";
import type { PlaceDetail } from "@/lib/api/types";
import {
  clearReviewDraft,
  readReviewDraft,
  saveReviewDraft,
} from "@/lib/review-draft";
import { usePlasurf } from "./provider";
import { EmptyState, Loading } from "./ui";
import { StarRating } from "./star-rating";

export function ReviewEditor({ id }: { id: string }) {
  const router = useRouter();
  const { profile, records, patchRecord, notify } = usePlasurf();
  const [detail, setDetail] = useState<PlaceDetail>();
  const [error, setError] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState("");
  const [busy, setBusy] = useState(false);
  const [restored, setRestored] = useState(false);
  const [draftStatus, setDraftStatus] = useState<"none" | "saved" | "failed">(
    "none",
  );
  useEffect(() => {
    if (!profile) return;
    let active = true;
    api
      .place(id)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        const draft = readReviewDraft(window.localStorage, profile.id, id);
        setRating(
          draft
            ? draft.rating
            : (d.myRecord.representativeRecord?.rating ?? null),
        );
        setReview(
          draft
            ? draft.review
            : (d.myRecord.representativeRecord?.review ?? ""),
        );
        setRestored(!!draft);
        setDraftStatus(draft ? "saved" : "none");
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, profile?.id]);
  function update(nextRating: number | null, nextReview: string) {
    setRating(nextRating);
    setReview(nextReview);
    if (!profile) return;
    try {
      saveReviewDraft(window.localStorage, profile.id, id, {
        rating: nextRating,
        review: nextReview,
      });
      setDraftStatus("saved");
    } catch {
      setDraftStatus("failed");
    }
  }
  async function submit() {
    if (!detail || busy) return;
    setBusy(true);
    setError("");
    try {
      await patchRecord(id, {
        representativeRecord: { rating, review: review.trim() || null },
      });
      if (profile) {
        try {
          clearReviewDraft(window.localStorage, profile.id, id);
        } catch {}
      }
      notify("리뷰를 저장했어요.");
      router.push(`/places/${id}?tab=my`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  if (error && !detail)
    return (
      <div className="review-page">
        <EmptyState
          title="장소를 불러오지 못했어요"
          description={error}
          action={
            <Link href="/explore" className="button secondary">
              장소 둘러보기
            </Link>
          }
        />
      </div>
    );
  if (!detail) return <Loading text="리뷰를 쓸 공간을 준비하고 있어요" />;
  const record = records[id] ?? detail.myRecord;
  const existing = detail.myRecord.representativeRecord;
  const hasContent =
    rating !== null || !!review.trim() || !!existing?.photos.length;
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
        ? "친한 친구 공개"
        : "전체 공개";
  const leave = () => router.push(`/places/${id}?tab=my`);
  return (
    <div className="review-page">
      <header className="review-topbar">
        <button className="review-back" onClick={leave} disabled={busy}>
          <ArrowLeft size={20} />
          장소로 돌아가기
        </button>
        <Link href="/" className="review-brand">
          <img src="/brand/logo-mono.svg" alt="Plasurf" />
        </Link>
        <span
          className={`review-draft-status ${draftStatus === "failed" ? "error" : ""}`}
        >
          {draftStatus === "saved" ? (
            <>
              <CheckCheck size={16} />
              임시저장됨
            </>
          ) : draftStatus === "failed" ? (
            "브라우저 임시저장을 사용할 수 없어요"
          ) : (
            "나만의 장소 이야기"
          )}
        </span>
      </header>
      <div className="review-workspace">
        <div className="review-intro">
          <span className="section-kicker">YOUR PLACE, YOUR STORY</span>
          <h1>
            {existing
              ? "이곳의 기억을 다듬어 볼까요?"
              : "이곳에서의 시간을 남겨보세요."}
          </h1>
          <p>좋았던 순간도, 아쉬웠던 점도. 나의 경험을 편하게 적어 주세요.</p>
        </div>
        <div className="review-place-context">
          <img src={detail.place.photo?.url} alt="" />
          <div>
            <span>{detail.place.primaryType.name}</span>
            <h2>{detail.place.name}</h2>
            <p>
              <MapPin size={13} />
              {detail.place.address}
            </p>
          </div>
          <span className="review-context-badge">
            <PenLine size={15} />
            {existing ? "리뷰 수정" : "리뷰 작성"}
          </span>
        </div>
        {restored && (
          <div className="review-restored">
            <span>
              <Check size={16} />
              작성하던 내용을 불러왔어요.
            </span>
            <button
              type="button"
              onClick={() => {
                update(existing?.rating ?? null, existing?.review ?? "");
                setRestored(false);
              }}
            >
              기존 리뷰로 되돌리기
            </button>
          </div>
        )}
        <form
          id="review-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <section className="review-rating-section">
            <div className="review-section-heading">
              <h2>이 장소, 어떠셨나요?</h2>
              <span>선택</span>
            </div>
            <StarRating value={rating} onChange={(v) => update(v, review)} />
          </section>
          <section className="review-writing-section">
            <div className="review-section-heading">
              <label htmlFor="review-body">
                기억에 남는 이야기를 들려주세요.
              </label>
              <span>{review.length.toLocaleString()} / 2,000</span>
            </div>
            <div className="review-writing-box">
              <textarea
                id="review-body"
                value={review}
                onChange={(e) => update(rating, e.target.value)}
                maxLength={2000}
                placeholder="공간의 분위기는 어땠나요?\n특히 좋았던 점이나, 다음에 들를 사람에게 알려주고 싶은 이야기를 적어 주세요."
                aria-describedby="review-writing-hint"
              />
              <div className="review-writing-bottom">
                <span id="review-writing-hint">
                  짧은 한 줄도 좋아요. 별점과 글은 각각 선택할 수 있어요.
                </span>
                <PenLine size={17} />
              </div>
            </div>
            {existing?.photos.length ? (
              <div className="review-existing-photos">
                <p>기존 리뷰의 사진도 함께 보관돼요.</p>
                <div>
                  {existing.photos.map((p) => (
                    <img key={p.id} src={p.url} alt="기존 리뷰에 첨부된 사진" />
                  ))}
                </div>
              </div>
            ) : null}
          </section>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="review-visibility-note">
            <VisibilityIcon size={17} />
            <span>
              이 리뷰는 <strong>{visibilityLabel}</strong>로 남겨져요.
              <small>
                공개 범위와 개인 메모는 장소 상세에서 설정할 수 있어요.
              </small>
            </span>
          </div>
        </form>
      </div>
      <footer className="review-bottom-bar">
        <div>
          <span>
            <Star size={15} />
            {rating?.toFixed(1) ?? "별점 없이"}
            {review.trim()
              ? ` · ${review.trim().length.toLocaleString()}자 작성`
              : ""}
          </span>
          <div>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={leave}
            >
              나중에 쓰기
            </button>
            <button
              type="submit"
              form="review-form"
              className="button"
              disabled={busy || !hasContent}
            >
              {busy
                ? "저장 중…"
                : existing
                  ? "리뷰 수정 완료"
                  : "리뷰 저장하기"}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
