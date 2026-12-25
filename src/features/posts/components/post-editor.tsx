"use client";
import { routes } from "@/shared/routes";
import { IMAGE_ACCEPT } from "@/lib/data/media";
import { MAX_POST_PHOTOS, MAX_POST_TEXT } from "@/lib/data/posts";
import Link from "next/link";
import { ArrowLeft, ImagePlus, MapPin } from "lucide-react";
import composerStyles from "@/features/reviews/components/review-composer.module.css";
import { Avatar, EmptyState, Loading } from "@/shared/ui/components";
import { ComposerMedia } from "@/shared/ui/composer-media";
import type { Post } from "@/lib/data/types";
import { useMyProfile } from "@/features/profiles/queries";
import { isDataError } from "@/lib/data/errors";
import { usePost } from "../queries";
import { usePostComposer } from "../use-post-composer";
import { placeLocationText } from "@/features/places/location";
/** Edit my post: loads it, then opens the editor filled in. */
export function PostEditScreen({ placeId, postId }: { placeId: string; postId: string }) {
  const { data: post, error, refetch } = usePost(postId);
  const { data: me } = useMyProfile();
  const placeHref = routes.place(placeId, "posts");
  const back = <Link href={placeHref} className="button secondary">장소로 돌아가기</Link>;
  // Only the author edits (API: 게시글 수정): someone else's opens nothing to save.
  const mine = !!post && !!me && post.author.id === me.id;
  if (post && post.place.id === placeId && mine) return <PostEditor key={`${post.id}:${post.version}`} placeId={placeId} editing={post} />;
  return (
    <div className={`post-page post-loading ${composerStyles.root}`}>
      {error && !isDataError(error, "notFound") ? (
        // A passing failure: try again rather than call the post gone.
        <EmptyState
          title="게시글을 불러오지 못했어요"
          description={error.message}
          action={<button type="button" className="button" onClick={() => void refetch()}>다시 시도</button>}
        />
      ) : error || (post && post.place.id !== placeId) ? (
        <EmptyState title="게시글을 찾을 수 없어요" description="삭제됐거나 볼 수 없는 게시글이에요." action={back} />
      ) : post && me ? (
        <EmptyState title="내 게시글만 고칠 수 있어요" description="다른 사람이 쓴 게시글이에요." action={back} />
      ) : <Loading text="게시글을 불러오는 중…" />}
    </div>
  );
}

export function PostEditor({ placeId, editing }: { placeId: string; editing?: Post }) {
  const { leave, profile, placeQuery, place, text, setText, photos, error, busy, media, textCount, tooLong, hasContent, publish } =
    usePostComposer(placeId, editing);
  const { inputRef, captionRef, uploading, textOnly, addPhotos } = media;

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
        <button type="button" className="post-back" disabled={busy || uploading} onClick={leave} aria-label={editing ? "수정을 닫고 장소로 돌아가기" : "작성을 닫고 장소로 돌아가기"}>
          <ArrowLeft size={23} />
          <span>닫기</span>
        </button>
        <h1>{editing ? "게시글 수정" : "새 게시글"}</h1>
        <button type="submit" form="feed-post-form" className="post-publish" disabled={busy || uploading || !hasContent || tooLong}>
          {editing ? (busy ? "저장하는 중…" : "저장") : busy ? "올리는 중…" : "공유하기"}
        </button>
      </header>
      <input
        ref={inputRef}
        className="visually-hidden"
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        disabled={busy || uploading}
        aria-label="게시글 사진 선택"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          void addPhotos(files);
        }}
      />
      <div className={`post-workspace ${textOnly ? "post-text-only" : ""}`}>
        <ComposerMedia composer={media} hint="이 장소에서의 순간을 사진으로 남겨보세요." />
        <form id="feed-post-form" className="post-caption-panel" onSubmit={(event) => { event.preventDefault(); void publish(); }}>
          <div className="post-author">
            <Avatar name={profile?.nickname ?? profile?.username ?? "나"} photo={profile?.photo} />
            <div><strong>{profile?.username}</strong><span>{profile?.nickname}</span></div>
          </div>
          <div className="post-location">
            <MapPin size={20} aria-hidden="true" />
            <div><strong>{place.name}</strong><span>{placeLocationText(place)?.text}</span></div>
          </div>
          <textarea
            ref={captionRef}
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
            <button type="button" className="post-add-media" disabled={busy || uploading || photos.length >= MAX_POST_PHOTOS} onClick={() => inputRef.current?.click()} aria-label="사진 추가">
              <ImagePlus size={22} />
              <span>{uploading ? "사진을 불러오는 중…" : photos.length ? `사진 ${photos.length}장` : "사진 추가"}</span>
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
