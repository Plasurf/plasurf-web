import type { PlaceRecord, RecordPatch } from "../../data/types";
import { emptyRecord, places } from "../data";
import { DataError } from "../../data/errors";
import type { MyPlaceEntry, OwnReview, FeedReview, Page as DataPage, ReviewPatch } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { MAX_REVIEW_PHOTOS } from "../../data/records";
import type { Account } from "./database";
import { FeedStore } from "./feed";

/** My place records (lib/data/records.ts). */
export abstract class RecordsStore extends FeedStore {
  myPlaceRecords(view: "saved" | "recorded"): DataPage<MyPlaceEntry> {
    const account = this.account();
    const items = Object.values(account.records)
      .filter((record) => view === "saved" ? record.saved
        : record.memo || record.visitStatus || record.representativeRecord)
      .flatMap((record) => {
        const place = places.find(({ id }) => id === record.placeId);
        return place ? [{ place: this.summary(place, account), record }] : [];
      });
    return { items, nextCursor: null };
  }

  updatePlaceRecord(placeId: string, patch: RecordPatch): PlaceRecord {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    const current = account.records[placeId] ?? emptyRecord(placeId);
    const next: PlaceRecord = { ...current };
    if ("saved" in patch) next.saved = !!patch.saved;
    if ("memo" in patch) {
      const memo = normalizeText(patch.memo ?? "");
      if (textLength(memo) > 500)
        throw new DataError("MEMO_TOO_LONG", "메모는 500자 이하로 입력해 주세요.", "invalid");
      next.memo = memo || null;
    }
    if ("visitStatus" in patch) {
      if (![null, "wantToGo", "visited"].includes(patch.visitStatus ?? null))
        throw new DataError("VISIT_STATUS_INVALID", "방문 상태를 다시 골라 주세요.", "invalid");
      next.visitStatus = patch.visitStatus ?? null;
    }
    if (patch.visibility !== undefined) {
      if (!["public", "closeFriends", "private"].includes(patch.visibility))
        throw new DataError("VISIBILITY_INVALID", "공개 범위를 다시 골라 주세요.", "invalid");
      next.visibility = patch.visibility;
    }
    if ("savedPlaceIconCode" in patch) next.savedPlaceIconCode = patch.savedPlaceIconCode ?? null;
    if (patch.savedPlaceIconCode && !next.saved)
      throw new DataError("SAVED_PLACE_REQUIRED", "장소를 저장한 후 아이콘을 선택해 주세요.", "invalid");
    if (patch.representativeRecord === null) next.representativeRecord = null;
    else if (patch.representativeRecord) next.representativeRecord = this.nextReview(account, current.representativeRecord, patch.representativeRecord);
    // An icon belongs to a saved place.
    if (!next.saved) next.savedPlaceIconCode = null;
    // Policy: a record starts PUBLIC when first created (memo-only too) and keeps its value.
    if (next.visibility === null) next.visibility = "public";
    const previous = account.records[placeId];
    account.records[placeId] = next;
    try {
      this.persist();
    } catch (error) {
      if (previous) account.records[placeId] = previous;
      else delete account.records[placeId];
      throw error;
    }
    return next;
  }

  /** The review after a patch (policy: 대표 리뷰), or null when emptied. */
  protected nextReview(account: Account, old: OwnReview | null, patch: ReviewPatch): OwnReview | null {
    const rating = patch.rating === undefined ? old?.rating ?? null : patch.rating;
    if (rating !== null && (rating < 1 || rating > 5 || (rating * 2) % 1 !== 0))
      throw new DataError("RATING_INVALID", "별점은 1~5점 사이 0.5점 단위로 입력해 주세요.", "invalid");
    // Whitespace-only text counts as no text.
    const text = patch.review === undefined ? old?.review ?? null : normalizeText(patch.review ?? "") || null;
    if (text && textLength(text) > 2000)
      throw new DataError("REVIEW_TOO_LONG", "리뷰는 2,000자 이하로 입력해 주세요.", "invalid");
    const photos = patch.photoIds === undefined ? old?.photos ?? [] : this.attachedPhotos(account, patch.photoIds, MAX_REVIEW_PHOTOS);
    if (rating === null && !text && !photos.length) {
      // A new review needs content; emptying an existing one deletes it.
      if (!old) throw new DataError("REVIEW_EMPTY", "별점, 글, 사진 중 하나 이상 남겨 주세요.", "invalid");
      return null;
    }
    const now = new Date(this.now()).toISOString();
    const changed = !old || old.rating !== rating || old.review !== text ||
      old.photos.map(({ id }) => id).join() !== photos.map(({ id }) => id).join();
    return {
      // Same review across edits; a review written after deletion is new.
      id: old?.id ?? `review-${crypto.randomUUID()}`,
      rating,
      review: text,
      photos,
      updatedAt: changed ? now : old.updatedAt,
      writtenAt: old?.writtenAt ?? old?.updatedAt ?? now,
      // Editing does not lift a restriction.
      restricted: old?.restricted ?? false,
    };
  }

  /** Reviews of the place by profiles I follow that I may see. */
  friendReviews(placeId: string): FeedReview[] {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.followingReviews(account, placeId).map(({ record }) => record);
  }

}
