"use client";
import { useState } from "react";

import { Bookmark, Check } from "lucide-react";

import { ConfirmDialog } from "@/shared/ui/confirm-dialog";

import { useUIStore } from "@/shared/ui/provider";
import { useMyPlaceRecord, useRecordActions } from "../my-records";
import { useAccountId } from "@/features/auth/queries";
import { LoginPrompt } from "@/features/auth/components/login-prompt";

type SaveButtonProps = {
  id: string;
  label?: boolean;
  className?: string;
  /** Whether I saved it, as the card's place says (`viewer.savedByMe`): no record request needed. */
  savedByMe?: boolean;
};

export function SaveButton(props: SaveButtonProps) {
  // Saving needs an account (policy): guests get a login prompt instead.
  return useAccountId() ? <MemberSaveButton {...props} /> : <GuestSaveButton {...props} />;
}

function GuestSaveButton({ label = false, className = "" }: SaveButtonProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`${label ? "button" : "save-button"} ${className}`}
        aria-label="장소 저장"
        aria-haspopup="dialog"
        onClick={() => setAsking(true)}
      >
        <Bookmark size={label ? 19 : 20} fill="none" />{" "}
        {label && "내 장소에 저장"}
      </button>
      {asking && <LoginPrompt action="장소를 저장할까요?" onClose={() => setAsking(false)} />}
    </>
  );
}

function MemberSaveButton({ id, label = false, className = "", savedByMe }: SaveButtonProps) {
  const state = useMyPlaceRecord(id, { savedByMe });
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const saved = state.saved;
  async function save() {
    setBusy(true);
    try {
      await patchRecord(id, { saved: !saved });
      notify(
        saved
          ? "저장을 해제했어요. 남긴 기록은 그대로 보관돼요."
          : "내 장소에 저장했어요.",
      );
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  return (
    <>
      <button
        className={`${label ? "button" : "save-button"} ${saved ? "is-saved" : ""} ${className}`}
        disabled={busy || state.pending}
        aria-label={state.error ? "저장 상태 다시 불러오기" : saved ? "장소 저장 해제" : "장소 저장"}
        aria-pressed={saved}
        onClick={() => state.error ? state.retry() : (saved ? setConfirm(true) : save())}
      >
        {label && saved ? (
          <Check size={19} />
        ) : (
          <Bookmark
            size={label ? 19 : 20}
            fill={saved ? "currentColor" : "none"}
          />
        )}{" "}
        {label && (busy ? "저장 중…" : saved ? "저장됨" : "내 장소에 저장")}
      </button>
      {confirm && (
        <ConfirmDialog
          title="장소 저장을 해제할까요?"
          confirmLabel="저장 해제"
          busyLabel="해제하는 중…"
          onClose={() => setConfirm(false)}
          onConfirm={save}
        >
          <p className="muted">
            저장 목록에서 장소가 사라져요. 메모와 방문 상태, 남긴 기록은 그대로
            보관됩니다.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
