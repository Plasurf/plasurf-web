"use client";
import { useState } from "react";
import type { PlaceRecord, RecordPatch } from "@/lib/data/types";
import { useRecordActions } from "./my-records";
import { useUIStore } from "@/shared/ui/provider";
import type { Editor } from "./options";
export function usePlaceRecordEditor(id: string, record?: PlaceRecord) {
  const patchRecord = useRecordActions();
  const notify = useUIStore((state) => state.notify);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [editError, setEditError] = useState("");
  const [viewingReview, setViewingReview] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function openEditor(next: Editor) {
    setMemo(record?.memo ?? "");
    setEditError("");
    setEditor(next);
  }
  async function patch(body: RecordPatch, message: string) {
    if (busy) return false;
    setBusy(true);
    setEditError("");
    try {
      await patchRecord(id, body);
      notify(message);
      return true;
    } catch (error) {
      setEditError((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function apply(body: RecordPatch, message: string) {
    if (await patch(body, message)) setEditor(null);
  }
  return {
    editor, memo, setMemo, busy, editError, setEditError,
    viewingReview, setViewingReview, deleting, setDeleting,
    setEditor, openEditor, patch, apply,
  };
}
