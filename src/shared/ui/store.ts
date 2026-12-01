import { createStore } from "zustand/vanilla";

export type UIState = {
  utility: "search" | "notifications" | "more" | null;
  creating: boolean;
  flowOpen: boolean;
  toast: { id: number; message: string; error: boolean } | null;
  sequence: number;
  setUtility: (value: UIState["utility"]) => void;
  setCreating: (value: boolean) => void;
  setFlowOpen: (value: boolean) => void;
  notify: (message: string, error?: boolean) => void;
  dismissToast: () => void;
  reset: () => void;
};
export const createUIStore = () =>
  createStore<UIState>()((set) => ({
    utility: null,
    creating: false,
    flowOpen: false,
    toast: null,
    sequence: 0,
    setUtility: (utility) => set({ utility }),
    setCreating: (creating) => set({ creating }),
    setFlowOpen: (flowOpen) => set({ flowOpen }),
    notify: (message, error = false) =>
      set((state) => ({
        sequence: state.sequence + 1,
        toast: { id: state.sequence + 1, message, error },
      })),
    dismissToast: () => set({ toast: null }),
    reset: () =>
      set({ utility: null, creating: false, flowOpen: false, toast: null }),
  }));
