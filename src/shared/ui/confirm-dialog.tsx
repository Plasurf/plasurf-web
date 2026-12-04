"use client";
import { useState, type ReactNode } from "react";
import { Modal } from "./components";

/**
 * "…할까요?" before an action that can't be taken back. While the action runs
 * both buttons are locked and the dialog can't be closed; if it fails, the
 * error shows here and the dialog stays open. The caller closes it on success.
 */
export function ConfirmDialog({ title, children, confirmLabel, busyLabel, onConfirm, onClose, error }: {
  title: string;
  /** What will happen, shown above the buttons. */
  children: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
  /** An error the caller reports itself (instead of throwing). */
  error?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const message = failure || error;
  async function confirm() {
    setBusy(true);
    setFailure("");
    try {
      await onConfirm();
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={title} onClose={() => { if (!busy) onClose(); }}>
      {children}
      {message && <p className="field-error" role="alert">{message}</p>}
      <div className="modal-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={onClose}>취소</button>
        <button type="button" className="button" disabled={busy} onClick={() => void confirm()}>
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
