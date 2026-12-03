"use client";
import { useRefreshSession } from "@/features/auth/hooks";

import { useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { accounts } from "@/lib/data/accounts";
import type { MyProfile } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { BlockedProfilesPanel, CloseFriendsPanel } from "@/features/relationships/components/relationship-panels";
import { ProfileEditor } from "./profile-editor";
import styles from "./profile-settings.module.css";

const tabs = [
  { key: "profile", name: "프로필 편집" },
  { key: "closeFriends", name: "친한 친구" },
  { key: "blocked", name: "차단 관리" },
  { key: "account", name: "계정 설정" },
] as const;
type Tab = (typeof tabs)[number]["key"];

export function ProfileSettings({
  profile,
  onClose,
}: {
  profile: MyProfile;
  onClose: () => void;
}) {
  const router = useRouter();
  const refresh = useRefreshSession();
  const [tab, setTab] = useState<Tab>("profile");
  const [editingBusy, setEditingBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const busy = editingBusy || loggingOut;

  function select(index: number) {
    if (busy) return;
    setTab(tabs[index].key);
    setConfirming(false);
    setError("");
  }

  async function logout() {
    if (busy) return;
    setLoggingOut(true);
    setError("");
    try {
      await accounts.logout();
      await refresh();
      onClose();
      router.replace("/login");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <Modal title="설정" className={styles.modal} onClose={() => { if (!busy) onClose(); }}>
      <div className={styles.tabs} role="tablist" aria-label="설정 항목">
        {tabs.map((item, index) => (
          <button
            type="button"
            role="tab"
            key={item.key}
            id={`settings-tab-${item.key}`}
            aria-selected={tab === item.key}
            aria-controls={`settings-panel-${item.key}`}
            tabIndex={tab === item.key ? 0 : -1}
            disabled={busy}
            ref={(node) => { tabRefs.current[index] = node; }}
            onClick={() => select(index)}
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const last = tabs.length - 1;
              const next = event.key === "Home" ? 0 : event.key === "End" ? last
                : event.key === "ArrowRight" ? (index + 1) % tabs.length : (index + last) % tabs.length;
              select(next);
              tabRefs.current[next]?.focus();
            }}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="settings-panel-profile"
        aria-labelledby="settings-tab-profile"
        hidden={tab !== "profile"}
      >
        <ProfileEditor profile={profile} onClose={onClose} onBusyChange={setEditingBusy} />
      </div>
      <div
        role="tabpanel"
        id="settings-panel-closeFriends"
        aria-labelledby="settings-tab-closeFriends"
        hidden={tab !== "closeFriends"}
      >
        <CloseFriendsPanel profileId={profile.id} active={tab === "closeFriends"} />
      </div>
      <div
        role="tabpanel"
        id="settings-panel-blocked"
        aria-labelledby="settings-tab-blocked"
        hidden={tab !== "blocked"}
      >
        <BlockedProfilesPanel active={tab === "blocked"} />
      </div>
      <div
        role="tabpanel"
        id="settings-panel-account"
        aria-labelledby="settings-tab-account"
        hidden={tab !== "account"}
      >
        <div className={styles.account}>
          <strong>@{profile.username}</strong>
          <p>현재 로그인한 계정</p>
        </div>
        {confirming ? (
          <div className={styles.confirm}>
            <h3>로그아웃할까요?</h3>
            <p>저장한 장소와 기록은 그대로 보관됩니다.</p>
            <div className="modal-actions">
              <button type="button" className="button secondary" disabled={loggingOut} onClick={() => setConfirming(false)}>
                취소
              </button>
              <button type="button" className="button" disabled={loggingOut} onClick={() => void logout()}>
                {loggingOut ? "로그아웃 중…" : "로그아웃"}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={styles.logout} onClick={() => setConfirming(true)}>
            <LogOut size={18} />
            로그아웃
          </button>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
