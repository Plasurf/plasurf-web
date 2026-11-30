"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, X } from "lucide-react";
import { api } from "@/lib/api/client";
import type {
  PlaceRecord,
  Profile,
  RecordPatch,
  Session,
} from "@/lib/api/types";

type AppContext = {
  ready: boolean;
  session: Session;
  profile: Profile | null;
  records: Record<string, PlaceRecord>;
  refresh: () => Promise<void>;
  patchRecord: (id: string, patch: RecordPatch) => Promise<PlaceRecord>;
  notify: (message: string, error?: boolean) => void;
};
const Context = createContext<AppContext | null>(null);
export function usePlasurf() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("PlasurfProvider is required.");
  return ctx;
}
export function PlasurfProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session>({ state: "anonymous" });
  const [profile, setProfile] = useState<Profile | null>(null);
  const [records, setRecords] = useState<Record<string, PlaceRecord>>({});
  const [toast, setToast] = useState<{
    message: string;
    error?: boolean;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((message: string, error = false) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, error });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);
  const refresh = useCallback(async () => {
    const current = await api.session();
    setSession(current);
    if (current.state === "authenticated") {
      const [p, saved, recorded] = await Promise.all([
        api.profile(),
        api.records("saved"),
        api.records("recorded"),
      ]);
      setProfile(p);
      setRecords(
        Object.fromEntries(
          [...saved.items, ...recorded.items].map((e) => [
            e.record.placeId,
            e.record,
          ]),
        ),
      );
    } else {
      setProfile(null);
      setRecords({});
    }
    setReady(true);
  }, []);
  useEffect(() => {
    refresh().catch((error) => {
      notify(error.message, true);
      setReady(true);
    });
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [refresh, notify]);
  useEffect(() => {
    const expired = () => {
      refresh().catch(() => {
        setSession({ state: "anonymous" });
        setProfile(null);
        setRecords({});
      });
    };
    window.addEventListener("plasurf:session-expired", expired);
    return () => window.removeEventListener("plasurf:session-expired", expired);
  }, [refresh]);
  const patchRecord = useCallback(async (id: string, patch: RecordPatch) => {
    const record = await api.patchRecord(id, patch);
    setRecords((prev) => ({ ...prev, [id]: record }));
    return record;
  }, []);
  return (
    <Context.Provider
      value={{ ready, session, profile, records, refresh, patchRecord, notify }}
    >
      {children}
      {toast && (
        <div
          className={`toast ${toast.error ? "toast-error" : ""}`}
          role="status"
        >
          {toast.error ? <X size={19} /> : <Check size={19} />}
          <span>{toast.message}</span>
          <button aria-label="알림 닫기" onClick={() => setToast(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
