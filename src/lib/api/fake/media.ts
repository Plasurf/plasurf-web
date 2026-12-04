import { DataError } from "../../data/errors";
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
