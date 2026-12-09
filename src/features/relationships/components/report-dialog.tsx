"use client";

import { useState } from "react";
import { DataError } from "@/lib/data/errors";
import { MAX_REPORT_NOTE } from "@/lib/data/safety";
import { textLength } from "@/lib/data/text";
import type { ReportReason, ReportTarget } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useRefreshReportableContent, useReport, useReportSnapshot } from "../queries";
import styles from "./relationships.module.css";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "스팸 또는 광고" },
  { value: "harassment", label: "욕설·괴롭힘" },
  { value: "hate", label: "혐오 또는 차별" },
  { value: "sexualContent", label: "성적인 내용" },
  { value: "impersonation", label: "사칭" },
  { value: "other", label: "기타" },
];
/** Report a profile, post or representative review: a reason and an optional note. */
export function ReportDialog({
  target,
  subject,
  version: shown,
  onClose,
}: {
  target: ReportTarget;
  /** What is being reported, e.g. "@jiyoon.zip 프로필". */
  subject: string;
  /**
   * The version the content was shown with (reviews, posts): the report is
   * for what the reporter read. Without it, the version is read on opening.
   */
  version?: string;
  onClose: () => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const report = useReport();
  // The version the reporter is looking at: shown with the content, or read now.
  const snapshot = useReportSnapshot(target, shown === undefined);
  const version = shown ?? snapshot.data?.version;
  const refreshContent = useRefreshReportableContent();
  const [reason, setReason] = useState<ReportReason>();
  const [note, setNote] = useState("");
  // Counted like the server: trimmed, NFC, code points (공통 입력 기준).
  const noteLength = textLength(note);
  const tooLong = noteLength > MAX_REPORT_NOTE;
  const changed = report.error instanceof DataError && report.error.code === "REPORT_CONTENT_CHANGED";

  async function submit() {
    if (!reason || !version || tooLong || report.isPending) return;
    try {
      const receipt = await report.mutateAsync({ target, version, reason, note });
      notify(receipt.alreadyReported
        ? "이미 신고한 내용이에요. 접수된 신고로 검토할게요."
        : "신고를 접수했어요. 검토한 뒤 필요한 조치를 할게요.");
      onClose();
    } catch {
      /* Shown below the form. */
    }
  }

  return (
    <Modal title="신고하기" onClose={() => { if (!report.isPending) onClose(); }}>
      <form
        className={styles.report}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <p className={styles.reportSubject}>{subject} 신고 사유를 골라 주세요.</p>
        {/* Read again on opening: show what will be reported before it is. */}
        {shown === undefined && snapshot.data && (
          <blockquote className={styles.reportPreview} aria-label="신고할 내용">{snapshot.data.preview || "내용 없음"}</blockquote>
        )}
        <fieldset className={styles.reasons} disabled={report.isPending}>
          <legend className="visually-hidden">신고 사유</legend>
          {REASONS.map((item) => (
            <label key={item.value} className={styles.reason}>
              <input
                type="radio"
                name="report-reason"
                value={item.value}
                checked={reason === item.value}
                onChange={() => setReason(item.value)}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <label className="form-field">
          <span>추가 설명 (선택)</span>
          <textarea
            rows={3}
            value={note}
            aria-invalid={tooLong || undefined}
            disabled={report.isPending}
            placeholder="상황을 알려 주시면 검토에 도움이 돼요."
            onChange={(event) => setNote(event.target.value)}
          />
          <small className={`char-count ${tooLong ? styles.over : ""}`}>
            {noteLength.toLocaleString("ko-KR")}/{MAX_REPORT_NOTE.toLocaleString("ko-KR")}
          </small>
        </label>
        {tooLong && <p className="field-error" role="alert">추가 설명은 1,000자 이하로 입력해 주세요.</p>}
        <p className={styles.note}>신고만으로 바로 숨겨지지는 않아요. 운영자가 확인한 뒤 조치해요.</p>
        {snapshot.error && <p className="field-error" role="alert">{snapshot.error.message}</p>}
        {report.error && (
          <p className="field-error" role="alert">
            {changed ? "보고 있던 내용이 그사이 바뀌었어요. 최신 내용을 확인한 뒤 다시 신고해 주세요." : report.error.message}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="button secondary" disabled={report.isPending} onClick={onClose}>
            취소
          </button>
          {changed ? (
            // The content changed while the form was open: show the latest first.
            <button
              type="button"
              className="button"
              onClick={() => {
                void refreshContent();
                onClose();
              }}
            >
              최신 내용 확인하기
            </button>
          ) : (
            <button type="submit" className="button" disabled={!reason || !version || tooLong || report.isPending}>
              {report.isPending ? "접수 중…" : "신고하기"}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
