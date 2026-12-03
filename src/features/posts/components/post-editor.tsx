"use client";

import { MAX_POST_TEXT } from "@/lib/data/posts";
import { textLength } from "@/lib/data/text";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, MapPin } from "lucide-react";
import { useMyProfile } from "@/features/profiles/queries";
import { usePlace } from "@/features/places/queries";
import composerStyles from "@/features/reviews/components/review-composer.module.css";
import { mockMode } from "@/lib/api/runtime";
import type { Schema } from "@/lib/api/types";
import { Avatar, EmptyState, Loading } from "@/shared/ui/components";
import { ComposerMedia } from "@/shared/ui/composer-media";
import { useUIStore } from "@/shared/ui/provider";
import { useComposerMedia } from "@/shared/ui/use-composer-media";
import { useCreatePost } from "../queries";

export function PostEditor({ placeId }: { placeId: string }) {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const placeQuery = usePlace(mockMode ? placeId : "");
  const place = placeQuery.data?.place;
  const placeHref = `/places/${encodeURIComponent(placeId)}?tab=posts`;
  const notify = useUIStore((state) => state.notify);
  const createPost = useCreatePost();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<Schema["MediaRef"][]>([]);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);
  const publishLock = useRef(false);
  const busy = createPost.isPending || published;
  const media = useComposerMedia({ photos, onPhotosChange: setPhotos, busy, onError: setError });
  // Counted like the server: trimmed, NFC, code points (공통 입력 기준).
  const textCount = textLength(text);
  const tooLong = textCount > MAX_POST_TEXT;
  const hasContent = textCount > 0 || photos.length > 0;

  async function publish() {
    if (!place || !hasContent || tooLong || publishLock.current || media.uploadLock.current) return;
    publishLock.current = true;
    setError("");
    try {
      await createPost.mutateAsync({ text: text.trim(), photoIds: photos.map(({ id }) => id), placeId: place.id });
      setPublished(true);
      notify("게시글을 올렸어요.");
      router.replace(placeHref);
    } catch (error) {
      setError((error as Error).message);
      publishLock.current = false;
    }
  }

  if (!mockMode) {
    return <EmptyState title="게시글 작성은 미리보기에서 이용할 수 있어요" description="" action={<Link href="/" className="button secondary">홈으로</Link>} />;
  }
  if (!place) {
    return (
      <div className={`post-page post-loading ${composerStyles.root}`}>
        {placeQuery.error ? (
          <EmptyState
            title="장소를 불러오지 못했어요"
            description={placeQuery.error.message}
            action={<Link href="/posts/new" className="button secondary">장소 다시 고르기</Link>}
          />
        ) : <Loading text="장소를 불러오는 중…" />}
      </div>
    );
  }

  return (
    <div className={`post-page ${composerStyles.root}`}>
      <header className="post-topbar">
        <button type="button" className="post-back" disabled={busy || media.uploading} onClick={() => router.replace(placeHref)} aria-label="작성을 닫고 장소로 돌아가기">
          <ArrowLeft size={23} />
          <span>닫기</span>
        </button>
        <h1>새 게시글</h1>
        <button type="submit" form="feed-post-form" className="post-publish" disabled={busy || media.uploading || !hasContent || tooLong}>
          {busy ? "올리는 중…" : "공유하기"}
        </button>
      </header>
      <input
        ref={media.inputRef}
        className="visually-hidden"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={busy || media.uploading}
        aria-label="게시글 사진 선택"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void media.addPhotos(files);
        }}
      />
      <div className={`post-workspace ${media.textOnly ? "post-text-only" : ""}`}>
        <ComposerMedia composer={media} hint="이 장소에서의 순간을 사진으로 남겨보세요." />
        <form id="feed-post-form" className="post-caption-panel" onSubmit={(event) => { event.preventDefault(); void publish(); }}>
          <div className="post-author">
            <Avatar name={profile?.nickname ?? profile?.username ?? "나"} photo={profile?.photo} />
            <div><strong>{profile?.username}</strong><span>{profile?.nickname}</span></div>
          </div>
          <div className="post-location">
            <MapPin size={20} aria-hidden="true" />
            <div><strong>{place.name}</strong><span>{place.address}</span></div>
          </div>
          <textarea
            ref={media.captionRef}
            className="post-caption"
            aria-label="게시글 내용"
            aria-describedby="feed-post-count"
            placeholder="이 장소에서 있었던 일을 남겨보세요…"
            value={text}
            aria-invalid={tooLong || undefined}
            disabled={busy}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="post-caption-tools">
            <button type="button" className="post-add-media" disabled={busy || media.uploading || photos.length >= 10} onClick={() => media.inputRef.current?.click()} aria-label="사진 추가">
              <ImagePlus size={22} />
              <span>{media.uploading ? "사진을 불러오는 중…" : photos.length ? `사진 ${photos.length}장` : "사진 추가"}</span>
            </button>
            <span id="feed-post-count" className={tooLong ? "field-error" : undefined}>
              {textCount.toLocaleString()} / {MAX_POST_TEXT.toLocaleString()}
            </span>
          </div>
          {error && <p className="field-error post-error" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}
