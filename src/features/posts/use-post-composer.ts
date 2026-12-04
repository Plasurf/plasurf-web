"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MAX_POST_PHOTOS, MAX_POST_TEXT } from "@/lib/data/posts";
import { textLength } from "@/lib/data/text";
import type { MediaRef } from "@/lib/data/types";
import { useMyProfile } from "@/features/profiles/queries";
import { usePlace } from "@/features/places/queries";
import { useUIStore } from "@/shared/ui/provider";
import { useComposerMedia } from "@/shared/ui/use-composer-media";
import { useCreatePost } from "./queries";

/** A new post's text, photos and publishing, for the post editor. */
export function usePostComposer(placeId: string) {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const placeQuery = usePlace(placeId);
  const place = placeQuery.data?.place;
  const placeHref = `/places/${encodeURIComponent(placeId)}?tab=posts`;
  const notify = useUIStore((state) => state.notify);
  const createPost = useCreatePost();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<MediaRef[]>([]);
  const [error, setError] = useState("");
  const [published, setPublished] = useState(false);
  const publishLock = useRef(false);
  const busy = createPost.isPending || published;
  const media = useComposerMedia({ photos, maxPhotos: MAX_POST_PHOTOS, onPhotosChange: setPhotos, busy, onError: setError });
  // Counted like the server: trimmed, NFC, code points (공통 입력 기준).
  const textCount = textLength(text);
  const tooLong = textCount > MAX_POST_TEXT;
  const hasContent = textCount > 0 || photos.length > 0;

  async function publish() {
    if (!place || !hasContent || tooLong || publishLock.current || media.isUploading()) return;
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

  return { router, profile, placeQuery, place, placeHref, text, setText, photos, error, busy, media, textCount, tooLong, hasContent, publish };
}
