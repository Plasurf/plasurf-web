import type { MediaRef } from "@/lib/data/types";

export type ReviewDraft = {
  rating: number | null;
  review: string;
  updatedAt: string;
  photos?: MediaRef[];
};
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const PREFIX = "plasurf.review-draft.v1:";
const key = (profileId: string, placeId: string) =>
  `${PREFIX}${encodeURIComponent(profileId)}:${encodeURIComponent(placeId)}`;

export function readReviewDraft(
  storage: DraftStorage,
  profileId: string,
  placeId: string,
): ReviewDraft | null {
  try {
    const value = storage.getItem(key(profileId, placeId));
    if (!value) return null;
    const draft = JSON.parse(value) as ReviewDraft;
    const validRating =
      draft.rating === null ||
      (typeof draft.rating === "number" &&
        draft.rating >= 1 &&
        draft.rating <= 5 &&
        Number.isInteger(draft.rating * 2));
    const validPhotos =
      draft.photos === undefined ||
      (Array.isArray(draft.photos) &&
        draft.photos.length <= 10 &&
        new Set(draft.photos.map((p) => p?.id)).size === draft.photos.length &&
        draft.photos.every(
          (p) =>
            typeof p?.id === "string" &&
            p.id.length > 0 &&
            p.id.length <= 128 &&
            typeof p.url === "string" &&
            /^(?:data:image\/(?:jpeg|png|webp|gif);base64,|\/(?!\/)|https:\/\/)/.test(
              p.url,
            ),
        ));
    return validRating &&
      validPhotos &&
      // Any length: the editor shows the limit (code points) and keeps going;
      // a long draft is still the writer's text, not a reason to drop it all.
      typeof draft.review === "string" &&
      typeof draft.updatedAt === "string" &&
      Number.isFinite(Date.parse(draft.updatedAt))
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function saveReviewDraft(
  storage: DraftStorage,
  profileId: string,
  placeId: string,
  value: Pick<ReviewDraft, "rating" | "review" | "photos">,
): ReviewDraft {
  const draft = { ...value, updatedAt: new Date().toISOString() };
  storage.setItem(key(profileId, placeId), JSON.stringify(draft));
  return draft;
}

export function clearReviewDraft(
  storage: DraftStorage,
  profileId: string,
  placeId: string,
) {
  storage.removeItem(key(profileId, placeId));
}

/** Remove every saved review draft (the demo reset). */
export function clearAllReviewDrafts(storage: Storage) {
  for (const name of Object.keys(storage)) if (name.startsWith(PREFIX)) storage.removeItem(name);
}
