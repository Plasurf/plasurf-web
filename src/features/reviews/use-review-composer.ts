"use client";
import { useLeave } from "@/shared/navigation";
import { routes } from "@/shared/routes";
import { MAX_REVIEW_TEXT, MAX_REVIEW_PHOTOS, reviewVersion } from "@/lib/data/records";
import { textLength } from "@/lib/data/text";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMyProfile } from "@/features/profiles/queries";
import { useRecordActions } from "@/features/places/my-records";
import { useUIStore } from "@/shared/ui/provider";
import { usePlace } from "@/features/places/queries";
import type { MediaRef } from "@/lib/data/types";
import { clearReviewDraft, readReviewDraft, saveReviewDraft } from "./review-draft";
import { useComposerMedia } from "@/shared/ui/use-composer-media";
type Photo = MediaRef;
type Content = { rating: number | null; review: string; photos: Photo[] };

export function useReviewComposer(id: string) {
  const router = useRouter();
  // Closing or saving an edit goes back where the editor was opened from (not a new entry Back would reopen).
  const leave = useLeave(routes.place(id, "my"));
  const { data: profile } = useMyProfile();
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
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
  const [restored, setRestored] = useState(false);
  const [draftStatus, setDraftStatus] = useState<"none" | "saved" | "failed">(
    "none",
  );
  const { rating, review, photos } = content;
  const media = useComposerMedia({ photos, maxPhotos: MAX_REVIEW_PHOTOS, onPhotosChange: (photos) => update({ photos }), busy, onError: setError });
  const { setTextOnly, isUploading } = media;

  const profileId = profile?.id;
  useEffect(() => {
    if (!profileId || !detail || initialized.current === `${profileId}/${id}`)
      return;
    initialized.current = `${profileId}/${id}`;
    const draft = readReviewDraft(window.localStorage, profileId, id);
    const existing = detail.myRecord?.representativeRecord ?? null;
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
  }, [id, profileId, detail, setTextOnly]);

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

  async function submit() {
    const next = contentRef.current;
    const empty = next.rating === null && !textLength(next.review) && !next.photos.length;
    const existing = detail?.myRecord?.representativeRecord;
    // A new review needs content; emptying an existing one deletes it.
    if (!detail || busy || isUploading() || (empty && !existing) || textLength(next.review) > MAX_REVIEW_TEXT)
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
        expectedReview: reviewVersion(existing),
      });
      if (profile) {
        try {
          clearReviewDraft(window.localStorage, profile.id, id);
        } catch { }
      }
      notify(empty ? "리뷰를 삭제했어요. 저장·메모·방문 상태는 그대로예요." : "장소 이야기를 남겼어요.");
      // A new review shows on the place; an edit goes back where it was opened from.
      if (existing) leave();
      else router.replace(routes.place(id, "my"));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return {
    ...media,
    router, leave, profile, detailQuery, detail, error,
    restored, setRestored, draftStatus, rating, review, update, submit,
  };
}
