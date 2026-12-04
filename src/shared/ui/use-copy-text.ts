"use client";
import { useCallback } from "react";
import { useUIStore } from "./provider";

/** Copy text to the clipboard and say how it went; resolves to success. */
export function useCopyText() {
  const notify = useUIStore((state) => state.notify);
  return useCallback(async (text: string, messages: { done: string; failed: string }) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(messages.done);
      return true;
    } catch {
      notify(messages.failed, true);
      return false;
    }
  }, [notify]);
}
