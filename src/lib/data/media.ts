import { api, ok, transport } from "../api/client";
import { mediaUrl } from "../api/media";
import { DataError } from "./errors";
import { dataClient } from "./run";
import type { MediaRef } from "./types";

// Image upload rules (product policy: 이미지 업로드와 변환).

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/**
 * For file inputs. HEIC is left out on purpose: iPhone browsers then hand over
 * a JPEG of the photo (the API takes no HEIC; policy: 이미지 업로드와 변환).
 */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
/** 20 MiB per image, counted as 20 × 1,024 × 1,024 bytes. */
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
/** And at most 50 million pixels (width × height); the server checks it. */
export const MAX_IMAGE_PIXELS = 50_000_000;

export const HEIC_GUIDE = "HEIC 사진은 올릴 수 없어요. 기기에서 JPG, PNG, WebP로 바꿔 올려 주세요.";
const TYPE_GUIDE = "JPG, PNG, WebP 사진을 선택해 주세요.";
const SIZE_GUIDE = "사진은 한 장당 20MB, 5천만 화소 이하로 선택해 주세요.";

/** A HEIC/HEIF photo by its type, or by its name when the browser gives no type. */
function isHeic(file: { type: string; name?: string }) {
  return /^image\/hei[cf]/.test(file.type) || (!file.type && /\.hei[cf]$/i.test(file.name ?? ""));
}

/** A quick check before uploading; the upload still checks the real format and pixels. */
export function imageProblem(file: { type: string; name?: string; size: number }): string | null {
  if (isHeic(file)) return HEIC_GUIDE;
  if (!IMAGE_TYPES.includes(file.type)) return TYPE_GUIDE;
  if (file.size > MAX_IMAGE_BYTES) return SIZE_GUIDE;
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
  UNSUPPORTED_TYPE: new DataError("IMAGE_TYPE_UNSUPPORTED", `${TYPE_GUIDE} 움직이는 이미지와 HEIC는 올릴 수 없어요.`, "invalid"),
  TOO_LARGE: new DataError("IMAGE_TOO_LARGE", SIZE_GUIDE, "invalid"),
  PROCESSING_FAILED: new DataError("IMAGE_CONVERSION_FAILED", "사진을 변환하지 못했어요. 다시 올리거나 다른 사진을 선택해 주세요.", "unavailable"),
};

/**
 * The upload address limit (60 an hour per account) as a wait to show, from
 * its Retry-After; null for any other error.
 */
function uploadLimit(error: unknown): DataError | null {
  if (!(error instanceof DataError) || error.code !== "MEDIA_UPLOAD_RATE_LIMITED") return null;
  const seconds = error.retryAfterSeconds;
  const wait = seconds === undefined ? "잠시" : seconds < 60 ? `${seconds}초` : `${Math.ceil(seconds / 60)}분`;
  return new DataError(error.code, `사진은 1시간에 60번까지 올릴 수 있어요. ${wait} 뒤에 다시 올려 주세요.`, error.kind, seconds);
}

/** How long to wait for the server to check and convert an upload. */
const STATUS_POLL_MS = 300;
const STATUS_POLL_LIMIT = 100;

export const media = dataClient<MediaClient>("media", {
  async upload(file) {
    // 1. The API issues an upload address after checking the declared type and size.
    const issued = await ok(api.POST("/media/uploads", { body: { contentType: file.type, sizeBytes: file.size } })).catch((error: unknown) => {
      throw uploadLimit(error) ?? error;
    });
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
