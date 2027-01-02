"use client";
import { useRefreshSession } from "@/features/auth/hooks";

import { useState } from "react";
import { TabList } from "@/shared/ui/tabs";
import { LogOut, Newspaper, UserX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { accounts } from "@/lib/data/accounts";
import type { MyProfile } from "@/lib/data/types";
import { Modal } from "@/shared/ui/components";
import { BlockedProfilesPanel, CloseFriendsPanel } from "@/features/relationships/components/relationship-panels";
import { ProfileEditor } from "./profile-editor";
import styles from "./profile-settings.module.css";
import accountStyles from "@/features/account/components/account.module.css";
import { WithdrawalDialog } from "@/features/account/components/withdrawal-dialog";
import { SignInMethods } from "@/features/account/components/sign-in-methods";
import { LocationConsentSettings } from "@/features/location/components/location-consent-settings";
import { ProfileManager } from "@/features/account/components/profile-manager";

const tabs = [
  { key: "profile", name: "프로필 편집" },
  { key: "closeFriends", name: "친한 친구" },
  { key: "blocked", name: "차단 관리" },
  { key: "account", name: "계정 설정" },
] as const;
type Tab = (typeof tabs)[number]["key"];

export function ProfileSettings({
  profile,
  initialTab = "profile",
  onClose,
}: {
  profile: MyProfile;
  initialTab?: Tab;
  onClose: () => void;
}) {
  const router = useRouter();
  const refresh = useRefreshSession();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [editingBusy, setEditingBusy] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState("");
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
      <TabList
        label="설정 항목"
        idPrefix="settings"
        tabs={tabs.map(({ key, name }) => ({ key, label: name }))}
        selected={tab}
        onSelect={(key) => select(tabs.findIndex((item) => item.key === key))}
        className={styles.tabs}
        disabled={busy}
      />
      {/* The panels scroll inside a fixed-height dialog, so switching tabs keeps its size. */}
      <div className={styles.panels}>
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
          <ProfileManager active={tab === "account"} currentId={profile.id} onWithdraw={() => setWithdrawing(true)} />
          <SignInMethods active={tab === "account"} />
          <LocationConsentSettings active={tab === "account"} />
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
            <>
              {/* Mobile has no 더 보기 menu; notices are reached from here too. */}
              <Link href="/notices" className={styles.logout}>
                <Newspaper size={18} />
                공지사항
              </Link>
              <button type="button" className={styles.logout} onClick={() => setConfirming(true)}>
                <LogOut size={18} />
                로그아웃
              </button>
              <button type="button" className={accountStyles.withdraw} onClick={() => setWithdrawing(true)}>
                <UserX size={18} />
                계정 탈퇴
              </button>
            </>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          {withdrawing && <WithdrawalDialog onClose={() => setWithdrawing(false)} />}
        </div>
      </div>
    </Modal>
  );
}
