"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { UsernameStatus } from "@/features/auth/components/username-status";
import { useUsernameCheck } from "@/features/auth/use-username-check";
import { MAX_NICKNAME, MAX_PROFILES } from "@/lib/data/profiles";
import { profiles } from "@/lib/data/profiles";
import { DataError } from "@/lib/data/errors";
import { textLength } from "@/lib/data/text";
import { normalizeUsername, usernameProblem } from "@/lib/data/username";
import { Avatar, Modal } from "@/shared/ui/components";
import { useMyProfiles, useSwitchProfile } from "../use-my-profiles";
import styles from "./profile-switcher.module.css";

const LIMIT_NOTE = `프로필은 ${MAX_PROFILES}개까지 만들 수 있어요. 새로 만들려면 계정 설정에서 쓰지 않는 프로필을 삭제해 주세요.`;

/**
 * My account's profiles: switch this tab to another one, or make a new one
 * (up to MAX_PROFILES, policy: 여러 프로필 사용). Other tabs keep theirs.
 */
export function ProfileSwitcher({ currentId, onClose }: { currentId: string; onClose: () => void }) {
  const list = useMyProfiles();
  const switchTo = useSwitchProfile();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onClose();
    } catch (e) {
      const code = e instanceof DataError ? e.code : "";
      // Another tab changed the list: show it as it is now.
      if (code === "PROFILE_LIMIT_REACHED" || code === "PROFILE_UNAVAILABLE") void list.refetch();
      if (code === "PROFILE_LIMIT_REACHED") {
        setCreating(false);
        setError(LIMIT_NOTE);
      } else setError((e as Error).message);
      setBusy(false);
    }
  }

  const items = list.data ?? [];
  const full = items.length >= MAX_PROFILES;
  return (
    <Modal title={creating ? "새 프로필 만들기" : "프로필 전환"} onClose={() => { if (!busy) onClose(); }}>
      {creating ? (
        <CreateProfileForm
          busy={busy}
          error={error}
          onCancel={() => { setCreating(false); setError(""); }}
          onCreate={(input) => run(async () => {
            const created = await profiles.create(input);
            // Made: the list has it now, whatever the switch does.
            void list.refetch();
            try {
              await switchTo(created.id, created.username);
            } catch {
              // Not made again (its username is taken now): pick it from the list.
              setCreating(false);
              throw new Error(`@${created.username} 프로필을 만들었지만 전환하지 못했어요. 목록에서 다시 골라 주세요.`);
            }
          })}
        />
      ) : (
        <>
          <p className={styles.lead}>이 탭에서 활동할 프로필을 골라 주세요. 다른 탭은 지금 프로필을 그대로 써요.</p>
          <ul className={styles.list}>
            {items.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.row}
                  aria-current={item.id === currentId || undefined}
                  disabled={busy}
                  onClick={() => (item.id === currentId ? onClose() : void run(() => switchTo(item.id, item.username)))}
                >
                  <Avatar name={item.nickname ?? item.username} photo={item.photo} index={index} />
                  <span className={styles.name}>
                    {item.nickname ?? item.username}
                    <small>@{item.username}{item.isDefault && " · 기본 프로필"}</small>
                  </span>
                  {item.id === currentId && <Check size={18} className={styles.check} aria-label="지금 프로필" />}
                </button>
              </li>
            ))}
          </ul>
          {error && <p className="field-error" role="alert">{error}</p>}
          <button type="button" className={styles.add} disabled={busy || full || !list.data} onClick={() => setCreating(true)}>
            <Plus size={18} />
            새 프로필 만들기
          </button>
          {full && error !== LIMIT_NOTE && <p className={styles.note}>{LIMIT_NOTE}</p>}
        </>
      )}
    </Modal>
  );
}

function CreateProfileForm({ busy, error, onCancel, onCreate }: {
  busy: boolean;
  error: string;
  onCancel: () => void;
  onCreate: (input: { username: string; nickname: string | null }) => void;
}) {
  const [username, setUsername] = useState("");
  const [nickname, setNickname] = useState("");
  const check = useUsernameCheck(username);
  const problem = username ? usernameProblem(normalizeUsername(username)) : null;
  const tooLong = textLength(nickname) > MAX_NICKNAME;
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (problem || tooLong || check.status === "taken") return;
        onCreate({ username: normalizeUsername(username), nickname: nickname.trim() || null });
      }}
    >
      <p className={styles.lead}>새 프로필은 공개 프로필로 시작하고, 저장·리뷰·팔로우를 따로 가져요. 만들면 이 탭이 새 프로필로 바뀌어요.</p>
      <label className="form-field">
        사용자명
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase())}
          autoCapitalize="none"
          spellCheck={false}
          required
          autoFocus
          disabled={busy}
          placeholder="my.other.surf"
        />
        {problem ? <small className="field-error">{problem}</small> : <UsernameStatus status={check.status} />}
      </label>
      <label className="form-field">
        닉네임 <small>선택</small>
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} disabled={busy} placeholder="어떻게 불러 드릴까요?" />
        {tooLong && <small className="field-error">닉네임은 {MAX_NICKNAME}자 이하로 입력해 주세요.</small>}
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>이전</button>
        <button type="submit" className="button" disabled={busy || !username || !!problem || tooLong || check.status === "taken" || check.status === "checking"}>
          {busy ? "만드는 중…" : "만들기"}
        </button>
      </div>
    </form>
  );
}
