"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMyProfile } from "@/features/profiles/queries";
import { useRecordActions } from "@/features/places/hooks";
import { useUIStore } from "@/shared/ui/provider";
import { api } from "@/lib/api/client";
import { usePlace } from "@/features/places/queries";
import type { Schema } from "@/lib/api/types";
import { preparePostImage } from "@/lib/post-image";
import { clearReviewDraft, readReviewDraft, saveReviewDraft } from "@/lib/review-draft";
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
    router, profile, detailQuery, detail, error, busy, uploading,
    restored, setRestored, textOnly, setTextOnly, dragging, setDragging,
    activePhoto, setActivePhoto, draftStatus, inputRef, captionRef,
    rating, review, photos, update, addPhotos, submit,
  };
}
