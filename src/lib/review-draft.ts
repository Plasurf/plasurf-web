export type ReviewDraft = {
  rating: number | null;
  review: string;
  updatedAt: string;
};
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const key = (profileId: string, placeId: string) =>
  `plasurf.review-draft.v1:${encodeURIComponent(profileId)}:${encodeURIComponent(placeId)}`;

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
    return validRating &&
      typeof draft.review === "string" &&
      draft.review.length <= 2000 &&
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
  value: Pick<ReviewDraft, "rating" | "review">,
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
