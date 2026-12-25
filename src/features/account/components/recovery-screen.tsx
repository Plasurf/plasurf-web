"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import text from "@/features/auth/components/auth-content.module.css";
import { useRefreshSession } from "@/features/auth/hooks";
import { accounts } from "@/lib/data/accounts";
import { DataError, isDataError } from "@/lib/data/errors";
import { Loading } from "@/shared/ui/components";
import { formatFullDate } from "@/shared/ui/format";

/**
 * Account withdrawal, after the fact (policy: 계정 탈퇴와 복구).
 * - `?scheduled=deadline`: just scheduled; signing in again before the
 *   deadline offers to take it back.
 * - otherwise: a pending account signed in again (withdrawalPending); one
 *   button takes the withdrawal back and continues signed in.
 */
export function RecoveryScreen() {
  const scheduled = useSearchParams().get("scheduled");
  return <AuthFrame>{scheduled ? <Scheduled deadline={scheduled} /> : <CancelWithdrawal />}</AuthFrame>;
}

function Scheduled({ deadline }: { deadline: string }) {
  return (
    <>
      <h1 className={text.title}>탈퇴가 예약됐어요.</h1>
      <p className={text.lead}>
        {formatFullDate(deadline)}까지 다시 로그인하면 계정 삭제를 취소할 수 있어요.
        그때까지 프로필과 기록은 다른 사람에게 보이지 않아요.
      </p>
      <div className={text.actions}>
        <Link className="button secondary" href="/explore">로그인 없이 둘러보기</Link>
      </div>
    </>
  );
}

function CancelWithdrawal() {
  const router = useRouter();
  const refresh = useRefreshSession();
  const status = useQuery({ queryKey: ["withdrawal-recovery"], queryFn: () => accounts.withdrawalRecovery(), retry: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await accounts.cancelWithdrawal();
      await refresh();
      router.replace("/");
    } catch (e) {
      // No answer (or a second click after one that went through): the refresh
      // cookie says whether the account is back (API: 탈퇴 예약 철회).
      if (isDataError(e, "unavailable") || (e instanceof DataError && e.code === "WITHDRAWAL_RECOVERY_UNAVAILABLE")) {
        const now = await refresh().catch(() => null);
        if (now?.state === "authenticated") {
          router.replace("/");
          return;
        }
      }
      setError((e as Error).message);
      setBusy(false);
    }
  }

  if (status.isPending) return <Loading />;
  if (status.error)
    return (
      <>
        <h1 className={text.title}>다시 로그인해 주세요.</h1>
        <p className={text.lead}>{status.error.message}</p>
        <div className={text.actions}>
          <Link className="button" href="/login">로그인하기</Link>
        </div>
      </>
    );
  return (
    <>
      <h1 className={text.title}>계정 삭제를 취소할까요?</h1>
      <p className={text.lead}>
        탈퇴가 예약된 계정이에요. {formatFullDate(status.data.recoveryDeadline)}이 지나면 계정과 기록이 모두 지워져요.
        취소하면 바로 다시 이용할 수 있어요.
      </p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className={text.actions}>
        <button type="button" className="button" disabled={busy} onClick={() => void cancel()}>
          {busy ? "취소하는 중…" : "계정 삭제 취소"}
        </button>
        <Link className="button secondary" href="/login" aria-disabled={busy}>
          그대로 두기
        </Link>
      </div>
    </>
  );
}
