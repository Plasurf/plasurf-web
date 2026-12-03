"use client";

import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import type { Schema } from "@/lib/api/types";
import { Modal } from "@/shared/ui/components";
import { useUIStore } from "@/shared/ui/provider";
import { useSetBlocked } from "../queries";
import { ReportDialog } from "./report-dialog";
import styles from "./relationships.module.css";

/** The ⋯ menu on someone else's profile: report and block / unblock. */
export function ProfileSafetyMenu({ profile, blocked }: { profile: Schema["ProfileInfo"]; blocked: boolean }) {
  const [step, setStep] = useState<"menu" | "report" | "block">();
  const name = `@${profile.username}`;
  return (
    <>
      <button
        type="button"
        className={`icon-button ${styles.more}`}
        aria-label={`${name} 더 보기`}
        aria-haspopup="dialog"
        onClick={() => setStep("menu")}
      >
        <MoreHorizontal size={20} />
      </button>
      {step === "menu" && (
        <Modal title={`${name} 메뉴`} onClose={() => setStep(undefined)}>
          <div className="ig-action-list">
            <button className={styles.danger} onClick={() => setStep("report")}>신고하기</button>
            <button className={styles.danger} onClick={() => setStep("block")}>{blocked ? "차단 해제" : "차단하기"}</button>
            <button onClick={() => setStep(undefined)}>취소</button>
          </div>
        </Modal>
      )}
      {step === "report" && (
        <ReportDialog
          target={{ kind: "profile", profileId: profile.id }}
          subject={`${name} 프로필`}
          onClose={() => setStep(undefined)}
        />
      )}
      {step === "block" && (
        <BlockConfirm profile={profile} blocked={blocked} onClose={() => setStep(undefined)} />
      )}
    </>
  );
}

export function BlockConfirm({
  profile,
  blocked,
  onClose,
}: {
  profile: Schema["ProfileSummary"];
  blocked: boolean;
  onClose: () => void;
}) {
  const notify = useUIStore((state) => state.notify);
  const setBlocked = useSetBlocked();
  const name = `@${profile.username}`;

  async function confirm() {
    try {
      await setBlocked.mutateAsync({ id: profile.id, blocked: !blocked });
      notify(blocked ? "차단을 해제했어요. 이전 팔로우는 복구되지 않아요." : `${name}님을 차단했어요.`);
      onClose();
    } catch {
      /* Shown in the dialog. */
    }
  }

  return (
    <Modal title={blocked ? "차단 해제" : "차단하기"} onClose={() => { if (!setBlocked.isPending) onClose(); }}>
      <h3>{blocked ? `${name}님의 차단을 해제할까요?` : `${name}님을 차단할까요?`}</h3>
      <ul className={styles.effects}>
        {blocked ? (
          <>
            <li>서로의 프로필과 기록을 다시 볼 수 있어요.</li>
            <li>이전 팔로우와 친한 친구 관계는 복구되지 않아요.</li>
          </>
        ) : (
          <>
            <li>서로의 게시글·장소 기록·팔로우 목록을 볼 수 없어요.</li>
            <li>서로의 팔로우, 친한 친구, 대기 중인 요청이 정리돼요.</li>
            <li>상대에게 차단 사실을 알리지 않아요.</li>
          </>
        )}
      </ul>
      {setBlocked.error && <p className="field-error" role="alert">{setBlocked.error.message}</p>}
      <div className="modal-actions">
        <button type="button" className="button secondary" disabled={setBlocked.isPending} onClick={onClose}>
          취소
        </button>
        <button type="button" className="button" disabled={setBlocked.isPending} onClick={() => void confirm()}>
          {setBlocked.isPending ? "처리 중…" : blocked ? "차단 해제" : "차단"}
        </button>
      </div>
    </Modal>
  );
}
