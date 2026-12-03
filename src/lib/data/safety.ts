import { mockClient } from "./mock";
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

export const safety = mockClient<SafetyClient>("safety", {
  snapshot: (store, target) => store.reportSnapshot(target),
  report: (store, input) => store.report(input),
});
