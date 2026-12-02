"use client";
import { ChevronLeft, ChevronRight, Images, Plus, X } from "lucide-react";
import { Loading } from "@/shared/ui/components";
import type { useComposerMedia } from "./use-composer-media";
export function ComposerMedia({ composer, hint }: { composer: ReturnType<typeof useComposerMedia>; hint: string }) {
  const { textOnly, dragging, busy, uploading, setDragging, addPhotos, photos, removePhoto, setActivePhoto, inputRef, setTextOnly, captionRef, activePhoto } = composer;
  const photoIndex = Math.min(activePhoto, Math.max(0, photos.length - 1));
  if (textOnly) return null;
  return (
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
            onClick={() => removePhoto(photoIndex)}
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
          <p>{hint}</p>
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
  );
}
