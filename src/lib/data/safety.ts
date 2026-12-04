import { api, ok } from "../api/client";
import { DataError } from "./errors";
import { dataClient } from "./run";
import type { ReportReason, ReportReceipt, ReportSnapshot, ReportTarget } from "./types";

/** Report notes: at most this many code points (see text.ts). */
export const MAX_REPORT_NOTE = 1000;

/** Reporting (product policy: 신고와 관리자 조치). */
export type SafetyClient = {
  /** The target's current content version; read when the report form opens. */
  snapshot(target: ReportTarget): Promise<ReportSnapshot>;
  /**
   * Report a profile, post or representative review at the version the
   * reporter saw. If the content changed since, it fails with
   * REPORT_CONTENT_CHANGED so the reporter can check the latest content.
   * Reporting the same version again returns the existing report.
   * A report alone never hides anything.
   */
  report(input: { target: ReportTarget; version: string; reason: ReportReason; note?: string }): Promise<ReportReceipt>;
};

/** The API has no separate snapshot: the version comes with the content itself. */
async function currentVersion(target: ReportTarget): Promise<string> {
  const version = target.kind === "profile"
    ? (await ok(api.GET("/profiles/{profileId}", { params: { path: { profileId: target.profileId } } }))).version
    : target.kind === "post"
      ? (await ok(api.GET("/posts/{postId}", { params: { path: { postId: target.postId } } }))).version
      : (await ok(api.GET("/representative-reviews/{reviewId}", { params: { path: { reviewId: target.reviewId } } }))).version;
  if (!version) throw new DataError("NOT_FOUND", "신고할 대상을 찾을 수 없어요.", "notFound");
  return version;
}

const TARGET_TYPE = { profile: "profile", post: "post", review: "review" } as const;
const targetId = (target: ReportTarget) =>
  target.kind === "profile" ? target.profileId : target.kind === "post" ? target.postId : target.reviewId;

export const safety = dataClient<SafetyClient>("safety", {
  snapshot: async (target) => ({ version: await currentVersion(target) }),
  async report({ target, version, reason, note }) {
    const receipt = await ok(api.POST("/reports", {
      body: { targetType: TARGET_TYPE[target.kind], targetId: targetId(target), version, reason, ...(note ? { description: note } : {}) },
    }));
    return { id: receipt.id, createdAt: receipt.createdAt, alreadyReported: receipt.alreadyReported };
  },
});
