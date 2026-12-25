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
import { useCreatePost, useUpdatePost } from "./queries";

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
      setError((error as Error).message);
      publishLock.current = false;
    }
  }

  return { router, leave, profile, placeQuery, place, placeHref, text, setText, photos, error, busy, media, textCount, tooLong, hasContent, publish };
}
