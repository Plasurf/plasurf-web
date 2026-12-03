import { mockClient } from "./mock";
import type { MediaRef } from "./types";

// Image upload rules (product policy: 이미지 업로드와 변환).

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
/** For file inputs: some browsers give HEIC files no type, so the extension too. */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,.heic";
/** 20 MB per image, counted as 20 × 1,024 × 1,024 bytes. */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

/** The declared type, reading a type-less `.heic` file as HEIC. */
export function declaredImageType(file: { type: string; name?: string }) {
  if (!file.type && file.name?.toLowerCase().endsWith(".heic")) return "image/heic";
  return file.type;
}

/** A quick check before uploading; the upload still checks the real format. */
export function imageProblem(file: { type: string; name?: string; size: number }): string | null {
  if (!IMAGE_TYPES.includes(declaredImageType(file))) return "JPG, PNG, WebP, HEIC 사진을 선택해 주세요.";
  if (file.size > MAX_IMAGE_BYTES) return "사진은 한 장당 20MB 이하로 선택해 주세요.";
  return null;
}

export type MediaClient = {
  /**
   * Checks the real format (no GIF or animated images), converts it for
   * display without location data, and keeps it for the current profile.
   * The result can be attached to that profile's photo, reviews and posts.
   */
  upload(file: File): Promise<MediaRef>;
};

export const media = mockClient<MediaClient>("media", {
  upload: (store, file) => store.uploadMedia(file),
});
