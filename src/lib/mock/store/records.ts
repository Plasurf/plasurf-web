import type { PlaceRecord, RecordPatch } from "../../data/types";
import { emptyRecord, places } from "../data";
import { DataError } from "../../data/errors";
import type { MyPlaceEntry, OwnReview, FeedReview, Page as DataPage, RecordVisibility, ReviewPatch } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { MAX_MEMO, MAX_REVIEW_PHOTOS, MAX_REVIEW_TEXT } from "../../data/records";
import { DEFAULT_PAGE, tooLong } from "./core";
import { reviewVersion as versionOf, type Account } from "./database";
import { FeedStore } from "./feed";

/** My place records (lib/data/records.ts). */
export abstract class RecordsStore extends FeedStore {
  myPlaceRecords(view: MyRecordsView, filter: MyRecordsFilter = {}, cursor?: string, limit = DEFAULT_PAGE): DataPage<MyPlaceEntry> {
    const account = this.account();
    const term = filter.q ? normalizeText(filter.q) : "";
    const items = Object.values(account.records)
      .filter((record) => {
        const recorded = !!(record.memo || record.visitStatus || record.representativeRecord);
        return view === "saved" ? record.saved : view === "recorded" ? recorded : record.saved || recorded;
      })
      .filter((record) => filter.visitStatus === undefined
        || (filter.visitStatus === "unset" ? record.visitStatus === null : record.visitStatus === filter.visitStatus))
      .filter((record) => !filter.visibility || record.visibility === filter.visibility)
      .flatMap((record) => {
        const place = places.find(({ id }) => id === record.placeId);
        return place && (!term || place.name.includes(term)) ? [{ place: this.summary(place, account), record: withVersion(record) }] : [];
      });
    return this.page(items, cursor, limit);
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
      if (textLength(memo) > MAX_MEMO) throw tooLong("MEMO_TOO_LONG", "메모는", MAX_MEMO);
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
    if (patch.representativeRecord !== undefined) {
      // Based on the review the screen saw (policy: 대표 리뷰 — 버전 확인).
      const old = current.representativeRecord;
      const expected = patch.expectedReview;
      if (expected === undefined)
        throw new DataError("VALIDATION_FAILED", "리뷰를 고칠 때는 기준 리뷰를 함께 보내야 해요.", "invalid");
      const same = old ? expected !== null && expected.id === old.id && expected.version === versionOf(old) : expected === null;
      if (!same)
        throw new DataError("REVIEW_CHANGED", "그사이 리뷰가 바뀌었어요. 최신 내용을 확인해 주세요.", "conflict");
      next.representativeRecord = patch.representativeRecord === null ? null
        : this.nextReview(account, old, patch.representativeRecord);
    }
    // An icon belongs to a saved place.
    if (!next.saved) next.savedPlaceIconCode = null;
    // Policy: a record starts PUBLIC when first created (memo-only too) and keeps its value.
    if (next.visibility === null) next.visibility = "public";
    account.records[placeId] = next;
    account.savedAt ??= {};
    if (!next.saved) delete account.savedAt[placeId];
    else if (!current.saved) account.savedAt[placeId] = new Date(this.now()).toISOString();
    this.persist();
    return withVersion(next);
  }

  /** The review after a patch (policy: 대표 리뷰), or null when emptied. */
  protected nextReview(account: Account, old: OwnReview | null, patch: ReviewPatch): OwnReview | null {
    const rating = patch.rating === undefined ? old?.rating ?? null : patch.rating;
    if (rating !== null && (rating < 1 || rating > 5 || (rating * 2) % 1 !== 0))
      throw new DataError("RATING_INVALID", "별점은 1~5점 사이 0.5점 단위로 입력해 주세요.", "invalid");
    // Whitespace-only text counts as no text.
    const text = patch.review === undefined ? old?.review ?? null : normalizeText(patch.review ?? "") || null;
    if (text && textLength(text) > MAX_REVIEW_TEXT) throw tooLong("REVIEW_TOO_LONG", "리뷰는", MAX_REVIEW_TEXT);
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
      version: !old ? "1" : changed ? String(Number(versionOf(old)) + 1) : versionOf(old),
    };
  }

  /** Reviews of the place by profiles I follow that I may see, newest change first. */
  friendReviews(placeId: string, cursor?: string, limit = DEFAULT_PAGE): DataPage<FeedReview> {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.page(this.followingReviews(account, placeId).map(({ record }) => record), cursor, limit);
  }
}

export type MyRecordsView = "all" | "saved" | "recorded";
export type MyRecordsFilter = { visitStatus?: "wantToGo" | "visited" | "unset"; visibility?: RecordVisibility; q?: string };


function withVersion(record: PlaceRecord): PlaceRecord {
  const review = record.representativeRecord;
  return review ? { ...record, representativeRecord: { ...review, version: versionOf(review) } } : record;
}
