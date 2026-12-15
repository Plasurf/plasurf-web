import { DataError } from "../../data/errors";
import { imageProblem } from "../../data/media";
import type { MockEngine } from "../../mock/engine";
import { requireMember } from "./params";
import type { MediaRef } from "../../data/types";
import type { ApiSchemas } from "../client";
import { route } from "./router";

// Member images in the fake server. The mock store hands out { id, url };
// the API hands out { id, accessPath } and redirects that path to the image.
// The fake server remembers which URL each id it handed out stands for.

const urls = new Map<string, string>();

export function apiMedia(ref: MediaRef, accessPath: string): ApiSchemas["MediaRef"] {
  urls.set(ref.id, ref.url);
  return { id: ref.id, accessPath };
}

export const accessPaths = {
  profilePhoto: (profileId: string, mediaId: string) => `/profiles/${profileId}/photo/${mediaId}`,
  reviewPhoto: (reviewId: string, mediaId: string) => `/representative-reviews/${reviewId}/photos/${mediaId}`,
  postPhoto: (postId: string, mediaId: string) => `/posts/${postId}/photos/${mediaId}`,
  preview: (mediaId: string) => `/media/${mediaId}/preview`,
};

function redirectTo(mediaId: string, stored?: string) {
  const url = urls.get(mediaId) ?? stored;
  if (!url) throw new DataError("NOT_FOUND", "사진을 찾을 수 없어요.", "notFound");
  return { redirect: url };
}

route("get", "/profiles/{profileId}/photo/{mediaId}", ({ engine, params }) =>
  redirectTo(params.mediaId, engine.storedMediaUrl(params.mediaId)));
route("get", "/representative-reviews/{reviewId}/photos/{mediaId}", ({ engine, params }) =>
  redirectTo(params.mediaId, engine.storedMediaUrl(params.mediaId)));
route("get", "/posts/{postId}/photos/{mediaId}", ({ engine, params }) =>
  redirectTo(params.mediaId, engine.storedMediaUrl(params.mediaId)));
route("get", "/media/{mediaId}/preview", ({ engine, params }) =>
  redirectTo(params.mediaId, engine.storedMediaUrl(params.mediaId)));

// ---- Uploads: issue → send to object storage → status (policy: 이미지 업로드) ----

/** The fake object storage the issued upload URLs point at. */
export const FAKE_STORAGE = "https://fake-storage.plasurf.test/uploads/";
const UPLOAD_MINUTES = 15;

type ImageError = "UNSUPPORTED_TYPE" | "TOO_LARGE" | "PROCESSING_FAILED";
type Upload = { contentType: string; status: "pending" | "ready" | "failed"; errorCode: ImageError | null };
const uploads = new Map<string, Upload>();

/** The store's reason an image was refused, as the API's error code. */
const IMAGE_ERROR: Record<string, ImageError> = {
  IMAGE_TYPE_UNSUPPORTED: "UNSUPPORTED_TYPE",
  IMAGE_ANIMATED: "UNSUPPORTED_TYPE",
  IMAGE_TOO_LARGE: "TOO_LARGE",
  IMAGE_INVALID: "PROCESSING_FAILED",
  IMAGE_CONVERSION_FAILED: "PROCESSING_FAILED",
};

route("post", "/media/uploads", ({ engine, body }) => {
  requireMember(engine);
  if (!body || typeof body.contentType !== "string" || !Number.isInteger(body.sizeBytes) || body.sizeBytes < 1)
    throw new DataError("VALIDATION_FAILED", "요청 형식을 확인해 주세요.", "invalid");
  const problem = imageProblem({ type: body.contentType, size: body.sizeBytes });
  if (problem) throw new DataError("IMAGE_INVALID", problem, "invalid");
  const mediaId = `media-${crypto.randomUUID()}`;
  uploads.set(mediaId, { contentType: body.contentType, status: "pending", errorCode: null });
  engine.pendingMedia.add(mediaId);
  return {
    mediaId,
    status: "pending" as const,
    upload: {
      method: "PUT",
      url: `${FAKE_STORAGE}${mediaId}`,
      headers: { "Content-Type": body.contentType },
      expiresAt: new Date(Date.now() + UPLOAD_MINUTES * 60_000).toISOString(),
    },
  };
}, { status: 201 });

route("get", "/media/{mediaId}", ({ engine, params }) => {
  requireMember(engine);
  const upload = uploads.get(params.mediaId);
  const stored = engine.storedMediaUrl(params.mediaId);
  if (!upload && !stored) throw new DataError("NOT_FOUND", "사진을 찾을 수 없어요.", "notFound");
  const status = upload?.status ?? "ready";
  return {
    mediaId: params.mediaId,
    status,
    // The mock doesn't measure images.
    width: null,
    height: null,
    errorCode: status === "failed" ? upload!.errorCode : null,
    previewPath: status === "ready" ? accessPaths.preview(params.mediaId) : null,
  };
});

/** The object storage receiving an upload: the server then checks and converts it. */
export async function receiveUpload(engine: MockEngine, request: Request): Promise<Response> {
  const mediaId = new URL(request.url).pathname.split("/").pop() ?? "";
  const upload = uploads.get(mediaId);
  if (!upload || request.method !== "PUT") return new Response(null, { status: 403 });
  const bytes = await request.arrayBuffer();
  engine.pendingMedia.delete(mediaId);
  try {
    await engine.uploadMedia(new File([bytes], "upload", { type: upload.contentType }), mediaId);
    upload.status = "ready";
  } catch (error) {
    upload.status = "failed";
    upload.errorCode = (error instanceof DataError && IMAGE_ERROR[error.code]) || "PROCESSING_FAILED";
  }
  return new Response(null, { status: 200 });
}
