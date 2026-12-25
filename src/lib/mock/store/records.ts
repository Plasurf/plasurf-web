import type * as Api from "../../api/contract";
import { places } from "../data";
import { DataError } from "../../data/errors";
import { normalizeText, textLength } from "../../data/text";
import { MAX_MEMO, MAX_REVIEW_PHOTOS, MAX_REVIEW_TEXT } from "../../data/records";
import { DEFAULT_PAGE, byId, nameKey, tooLong } from "./core";
import { defaultRecord, placeRecord, type StoredRecord, type StoredReview } from "./model";
import { FeedStore } from "./feed";

/** My place records and representative reviews (API: member/records.yaml). */
export abstract class RecordsStore extends FeedStore {
  myPlaceRecords(view: MyRecordsView, filter: MyRecordsFilter = {}, cursor?: string, limit = DEFAULT_PAGE): Api.PlaceRecordPage {
    const account = this.account();
    const term = filter.q ? nameKey(filter.q) : "";
    // Saved places by when they were saved, the others by the record's last change; then place ID descending.
    const times = view === "saved" ? account.savedAt ?? {} : account.recordUpdatedAt ?? {};
    const items = Object.values(account.records)
      .filter((record) => {
        const recorded = !!(record.memo || record.visitStatus || record.representativeReview);
        return view === "saved" ? record.saved : view === "recorded" ? recorded : record.saved || recorded;
      })
      .filter((record) => filter.visitStatus === undefined
        || (filter.visitStatus === "unset" ? record.visitStatus === null : record.visitStatus === filter.visitStatus))
      .filter((record) => !filter.visibility || record.visibility === filter.visibility)
      .sort((a, b) => (times[b.placeId] ?? "").localeCompare(times[a.placeId] ?? "") || byId(b.placeId, a.placeId))
      .flatMap((record) => {
        const place = places.find(({ id }) => id === record.placeId);
        return place && (!term || nameKey(place.name).includes(term)) ? [{ place: this.summary(place, account), record: placeRecord(record) }] : [];
      });
    return this.page(items, cursor, limit);
  }

  /** My record of a place; before I change anything, the defaults (nothing is created). */
  myPlaceRecord(placeId: string): Api.PlaceRecord {
    const viewer = this.viewer();
    this.place(placeId);
    return placeRecord(viewer?.records[placeId] ?? defaultRecord(placeId));
  }

  /**
   * API: 내 장소 기록 변경. Checks run in the API's order — the body's form
   * and ranges (400), the place (404), the review version (409
   * REVIEW_CHANGED), the state after the change (400 REVIEW_EMPTY, icon),
   * then images (400, 409 MEDIA_NOT_READY) — and a failure changes nothing.
   */
  updatePlaceRecord(placeId: string, patch: Api.RecordPatch): Api.PlaceRecord {
    const account = this.account();
    checkPatch(patch);
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    const existing = account.records[placeId];
    const current = existing ?? defaultRecord(placeId);
    const next: StoredRecord = { ...current };
    if (patch.saved !== undefined) next.saved = patch.saved;
    if (patch.memo !== undefined) next.memo = normalizeText(patch.memo ?? "") || null;
    if (patch.visitStatus !== undefined) next.visitStatus = patch.visitStatus;
    if (patch.visibility !== undefined) next.visibility = patch.visibility;
    if (patch.savedPlaceIconCode !== undefined) next.savedPlaceIconCode = patch.savedPlaceIconCode;
    const review = patch.representativeReview;
    if (review !== undefined) {
      // Based on the review the screen saw (policy: 대표 리뷰 — 버전 확인).
      const old = current.representativeReview;
      const expected = patch.expectedReview;
      const same = old ? !!expected && expected.id === old.id && expected.version === old.version : expected === null;
      if (!same)
        throw new DataError("REVIEW_CHANGED", "그사이 리뷰가 바뀌었어요. 최신 내용을 확인해 주세요.", "conflict");
      next.representativeReview = review === null ? null : this.nextReview(old, review);
    }
    if (patch.savedPlaceIconCode && !next.saved)
      throw new DataError("VALIDATION_FAILED", "장소를 저장한 후 아이콘을 선택해 주세요.", "invalid");
    // Images last: the new ones must be this profile's and ready.
    if (next.representativeReview && review?.photoIds)
      next.representativeReview.photoIds = this.attachedPhotos(account, review.photoIds, MAX_REVIEW_PHOTOS);
    // An icon belongs to a saved place.
    if (!next.saved) next.savedPlaceIconCode = null;
    account.records[placeId] = next;
    const now = new Date(this.now()).toISOString();
    account.savedAt ??= {};
    if (!next.saved) delete account.savedAt[placeId];
    else if (!current.saved) account.savedAt[placeId] = now;
    // Creating the record counts as a change.
    if (!existing || JSON.stringify(next) !== JSON.stringify(current)) (account.recordUpdatedAt ??= {})[placeId] = now;
    this.persist();
    return placeRecord(next);
  }

