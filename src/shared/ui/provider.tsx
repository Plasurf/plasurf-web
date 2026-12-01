"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import { Check, X } from "lucide-react";
import { createUIStore, type UIState } from "./store";

const UIContext = createContext<ReturnType<typeof createUIStore> | null>(null);
export function UIStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createUIStore);
  return (
    <UIContext.Provider value={store}>
      {children}
      <ToastViewport />
    </UIContext.Provider>
  );
}
export function useUIStore<T>(selector: (state: UIState) => T) {
  const store = useContext(UIContext);
  if (!store) throw new Error("UIStoreProvider is required.");
  return useStore(store, selector);
}
function ToastViewport() {
  const toast = useUIStore((state) => state.toast);
  const dismiss = useUIStore((state) => state.dismissToast);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismiss, 3500);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.error ? "toast-error" : ""}`} role="status">
      {toast.error ? <X size={19} /> : <Check size={19} />}
      <span>{toast.message}</span>
      <button aria-label="알림 닫기" onClick={dismiss}>
        <X size={16} />
      </button>
    </div>
  );
}
