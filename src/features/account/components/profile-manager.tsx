"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAccountId } from "@/features/auth/queries";
import { useRefreshSession } from "@/features/auth/hooks";
import { useMyProfiles } from "@/features/profiles/use-my-profiles";
import { accounts } from "@/lib/data/accounts";
import { profiles } from "@/lib/data/profiles";
import { DataError } from "@/lib/data/errors";
import type { AccountProfile } from "@/lib/data/types";
import { USERNAME_HOLD_DAYS } from "@/lib/data/username";
import { DEMO_CODE } from "@/lib/mock/demo-code";
import { Modal } from "@/shared/ui/components";
import { keys } from "@/shared/query/keys";
import { useUIStore } from "@/shared/ui/provider";
import methodStyles from "./sign-in-methods.module.css";
import styles from "./account.module.css";
import { MailPrivacyNote } from "@/features/privacy/components/privacy-policy-link";

/**
 * My account's profiles in account settings (policy: 여러 프로필 사용, 개별
 * 프로필 삭제): which one a sign-in starts with, and deleting one.
 */
export function ProfileManager({ active, currentId, onWithdraw }: { active: boolean; currentId: string; onWithdraw: () => void }) {
  const client = useQueryClient();
  const accountId = useAccountId();
  const notify = useUIStore((state) => state.notify);
  const list = useMyProfiles(active);
  const [deleting, setDeleting] = useState<AccountProfile>();
  const [busy, setBusy] = useState("");

  async function makeDefault(profile: AccountProfile) {
    setBusy(profile.id);
    try {
      await profiles.setDefault(profile.id);
      await client.invalidateQueries({ queryKey: keys.myProfiles(accountId) });
      notify(`다음 로그인부터 @${profile.username} 프로필로 시작해요.`);
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy("");
    }
  }

  if (!list.data) return list.error ? <p className="field-error" role="alert">{list.error.message}</p> : null;
  return (
    <section className={methodStyles.methods} aria-labelledby="my-profiles">
      <h3 id="my-profiles">내 프로필</h3>
      <ul>
        {list.data.map((profile) => (
          <li key={profile.id}>
            <span className={methodStyles.name}>
              {profile.nickname ?? profile.username}
              <small>@{profile.username}{profile.id === currentId && " · 지금 프로필"}</small>
            </span>
            {profile.isDefault ? (
              <span className={methodStyles.linked}>기본 프로필</span>
            ) : (
              <button type="button" className="text-link" disabled={!!busy} onClick={() => void makeDefault(profile)}>
                {busy === profile.id ? "바꾸는 중…" : "기본으로"}
              </button>
            )}
            <button type="button" className={styles.remove} disabled={!!busy} onClick={() => setDeleting(profile)}>삭제</button>
          </li>
        ))}
      </ul>
      <p className={methodStyles.note}>기본 프로필은 로그인할 때 처음 쓰는 프로필이에요. 프로필 전환은 프로필 화면의 전환 버튼으로 해요.</p>
      {deleting && (
        <DeleteProfileDialog
          profile={deleting}
          others={list.data.filter(({ id }) => id !== deleting.id)}
          currentId={currentId}
          onClose={() => { setDeleting(undefined); void list.refetch(); }}
          onWithdraw={() => { setDeleting(undefined); onWithdraw(); }}
        />
      )}
    </section>
  );
}

function DeleteProfileDialog({ profile, others, currentId, onClose, onWithdraw }: {
  profile: AccountProfile;
  others: AccountProfile[];
  currentId: string;
  onClose: () => void;
  onWithdraw: () => void;
}) {
  const router = useRouter();
  const refresh = useRefreshSession();
  const notify = useUIStore((state) => state.notify);
  const [replacement, setReplacement] = useState(others[0]?.id ?? "");
  const [challengeId, setChallengeId] = useState<string>();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The server says it is the last one (other profiles went in another tab).
  const [last, setLast] = useState(others.length === 0);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (e instanceof DataError && e.code === "LAST_PROFILE") setLast(true);
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const sendCode = () => run(async () => {
    const [sent, account] = await Promise.all([profiles.sendDeletionCode(profile.id), accounts.account()]);
    setEmail(account.email);
    setChallengeId(sent.challengeId);
    setCode("");
  });

  const remove = () => run(async () => {
    await profiles.delete(profile.id, { challengeId: challengeId!, code, ...(profile.isDefault ? { replacementDefaultProfileId: replacement } : {}) });
    await refresh();
    notify(`@${profile.username} 프로필을 삭제했어요.`);
    onClose();
    if (profile.id === currentId) router.replace("/");
  });

  return (
    <Modal title={`@${profile.username} 프로필을 삭제할까요?`} onClose={() => { if (!busy) onClose(); }}>
      {last ? (
        <>
          <p className={styles.lead}>마지막 프로필은 삭제할 수 없어요. 모든 프로필을 지우려면 계정 탈퇴를 이용해 주세요.</p>
          <div className="modal-actions">
            <button type="button" className="button secondary" onClick={onClose}>닫기</button>
            <button type="button" className="button" onClick={onWithdraw}>계정 탈퇴 안내</button>
          </div>
        </>
      ) : !challengeId ? (
        <>
          <ul className={styles.notes}>
            <li>이 프로필의 저장·리뷰·게시글과 팔로우·알림이 모두 지워지고 되돌릴 수 없어요.</li>
            <li>사용자명 @{profile.username}은 {USERNAME_HOLD_DAYS}일 동안 아무도 쓸 수 없어요.</li>
            {profile.id === currentId && <li>지금 쓰는 프로필이라, 삭제하면 기본 프로필로 바뀌어요.</li>}
          </ul>
          {profile.isDefault && (
            <fieldset className={styles.choices}>
              <legend>기본 프로필로 쓸 프로필</legend>
              {others.map((item) => (
                <label key={item.id}>
                  <input type="radio" name="replacement" checked={replacement === item.id} onChange={() => setReplacement(item.id)} />
                  {item.nickname ?? item.username} <small>@{item.username}</small>
                </label>
              ))}
            </fieldset>
          )}
          <p className={styles.lead}>본인 확인을 위해 등록한 이메일로 인증 코드를 보내드려요.</p>
          <MailPrivacyNote />
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={onClose}>취소</button>
            <button type="button" className="button" disabled={busy} onClick={() => void sendCode()}>{busy ? "보내는 중…" : "인증 코드 받기"}</button>
          </div>
        </>
      ) : (
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); void remove(); }}>
          <p className={styles.lead}><strong>{email}</strong>로 보낸 6자리 코드를 입력해 주세요.</p>
          <div className="prototype-code-note">
            화면 체험용 인증 코드 <strong>{DEMO_CODE}</strong>
            <span>실제 메일은 발송되지 않아요.</span>
          </div>
          <label className="form-field">
            인증 코드
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required autoFocus disabled={busy} />
          </label>
          <button type="button" className={`text-link ${styles.resend}`} disabled={busy} onClick={() => void sendCode()}>코드 다시 받기</button>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" disabled={busy} onClick={onClose}>취소</button>
            <button type="submit" className={`button ${styles.danger}`} disabled={busy || code.length !== 6}>{busy ? "삭제하는 중…" : "프로필 삭제"}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}
