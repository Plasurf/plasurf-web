import { DataError } from "../../data/errors";
import { imageProblem } from "../../data/media";
import type { MockEngine } from "../../mock/engine";
import { accessPaths } from "../../mock/store/model";
import { requireMember } from "./params";
import type * as Api from "../contract";
import { route } from "./router";

// Member images in the fake server. The store answers with { id, accessPath }
// and keeps each image's display URL by media id; these paths redirect to it.

function redirectTo(engine: MockEngine, mediaId: string) {
  const url = engine.mediaUrl(mediaId);
  if (!url) throw new DataError("NOT_FOUND", "사진을 찾을 수 없어요.", "notFound");
  return { redirect: url };
}

route("get", "/profiles/{profileId}/photo/{mediaId}", ({ engine, params }) => {
  requireMember(engine);
  return { redirect: engine.profilePhotoUrl(params.profileId, params.mediaId) };
});
route("get", "/representative-reviews/{reviewId}/photos/{mediaId}", ({ engine, params }) => redirectTo(engine, params.mediaId));
route("get", "/posts/{postId}/photos/{mediaId}", ({ engine, params }) => redirectTo(engine, params.mediaId));
route("get", "/media/{mediaId}/preview", ({ engine, params }) => redirectTo(engine, params.mediaId));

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
  // The request is checked first; only an issued address counts.
  engine.countUploadIssue();
  const mediaId = `media-${crypto.randomUUID()}`;
  uploads.set(mediaId, { contentType: body.contentType, status: "pending", errorCode: null });
  engine.pendingMedia.add(mediaId);
  return {
    mediaId,
    status: "pending" as const,
    upload: {
      method: "PUT" as const,
      url: `${FAKE_STORAGE}${mediaId}`,
      // The two headers a signed upload carries (API: 이미지 업로드 공통 규약).
      headers: {
        "Content-Type": body.contentType as Api.UploadTarget["headers"]["Content-Type"],
        "x-goog-content-length-range": "1,20971520" as const,
      },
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