  /**
   * The review after a patch already checked for form (policy: 대표 리뷰), or
   * null when emptied. New photos stand as unchecked ids until they are attached.
   */
  protected nextReview(old: StoredReview | null, patch: Api.ReviewPatch): StoredReview | null {
    const rating = patch.rating === undefined ? old?.rating ?? null : patch.rating;
    // Whitespace-only text counts as no text.
    const text = patch.text === undefined ? old?.text ?? null : normalizeText(patch.text ?? "") || null;
    const photoIds = patch.photoIds === undefined ? old?.photoIds ?? [] : [...patch.photoIds];
    if (rating === null && !text && !photoIds.length) {
      // A new review needs content; emptying an existing one deletes it.
      if (!old) throw new DataError("REVIEW_EMPTY", "별점, 글, 사진 중 하나 이상 남겨 주세요.", "invalid");
      return null;
    }
    const now = new Date(this.now()).toISOString();
    const changed = !old || old.rating !== rating || old.text !== text || old.photoIds.join() !== photoIds.join();
    return {
      // Same review across edits; a review written after deletion is new.
      id: old?.id ?? `review-${crypto.randomUUID()}`,
      rating,
      text,
      photoIds,
      createdAt: old?.createdAt ?? now,
      updatedAt: changed ? now : old.updatedAt,
      version: !old ? "1" : changed ? String(Number(old.version) + 1) : old.version,
      // Editing does not lift a restriction.
      restricted: old?.restricted ?? false,
    };
  }

  /** Reviews of the place by profiles I follow that I may see, newest change first. */
  friendReviews(placeId: string, cursor?: string, limit = DEFAULT_PAGE): Api.RepresentativeReviewPage {
    const account = this.account();
    if (!places.some(({ id }) => id === placeId))
      throw new DataError("NOT_FOUND", "장소를 찾을 수 없어요.", "notFound");
    return this.page(this.followingReviews(account, placeId).map(({ review }) => review), cursor, limit);
  }
}

export type MyRecordsView = "all" | "saved" | "recorded";
export type MyRecordsFilter = { visitStatus?: "wantToGo" | "visited" | "unset"; visibility?: Api.PlaceRecord["visibility"]; q?: string };


/** Icons a saved place may wear (API: 장소 분류와 저장 아이콘 조회). */
export const SAVED_PLACE_ICONS = [
  { code: "coffee", label: "커피" },
  { code: "heart", label: "하트" },
  { code: "star", label: "별" },
  { code: "flag", label: "깃발" },
];

const RECORD_FIELDS = ["saved", "savedPlaceIconCode", "memo", "visitStatus", "visibility", "representativeReview", "expectedReview"];
const REVIEW_FIELDS = ["rating", "text", "photoIds"];

/** The body's form and value ranges: 400 VALIDATION_FAILED (API: 내 장소 기록 변경). */
function checkPatch(patch: Api.RecordPatch) {
  const invalid = (message = "요청 형식을 확인해 주세요.") => new DataError("VALIDATION_FAILED", message, "invalid");
  const sent = (value: object) => Object.entries(value).filter(([, item]) => item !== undefined).map(([key]) => key);
  const fields = sent(patch);
  if (!fields.length || fields.some((field) => !RECORD_FIELDS.includes(field))) throw invalid();
  if (patch.saved !== undefined && typeof patch.saved !== "boolean") throw invalid();
  const icon = patch.savedPlaceIconCode;
  if (icon !== undefined && icon !== null && !SAVED_PLACE_ICONS.some(({ code }) => code === icon))
    throw invalid("저장 아이콘을 다시 골라 주세요.");
  if (patch.memo !== undefined && patch.memo !== null) {
    if (typeof patch.memo !== "string") throw invalid();
    if (textLength(patch.memo) > MAX_MEMO) throw tooLong("메모는", MAX_MEMO);
  }
  if (patch.visitStatus !== undefined && ![null, "wantToGo", "visited"].includes(patch.visitStatus))
    throw invalid("방문 상태를 다시 골라 주세요.");
  if (patch.visibility !== undefined && !["public", "closeFriends", "private"].includes(patch.visibility))
    throw invalid("공개 범위를 다시 골라 주세요.");

  // A review change and the review it is based on come together; deleting needs an existing one.
  const review = patch.representativeReview;
  const expected = patch.expectedReview;
  if ((review === undefined) !== (expected === undefined))
    throw invalid("리뷰를 고칠 때는 기준 리뷰를 함께 보내야 해요.");
  if (expected !== undefined && expected !== null &&
      (typeof expected !== "object" || typeof expected.id !== "string" || typeof expected.version !== "string")) throw invalid();
  if (review === null && expected === null) throw invalid();
  if (review === undefined || review === null) return;
  if (typeof review !== "object" || sent(review).some((field) => !REVIEW_FIELDS.includes(field))) throw invalid();
  const { rating, text, photoIds } = review;
  if (rating !== undefined && rating !== null &&
      (typeof rating !== "number" || rating < 1 || rating > 5 || (rating * 2) % 1 !== 0))
    throw invalid("별점은 1~5점 사이 0.5점 단위로 입력해 주세요.");
  if (text !== undefined && text !== null) {
    if (typeof text !== "string") throw invalid();
    if (textLength(text) > MAX_REVIEW_TEXT) throw tooLong("리뷰는", MAX_REVIEW_TEXT);
  }
  if (photoIds !== undefined && (!Array.isArray(photoIds) || photoIds.length > MAX_REVIEW_PHOTOS ||
      new Set(photoIds).size !== photoIds.length || photoIds.some((id) => typeof id !== "string")))
    throw invalid(`사진은 중복 없이 최대 ${MAX_REVIEW_PHOTOS}장까지 첨부할 수 있어요.`);
}
