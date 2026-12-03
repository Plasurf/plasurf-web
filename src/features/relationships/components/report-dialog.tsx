"use client";

import { useState } from "react";
import type { Schema } from "@/lib/api/types";
import { Modal } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useReport } from "../queries";
import styles from "./relationships.module.css";

const REASONS: { value: Schema["ReportSubmission"]["reason"]; label: string }[] = [
  { value: "spam", label: "스팸 또는 광고" },
  { value: "harassment", label: "욕설·괴롭힘" },
  { value: "hate", label: "혐오 또는 차별" },
  { value: "sexualContent", label: "성적인 내용" },
  { value: "impersonation", label: "사칭" },
  { value: "other", label: "기타" },
];
const MAX_DESCRIPTION = 1000;

/** Report a profile or a representative review: a reason and an optional note. */
export function ReportDialog({
  target,
  subject,
  onClose,
}: {
  target: Schema["SafetyTarget"];
  /** What is being reported, e.g. "@jiyoon.zip 프로필". */
  subject: string;
  onClose: () => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const report = useReport();
  const [reason, setReason] = useState<Schema["ReportSubmission"]["reason"]>();
  const [description, setDescription] = useState("");

  async function submit() {
    if (!reason || report.isPending) return;
    try {
      await report.mutateAsync({ target, reason, ...(description.trim() ? { description: description.trim() } : {}) });
      notify("신고를 접수했어요. 검토한 뒤 필요한 조치를 할게요.");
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
            maxLength={MAX_DESCRIPTION}
            value={description}
            disabled={report.isPending}
            placeholder="상황을 알려 주시면 검토에 도움이 돼요."
            onChange={(event) => setDescription(event.target.value)}
          />
          <small className="char-count">{description.length.toLocaleString("ko-KR")}/{MAX_DESCRIPTION.toLocaleString("ko-KR")}</small>
        </label>
        <p className={styles.note}>신고만으로 바로 숨겨지지는 않아요. 운영자가 확인한 뒤 조치해요.</p>
        {report.error && <p className="field-error" role="alert">{report.error.message}</p>}
        <div className="modal-actions">
          <button type="button" className="button secondary" disabled={report.isPending} onClick={onClose}>
            취소
          </button>
          <button type="submit" className="button" disabled={!reason || report.isPending}>
            {report.isPending ? "접수 중…" : "신고하기"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
