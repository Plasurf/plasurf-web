"use client";

import { Modal } from "@/shared/ui/components";
import { GuestLoginLink } from "@/shared/layout/guest-shell";

/**
 * Asked when a guest tries something that needs an account (save, review,
 * visit): explains why and offers login, returning to this page afterwards.
 */
export function LoginPrompt({ action, onClose }: { action: string; onClose: () => void }) {
  return (
    <Modal title="로그인이 필요해요" onClose={onClose}>
      <h3>로그인하고 {action}</h3>
      <p className="muted">
        장소 정보는 로그인 없이 볼 수 있어요. 저장과 기록, 지인의 장소는 로그인한 뒤에 이용할 수 있어요.
      </p>
      <div className="modal-actions">
        <button type="button" className="button secondary" onClick={onClose}>
          취소
        </button>
        <GuestLoginLink className="button" label="로그인" />
      </div>
    </Modal>
  );
}
