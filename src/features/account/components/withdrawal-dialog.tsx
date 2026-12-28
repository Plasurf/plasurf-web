"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RECOVERY_DAYS, SIGNUP_CODE_MINUTES } from "@/lib/data/accounts";
import { accounts } from "@/lib/data/accounts";
import { useAccountId } from "@/features/auth/queries";
import { keys } from "@/shared/query/keys";
import { DEMO_CODE } from "@/lib/mock/demo-code";
import { Modal } from "@/shared/ui/components";
import { routes } from "@/shared/routes";
import styles from "./account.module.css";
import { MailPrivacyNote } from "@/features/privacy/components/privacy-policy-link";

/**
 * Schedules the account's withdrawal (policy: 계정 탈퇴와 복구): what happens,
 * then a code mailed to the registered email, then the withdrawal itself.
 * The session ends there; the recovery page says until when it can be undone.
 */
export function WithdrawalDialog({ onClose }: { onClose: () => void }) {
  const account = useQuery({ queryKey: keys.myAccount(useAccountId()), queryFn: () => accounts.account() });
  const email = { data: account.data?.email };
  const [challengeId, setChallengeId] = useState<string>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () => run(async () => {
    const sent = await accounts.sendWithdrawalCode();
    setChallengeId(sent.challengeId);
    setCode("");
  });

  const withdraw = () => run(async () => {
    const { recoveryDeadline } = await accounts.scheduleWithdrawal(challengeId!, code.trim());
    // The account's session is over: load the recovery page afresh, leaving
    // nothing of it in memory (and before the shell sends a guest to login).
    window.location.replace(routes.accountRecovery(recoveryDeadline));
  });

  return (
    <Modal title="계정을 탈퇴할까요?" onClose={() => { if (!busy) onClose(); }}>
      {!challengeId ? (
        <>
          <ul className={styles.notes}>
            <li>바로 로그아웃되고, 이 계정의 모든 프로필과 저장·리뷰·게시글이 다른 사람에게 보이지 않아요.</li>
            <li>{RECOVERY_DAYS}일 안에는 등록한 이메일로 확인하고 탈퇴를 취소할 수 있어요.</li>
            <li>{RECOVERY_DAYS}일이 지나면 계정과 올린 사진이 완전히 지워지고 되돌릴 수 없어요.</li>
          </ul>
          <p className={styles.lead}>
            본인 확인을 위해 {email.data ? <strong>{email.data}</strong> : "등록한 이메일"}로 인증 코드를 보내드려요.
          </p>
          <MailPrivacyNote />
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={onClose}>취소</button>
            <button type="button" className="button" disabled={busy} onClick={() => void sendCode()}>
              {busy ? "보내는 중…" : "인증 코드 받기"}
            </button>
          </div>
        </>
      ) : (
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); void withdraw(); }}>
          <p className={styles.lead}>
            {email.data ? <strong>{email.data}</strong> : "등록한 이메일"}로 보낸 6자리 코드를 입력해 주세요.
            코드는 {SIGNUP_CODE_MINUTES}분 동안 쓸 수 있어요.
          </p>
          <div className="prototype-code-note">
            화면 체험용 인증 코드 <strong>{DEMO_CODE}</strong>
            <span>실제 메일은 발송되지 않아요.</span>
          </div>
          <label className="form-field">
            인증 코드
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              autoFocus
              disabled={busy}
            />
          </label>
          <button type="button" className={`text-link ${styles.resend}`} disabled={busy} onClick={() => void sendCode()}>
            코드 다시 받기
          </button>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={onClose}>취소</button>
            <button type="submit" className={`button ${styles.danger}`} disabled={busy || code.length !== 6}>
              {busy ? "탈퇴 예약 중…" : "탈퇴 예약"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
