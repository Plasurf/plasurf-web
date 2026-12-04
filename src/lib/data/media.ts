import { api, ok, transport } from "../api/client";
import { mediaUrl } from "../api/media";
import { DataError } from "./errors";
import { dataClient } from "./run";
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

/** Why the server refused an uploaded image, as a message to show. */
const UPLOAD_FAILURE: Record<string, DataError> = {
  UNSUPPORTED_TYPE: new DataError("IMAGE_TYPE_UNSUPPORTED", "JPG, PNG, WebP, HEIC 사진을 선택해 주세요. 움직이는 이미지는 올릴 수 없어요.", "invalid"),
  TOO_LARGE: new DataError("IMAGE_TOO_LARGE", "사진은 한 장당 20MB 이하로 선택해 주세요.", "invalid"),
  PROCESSING_FAILED: new DataError("IMAGE_CONVERSION_FAILED", "사진을 변환하지 못했어요. 다시 올리거나 다른 사진을 선택해 주세요.", "unavailable"),
};

/** How long to wait for the server to check and convert an upload. */
const STATUS_POLL_MS = 300;
const STATUS_POLL_LIMIT = 100;

export const media = dataClient<MediaClient>("media", {
  async upload(file) {
    // 1. The API issues an upload address after checking the declared type and size.
    const issued = await ok(api.POST("/media/uploads", { body: { contentType: declaredImageType(file), sizeBytes: file.size } }));
    // 2. The file goes straight to object storage.
    let sent: Response;
    try {
      sent = await transport(new Request(issued.upload.url, { method: issued.upload.method, headers: issued.upload.headers, body: file }));
    } catch {
      throw new DataError("NETWORK_UNAVAILABLE", "사진을 올리지 못했어요. 연결을 확인하고 다시 시도해 주세요.", "unavailable");
    }
    if (!sent.ok) throw new DataError("UPLOAD_FAILED", "사진을 올리지 못했어요. 다시 시도해 주세요.", "unavailable");
    // 3. The server checks the real format and converts it; wait until it is ready.
    for (let tries = 0; tries < STATUS_POLL_LIMIT; tries++) {
      const status = await ok(api.GET("/media/{mediaId}", { params: { path: { mediaId: issued.mediaId } } }));
      if (status.status === "ready" && status.previewPath) return { id: status.mediaId, url: await mediaUrl(status.previewPath) };
      if (status.status === "failed") throw UPLOAD_FAILURE[status.errorCode ?? "PROCESSING_FAILED"];
      if (status.status === "deleting") throw new DataError("MEDIA_NOT_AVAILABLE", "사진을 다시 올려 주세요.", "conflict");
      await new Promise((resolve) => setTimeout(resolve, STATUS_POLL_MS));
    }
    throw new DataError("IMAGE_CONVERSION_FAILED", "사진 처리가 늦어지고 있어요. 잠시 후 다시 시도해 주세요.", "unavailable");
  },
});
