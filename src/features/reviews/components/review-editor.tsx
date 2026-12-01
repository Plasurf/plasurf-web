"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Globe,
  ImagePlus,
  Images,
  LockKeyhole,
  MapPin,
  Plus,
  UsersRound,
  X,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { usePlace } from "@/features/places/queries";
import type { Schema } from "@/lib/api/types";
import { preparePostImage } from "@/lib/post-image";
import {
  clearReviewDraft,
  readReviewDraft,
  saveReviewDraft,
} from "@/lib/review-draft";
import { usePlasurf } from "@/shared/session/use-plasurf";
import { Avatar, EmptyState, Loading } from "@/shared/ui/components";
import { StarRating } from "@/features/reviews/components/star-rating";

type Photo = Schema["MediaRef"];
type Content = { rating: number | null; review: string; photos: Photo[] };

export function ReviewEditor({ id }: { id: string }) {
  const router = useRouter();
  const { profile, records, patchRecord, notify } = usePlasurf();
  const detailQuery = usePlace(id);
  const detail = detailQuery.data;
  const initialized = useRef("");
  const [error, setError] = useState("");
  const [content, setContent] = useState<Content>({
    rating: null,
    review: "",
    photos: [],
  });
  const contentRef = useRef(content);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restored, setRestored] = useState(false);
  const [textOnly, setTextOnly] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);
  const [draftStatus, setDraftStatus] = useState<"none" | "saved" | "failed">(
    "none",
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const uploadLock = useRef(false);
  const { rating, review, photos } = content;

  useEffect(() => {
    if (!profile || !detail || initialized.current === `${profile.id}/${id}`)
      return;
    initialized.current = `${profile.id}/${id}`;
    const draft = readReviewDraft(window.localStorage, profile.id, id);
    const existing = detail.myRecord.representativeRecord;
    const next: Content = {
      rating: draft ? draft.rating : (existing?.rating ?? null),
      review: draft ? draft.review : (existing?.review ?? ""),
      photos: draft?.photos ?? existing?.photos ?? [],
    };
    contentRef.current = next;
    setContent(next);
    setTextOnly(
      !next.photos.length &&
        (!!next.review || next.rating !== null || !!existing),
    );
    setRestored(!!draft);
    setDraftStatus(draft ? "saved" : "none");
  }, [id, profile?.id, detail]);

  function update(patch: Partial<Content>) {
    const next = { ...contentRef.current, ...patch };
    contentRef.current = next;
    setContent(next);
    if (!profile) return;
    try {
      saveReviewDraft(window.localStorage, profile.id, id, next);
      setDraftStatus("saved");
    } catch {
      setDraftStatus("failed");
    }
  }

  async function addPhotos(files: File[]) {
    if (!files.length || uploadLock.current || busy) return;
    if (files.length + contentRef.current.photos.length > 10) {
      setError("사진은 최대 10장까지 올릴 수 있어요.");
      return;
    }
    uploadLock.current = true;
    setUploading(true);
    setError("");
    const added: Photo[] = [];
    try {
      for (const file of files) {
        const prepared = await preparePostImage(file);
        const uploaded = await api.uploadMedia(prepared.file);
        added.push({ id: uploaded.id, url: prepared.url });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (added.length) {
        const previous = contentRef.current.photos;
        update({ photos: [...previous, ...added] });
        setActivePhoto(previous.length);
        setTextOnly(false);
      }
      setUploading(false);
      uploadLock.current = false;
    }
  }

  async function submit() {
    const next = contentRef.current;
    if (
      !detail ||
      busy ||
      uploadLock.current ||
      (next.rating === null && !next.review.trim() && !next.photos.length)
    )
      return;
    setBusy(true);
    setError("");
    try {
      await patchRecord(id, {
        representativeRecord: {
          rating: next.rating,
          review: next.review.trim() || null,
          photoIds: next.photos.map((p) => p.id),
        },
      });
      if (profile) {
        try {
          clearReviewDraft(window.localStorage, profile.id, id);
        } catch {}
      }
      notify("장소 이야기를 남겼어요.");
      router.push(`/places/${id}?tab=my`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if ((error || detailQuery.error) && !detail)
    return (
      <div className="post-page post-loading">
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
      <div className="post-page post-loading">
        <Loading text="게시물을 준비하고 있어요" />
      </div>
    );
  const record = records[id] ?? detail.myRecord;
  const existing = detail.myRecord.representativeRecord;
  const hasContent = rating !== null || !!review.trim() || !!photos.length;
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
  const photoIndex = Math.min(activePhoto, Math.max(0, photos.length - 1));
  const leave = () => router.push(`/places/${id}?tab=my`);

  return (
    <div className="post-page">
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
        <h1>{existing ? "게시물 수정" : "새 게시물"}</h1>
        <button
          type="submit"
          form="post-form"
          className="post-publish"
          disabled={busy || uploading || !hasContent}
        >
          {busy
            ? "저장 중…"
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
        accept="image/jpeg,image/png,image/webp"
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
        {!textOnly && (
          <section
            className={`post-media ${dragging ? "is-dragging" : ""}`}
            aria-label="게시물 사진"
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy && !uploading) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void addPhotos(Array.from(e.dataTransfer.files));
            }}
          >
            {photos.length ? (
              <>
                <img
                  className="post-photo"
                  src={photos[photoIndex].url}
                  alt={`게시물 사진 ${photoIndex + 1}`}
                />
                <span className="post-photo-count">
                  {photoIndex + 1} / {photos.length}
                </span>
                <button
                  type="button"
                  className="post-photo-remove"
                  disabled={busy || uploading}
                  aria-label={`사진 ${photoIndex + 1} 삭제`}
                  onClick={() => {
                    update({
                      photos: photos.filter((_, i) => i !== photoIndex),
                    });
                    setActivePhoto(Math.max(0, photoIndex - 1));
                  }}
                >
                  <X size={19} />
                </button>
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="post-photo-prev"
                      aria-label="이전 사진"
                      onClick={() =>
                        setActivePhoto(
                          (photoIndex - 1 + photos.length) % photos.length,
                        )
                      }
                    >
                      <ChevronLeft size={21} />
                    </button>
                    <button
                      type="button"
                      className="post-photo-next"
                      aria-label="다음 사진"
                      onClick={() =>
                        setActivePhoto((photoIndex + 1) % photos.length)
                      }
                    >
                      <ChevronRight size={21} />
                    </button>
                  </>
                )}
                <div className="post-photo-tray">
                  {photos.map((photo, index) => (
                    <button
                      type="button"
                      key={photo.id}
                      aria-label={`사진 ${index + 1} 보기`}
                      aria-pressed={index === photoIndex}
                      onClick={() => setActivePhoto(index)}
                    >
                      <img src={photo.url} alt="" />
                    </button>
                  ))}
                  {photos.length < 10 && (
                    <button
                      type="button"
                      className="post-photo-add"
                      aria-label="사진 추가"
                      disabled={busy || uploading}
                      onClick={() => inputRef.current?.click()}
                    >
                      <Plus size={23} />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="post-media-empty">
                <Images size={64} strokeWidth={1} />
                <h2>사진을 여기에 놓으세요</h2>
                <p>이 장소에서의 순간을 함께 남겨보세요.</p>
                <button
                  type="button"
                  className="button"
                  disabled={busy || uploading}
                  onClick={() => inputRef.current?.click()}
                >
                  사진 선택
                </button>
                <button
                  type="button"
                  className="post-write-only"
                  disabled={busy || uploading}
                  onClick={() => {
                    setTextOnly(true);
                    captionRef.current?.focus();
                  }}
                >
                  사진 없이 글 쓰기
                </button>
              </div>
            )}
            {uploading && (
              <div className="post-uploading" role="status">
                <Loading text="사진을 불러오는 중" />
              </div>
            )}
          </section>
        )}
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
            maxLength={2000}
            onChange={(e) => update({ review: e.target.value })}
            placeholder="이곳에서의 이야기를 남겨보세요…"
            aria-describedby="post-caption-count"
          />
          <div className="post-caption-tools">
            <button
              type="button"
              className="post-add-media"
              disabled={busy || uploading || photos.length >= 10}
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
            <span id="post-caption-count">
              {review.length.toLocaleString()} / 2,000
            </span>
          </div>
          <div className="post-location">
            <MapPin size={20} strokeWidth={1.6} />
            <div>
              <strong>{detail.place.name}</strong>
              <span>{detail.place.address}</span>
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
