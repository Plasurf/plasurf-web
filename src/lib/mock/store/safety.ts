import { DataError } from "../../data/errors";
import type * as Api from "../../api/contract";
import type { ReportReason, ReportReceipt, ReportSnapshot, ReportTarget } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { samplePosts } from "../posts";
import { REPORT_REASONS, contentVersion, sampleReviews, type Account, type StoredReport } from "./database";
import { RelationshipsStore } from "./relationships";
import { tooLong } from "./core";
import { MAX_REPORT_NOTE } from "../../data/safety";

/** Reports (lib/data/safety.ts). */
export abstract class SafetyStore extends RelationshipsStore {
  reportSnapshot(target: ReportTarget): Pick<ReportSnapshot, "version"> {
    const account = this.account();
    return { version: this.reportable(account, target).version };
  }

  /** A representative review the current profile may see, by id (GET /representative-reviews/{id}). */
  visibleReview(reviewId: string): Api.RepresentativeReview {
    const account = this.account();
    const found = this.reviewById(account, reviewId);
    // Out of reach, restricted, a hidden author or a block either way: 404 alike.
    if (!found || !this.reviewsReadable(account, found.review.author.id))
      throw new DataError("NOT_FOUND", "리뷰를 찾을 수 없어요.", "notFound");
    return found.review;
  }

  /** A review by its id as others read it: ids of the store's reviews are "author:review". */
  private reviewById(account: Account, reviewId: string) {
    const authorId = reviewId.split(":")[0];
    return [...this.followingReviews(account), ...this.profileReviews(account, authorId), ...sampleReviews.flatMap((seed) => this.seedEntry(seed))]
      .find(({ review }) => review.id === reviewId);
  }

  report({ target, version, reason, note }: { target: ReportTarget; version: string; reason: ReportReason; note?: string }): ReportReceipt {
    const account = this.account();
    const text = normalizeText(note ?? "");
    if (!REPORT_REASONS.includes(reason))
      throw new DataError("VALIDATION_FAILED", "신고 사유를 골라 주세요.", "invalid");
    if (textLength(text) > MAX_REPORT_NOTE) throw tooLong("추가 설명은", MAX_REPORT_NOTE);
    const current = this.reportable(account, target);
    if (current.authorId === account.profile.id)
      throw new DataError("REPORT_OWN_CONTENT", "내 프로필이나 내가 쓴 글은 신고할 수 없어요.", "invalid");
    // The reporter must have seen the current content.
    if (current.version !== version)
      throw new DataError("REPORT_CONTENT_CHANGED", "보고 있던 내용이 그사이 바뀌었어요. 최신 내용을 확인한 뒤 다시 신고해 주세요.", "conflict");
    // The same profile reporting the same target and version gets its existing report.
    const key = JSON.stringify(target);
    const existing = this.db.reports.find((item) =>
      item.reporterId === account.profile.id && JSON.stringify(item.target) === key && item.version === version);
    if (existing) return { id: existing.id, createdAt: existing.createdAt, alreadyReported: true };
    const stored: StoredReport = {
      id: `report-${crypto.randomUUID()}`,
      reporterId: account.profile.id,
      target,
      version,
      reason,
      note: text || null,
      createdAt: new Date(this.now()).toISOString(),
    };
    this.db.reports.push(stored);
    this.persist();
    return { id: stored.id, createdAt: stored.createdAt, alreadyReported: false };
  }

  /** A reportable target the current profile can see: its author and content version. */
  protected reportable(account: Account, target: ReportTarget) {
    const missing = () => new DataError("NOT_FOUND", "신고할 대상을 찾을 수 없어요.", "notFound");
    if (target.kind === "profile") {
      const profile = this.profileInfo(target.profileId);
      if (!profile) throw missing();
      // Changes only when what is shown changes: username, nickname, bio or photo.
      const { username, nickname, bio, photo } = profile;
      return { authorId: target.profileId, version: contentVersion(JSON.stringify([username, nickname, bio, photo?.id ?? null])) };
    }
    if (target.kind === "post") {
      const post = [...this.db.posts, ...samplePosts].find(({ id }) => id === target.postId);
      if (!post || this.blocked(account, post.profileId)) throw missing();
      // Posts cannot be edited yet: one version.
      return { authorId: post.profileId, version: String(post.version ?? 1) };
    }
    // Any review the reporter can see now.
    const found = this.reviewById(account, target.reviewId);
    if (!found || this.blocked(account, found.review.author.id)) throw missing();
    // The author's own version of it: the one they edit and delete with.
    return { authorId: found.review.author.id, version: found.review.version };
  }
}
