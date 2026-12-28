import type { MediaRef } from "../data/types";
import type * as Api from "./contract";
import { sendWithToken } from "./session";
import { API_BASE_URL, usesFakeServer } from "./transport";

// Member images come as { id, accessPath }: an API path that answers with a
// redirect to a short-lived signed URL. An <img> can't send the member's
// Authorization header, so the adapter downloads the image and hands the
// screen a URL it can show (policy: 이미지 업로드와 열람).

const resolved = new Map<string, Promise<string>>();

async function download(accessPath: string): Promise<string> {
  // The member's token goes along: the fake server judges the member by it too.
  if (usesFakeServer) {
    const response = await sendWithToken(new Request(`${API_BASE_URL}${accessPath}`, { redirect: "manual" }));
    const location = response.headers.get("Location");
    if (!location) throw new Error(`No image at ${accessPath}`);
    return location;
  }
  const response = await sendWithToken(new Request(`${API_BASE_URL}${accessPath}`));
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

export async function toMediaRef(ref: Api.MediaRef): Promise<MediaRef> {
  return { id: ref.id, url: await mediaUrl(ref.accessPath) };
}

export async function toMediaRefs(refs: Api.MediaRef[]): Promise<MediaRef[]> {
  return Promise.all(refs.map(toMediaRef));
}

/**
 * A profile photo, or null when it can't be read: a hidden profile's photo is
 * 404 (blocked lists still show hidden profiles), and the screen then shows
 * the default image instead of failing the list (API: 프로필 사진 열람).
 */
export async function toProfilePhoto(ref: Api.MediaRef): Promise<MediaRef | null> {
  try {
    return await toMediaRef(ref);
  } catch {
    return null;
  }
}
