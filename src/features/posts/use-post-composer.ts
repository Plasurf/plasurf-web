"use client";
import { useLeave } from "@/shared/navigation";
import { routes } from "@/shared/routes";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_POST_PHOTOS, MAX_POST_TEXT } from "@/lib/data/posts";
import { textLength } from "@/lib/data/text";
import type { MediaRef, Post } from "@/lib/data/types";
import { useMyProfile } from "@/features/profiles/queries";
import { usePlace } from "@/features/places/queries";
import { useUIStore } from "@/shared/ui/provider";
import { useComposerMedia } from "@/shared/ui/use-composer-media";
import { DataError } from "@/lib/data/errors";
import { useCreatePost, useUpdatePost } from "./queries";

/** Writing-key answers that end an attempt (web: 게시글 작성 오류 후 화면 동작). */
const KEY_ENDED: Record<string, string> = {
  IDEMPOTENCY_RESULT_GONE: "이미 올라간 뒤 삭제된 글이에요.",
  IDEMPOTENCY_KEY_CONFLICT: "이전 작성 요청과 내용이 달라요. 내용을 확인한 뒤 다시 올려 주세요.",
};

/**
 * A post's text, photos and publishing, for the post editor. With `editing`
 * it starts from that post and saves an edit; the place stays the same.
 */
export function usePostComposer(placeId: string, editing?: Post) {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const placeQuery = usePlace(placeId);
  const place = placeQuery.data?.place;
  const placeHref = routes.place(placeId, "posts");
  const leave = useLeave(placeHref);
  const notify = useUIStore((state) => state.notify);
  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const [text, setText] = useState(editing?.text ?? "");
  const [photos, setPhotos] = useState<MediaRef[]>(editing?.photos ?? []);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);
  const publishLock = useRef(false);
  const attempt = useRef<{ content: string; key: string }>(undefined);
  const busy = createPost.isPending || updatePost.isPending || published;
  const media = useComposerMedia({ photos, maxPhotos: MAX_POST_PHOTOS, onPhotosChange: setPhotos, busy, onError: setError, startTextOnly: !!editing && !editing.photos.length });
  // Counted like the server: trimmed, NFC, code points (공통 입력 기준).
  const textCount = textLength(text);
  const tooLong = textCount > MAX_POST_TEXT;
  const hasContent = textCount > 0 || photos.length > 0;

  async function publish() {
    if (!place || !hasContent || tooLong || publishLock.current || media.isUploading()) return;
    publishLock.current = true;
    setError("");
    try {
      const photoIds = photos.map(({ id }) => id);
      if (editing) await updatePost.mutateAsync({ postId: editing.id, change: { text: text.trim(), photoIds } });
      else {
        // One key per writing attempt: a retry of the same content reuses it,
        // so a post that went through before the answer got lost isn't doubled.
        const content = JSON.stringify([place.id, text.trim(), photoIds]);
        if (attempt.current?.content !== content) attempt.current = { content, key: crypto.randomUUID() };
        await createPost.mutateAsync({ text: text.trim(), photoIds, placeId: place.id, attemptKey: attempt.current.key });
      }
      setPublished(true);
      notify(editing ? "게시글을 고쳤어요." : "게시글을 올렸어요.");
      // A new post shows on the place; an edit goes back where it was opened from.
      if (editing) leave();
      else router.replace(placeHref);
    } catch (error) {
      const code = error instanceof DataError ? error.code : "";
      // The key's post is gone, or the key went with other content: say so,
      // keep the text and photos, and let the next 올리기 start a new attempt
      // (new key). Other failures keep the key so a retry is not doubled.
      if (code in KEY_ENDED) {
        attempt.current = undefined;
        setError(KEY_ENDED[code]);
      } else setError((error as Error).message);
      publishLock.current = false;
    }
  }

  return { router, leave, profile, placeQuery, place, placeHref, text, setText, photos, error, busy, media, textCount, tooLong, hasContent, publish };
}
