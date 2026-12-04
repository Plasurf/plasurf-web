import type { MediaRef } from "../data/types";
import { API_BASE_URL, usesFakeServer, type ApiSchemas } from "./client";

// Member images come as { id, accessPath }: an API path that answers with a
// redirect to a short-lived signed URL. An <img> can't send the member's
// Authorization header, so the adapter downloads the image and hands the
// screen a URL it can show (policy: 이미지 업로드와 열람).

const resolved = new Map<string, Promise<string>>();

async function download(accessPath: string): Promise<string> {
  const request = new Request(`${API_BASE_URL}${accessPath}`, { redirect: "manual" });
  if (usesFakeServer) {
    const { fakeFetch } = await import("./fake/server");
    const response = await fakeFetch(request);
    const location = response.headers.get("Location");
    if (!location) throw new Error(`No image at ${accessPath}`);
    return location;
  }
  // TODO(api 4단계): attach the member's Bearer token once sessions move to the API.
  const response = await fetch(new Request(request, { redirect: "follow" }));
  if (!response.ok) throw new Error(`No image at ${accessPath}`);
  return URL.createObjectURL(await response.blob());
}

/** A displayable URL for a member image; the same path is downloaded once. */
export function mediaUrl(accessPath: string): Promise<string> {
  let url = resolved.get(accessPath);
  if (!url) {
    url = download(accessPath);
    url.catch(() => resolved.delete(accessPath));
    resolved.set(accessPath, url);
  }
  return url;
}

export async function toMediaRef(ref: ApiSchemas["MediaRef"]): Promise<MediaRef> {
  return { id: ref.id, url: await mediaUrl(ref.accessPath) };
}

export async function toMediaRefs(refs: ApiSchemas["MediaRef"][]): Promise<MediaRef[]> {
  return Promise.all(refs.map(toMediaRef));
}
