"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api/client";
import type { Schema } from "@/lib/api/types";
import { preparePostImage } from "@/lib/post-image";

type Photo = Schema["MediaRef"];

export function useComposerMedia({ photos, onPhotosChange, busy, onError }: {
  photos: Photo[];
  onPhotosChange: (photos: Photo[]) => void;
  busy: boolean;
  onError: (message: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [textOnly, setTextOnly] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const uploadLock = useRef(false);

  async function addPhotos(files: File[]) {
    if (!files.length || busy || uploadLock.current) return;
    if (photos.length + files.length > 10) {
      onError("사진은 최대 10장까지 올릴 수 있어요.");
      return;
    }
    uploadLock.current = true;
    setUploading(true);
    onError("");
    const added: Photo[] = [];
    try {
      for (const file of files) {
        const prepared = await preparePostImage(file);
        const uploaded = await api.uploadMedia(prepared.file);
        added.push({ id: uploaded.id, url: prepared.url });
      }
    } catch (error) {
      onError((error as Error).message);
    } finally {
      if (added.length) {
        onPhotosChange([...photos, ...added]);
        setActivePhoto(photos.length);
        setTextOnly(false);
      }
      setUploading(false);
      uploadLock.current = false;
    }
  }

  function removePhoto(index: number) {
    if (busy || uploadLock.current) return;
    onPhotosChange(photos.filter((_, position) => position !== index));
    setActivePhoto(Math.max(0, index - 1));
  }

  return {
    photos, busy, uploading, textOnly, setTextOnly, dragging, setDragging,
    activePhoto, setActivePhoto, inputRef, captionRef, uploadLock, addPhotos, removePhoto,
  };
}
