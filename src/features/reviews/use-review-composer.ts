"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMyProfile } from "@/features/profiles/queries";
import { useRecordActions } from "@/features/places/hooks";
import { useUIStore } from "@/shared/ui/provider";
import { usePlace } from "@/features/places/queries";
import type { Schema } from "@/lib/api/types";
import { clearReviewDraft, readReviewDraft, saveReviewDraft } from "@/lib/review-draft";
import { useComposerMedia } from "@/shared/ui/use-composer-media";
type Photo = Schema["MediaRef"];
type Content = { rating: number | null; review: string; photos: Photo[] };

export function useReviewComposer(id: string) {
  const router = useRouter();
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
  const media = useComposerMedia({ photos, onPhotosChange: (photos) => update({ photos }), busy, onError: setError });
  const { setTextOnly, uploadLock } = media;

  useEffect(() => {
    if (!profile || !detail || initialized.current === `${profile.id}/${id}`)
      return;
    initialized.current = `${profile.id}/${id}`;
    const draft = readReviewDraft(window.localStorage, profile.id, id);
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
  }, [id, profile?.id, detail, setTextOnly]);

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
        } catch { }
      }
      notify("장소 이야기를 남겼어요.");
      router.push(`/places/${id}?tab=my`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return {
    ...media,
    router, profile, detailQuery, detail, error,
    restored, setRestored, draftStatus, rating, review, update, submit,
  };
}
