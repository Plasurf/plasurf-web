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

/** The API has no separate snapshot: the content is read again with its version. */
async function currentContent(target: ReportTarget): Promise<ReportSnapshot> {
  const content = target.kind === "profile"
    ? await ok(api.GET("/profiles/{profileId}", { params: { path: { profileId: target.profileId } } })).then((profile) => ({
      version: profile.version,
      preview: [`@${profile.username}`, profile.nickname, profile.bio].filter(Boolean).join("\n"),
    }))
    : target.kind === "post"
      ? await ok(api.GET("/posts/{postId}", { params: { path: { postId: target.postId } } })).then((post) => ({ version: post.version, preview: post.text ?? "" }))
      : await ok(api.GET("/representative-reviews/{reviewId}", { params: { path: { reviewId: target.reviewId } } })).then((review) => ({ version: review.version, preview: review.text ?? "" }));
  if (!content.version) throw new DataError("NOT_FOUND", "신고할 대상을 찾을 수 없어요.", "notFound");
  return { version: content.version, preview: content.preview };
}

const TARGET_TYPE = { profile: "profile", post: "post", review: "review" } as const;
const targetId = (target: ReportTarget) =>
  target.kind === "profile" ? target.profileId : target.kind === "post" ? target.postId : target.reviewId;

export const safety = dataClient<SafetyClient>("safety", {
  snapshot: currentContent,
  async report({ target, version, reason, note }) {
    const receipt = await ok(api.POST("/reports", {
      body: { targetType: TARGET_TYPE[target.kind], targetId: targetId(target), version, reason, ...(note ? { description: note } : {}) },
    })).catch((error: unknown) => {
      // The evidence photos couldn't be copied: nothing was filed (API: 신고 접수, 503).
      if (error instanceof DataError && error.code === "SERVICE_UNAVAILABLE")
        throw new DataError(error.code, "신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요.", "unavailable");
      throw error;
    });
    return { id: receipt.id, createdAt: receipt.createdAt, alreadyReported: receipt.alreadyReported };
  },
});
