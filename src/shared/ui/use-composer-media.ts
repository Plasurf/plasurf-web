"use client";

import { useRef, useState } from "react";
import type { MediaRef } from "@/lib/data/types";
import { imageProblem, media } from "@/lib/data/media";

type Photo = MediaRef;

export function useComposerMedia({ photos, maxPhotos, onPhotosChange, busy, onError, startTextOnly = false }: {
  photos: Photo[];
  /** The content's photo limit (policy: 10 for reviews and posts). */
  maxPhotos: number;
  onPhotosChange: (photos: Photo[]) => void;
  busy: boolean;
  onError: (message: string) => void;
  /** Open without the photo area (editing something that has no photos). */
  startTextOnly?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [textOnly, setTextOnly] = useState(startTextOnly);
  const [dragging, setDragging] = useState(false);
  const [activePhoto, setActivePhoto] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const uploadLock = useRef(false);

  async function addPhotos(files: File[]) {
    if (!files.length || busy || uploadLock.current) return;
    if (photos.length + files.length > maxPhotos) {
      onError(`사진은 최대 ${maxPhotos}장까지 올릴 수 있어요.`);
      return;
    }
    uploadLock.current = true;
    setUploading(true);
    onError("");
    const added: Photo[] = [];
    try {
      for (const file of files) {
        const problem = imageProblem(file);
        if (problem) throw new Error(problem);
        added.push(await media.upload(file));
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

  /** True while photos are still uploading (checked when publishing). */
  function isUploading() {
    return uploadLock.current;
  }

  function removePhoto(index: number) {
    if (busy || uploadLock.current) return;
    onPhotosChange(photos.filter((_, position) => position !== index));
    setActivePhoto(Math.max(0, index - 1));
  }

  return {
    photos, busy, uploading, textOnly, setTextOnly, dragging, setDragging,
    activePhoto, setActivePhoto, inputRef, captionRef, isUploading, addPhotos, removePhoto,
  };
}
