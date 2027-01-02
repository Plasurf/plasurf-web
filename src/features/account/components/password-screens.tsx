"use client";
import { usesFakeServer } from "@/lib/data/mode";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AuthFrame } from "@/features/auth/components/auth-frame";
import text from "@/features/auth/components/auth-content.module.css";
import { useRefreshSession } from "@/features/auth/hooks";
import { RESET_LINK_MINUTES } from "@/lib/data/accounts";
import { accounts } from "@/lib/data/accounts";
import { MAX_PASSWORD, MIN_PASSWORD, passwordProblem } from "@/lib/data/password";
import { Loading } from "@/shared/ui/components";
import { MailPrivacyNote } from "@/features/privacy/components/privacy-policy-link";

/**
 * Asks for a password link (policy: 비밀번호 재설정). The answer is the same
 * whether or not the address has an account.
 */
export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    setBusy(true);
    setError("");
    try {
      await accounts.requestPasswordReset(email.trim());
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      <h1 className={text.title}>비밀번호를 다시 정해요.</h1>
      {sent ? (
        <>
          <p className={text.lead}>
            가입된 이메일이라면 <strong>{email.trim()}</strong>로 비밀번호 설정 링크를 보냈어요.
            링크는 {RESET_LINK_MINUTES}분 동안 쓸 수 있어요.
            {/* No mail leaves the fake server: the link waits in the Mock panel's mailbox. */}
            {usesFakeServer && " (체험 중에는 Mock 패널 메일함에서 열 수 있어요.)"}
          </p>
          <div className={text.actions}>
            <button type="button" className="button secondary" disabled={busy} onClick={() => void send()}>링크 다시 보내기</button>
          </div>
        </>
      ) : (
        <>
          <p className={text.lead}>가입한 이메일을 알려 주시면 새 비밀번호를 정할 수 있는 링크를 보내드려요.</p>
          <form className={text.form} onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <label className="form-field">
              이메일
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} placeholder="surfer@example.com" />
            </label>
            {error && <p className="field-error" role="alert">{error}</p>}
            <MailPrivacyNote />
            <button type="submit" className="button" disabled={busy}>{busy ? "보내는 중…" : "링크 받기"}</button>
          </form>
        </>
      )}
      <p className={text.foot}><Link href="/login">로그인으로 돌아가기</Link></p>
    </AuthFrame>
  );
}

/**
 * Sets a new password from a mailed link. Every session of the account ends,
 * so the member signs in again with it.
 */
export function ResetPasswordScreen() {
  const token = useLinkToken();
  const refresh = useRefreshSession();
  const link = useQuery({ queryKey: ["reset-link", token], queryFn: () => accounts.validateResetLink(token!), enabled: !!token, retry: false });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("비밀번호가 서로 달라요. 다시 확인해 주세요.");
    setBusy(true);
    setError("");
    try {
      await accounts.resetPassword(token!, password);
      await refresh().catch(() => undefined);
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <AuthFrame>
        <h1 className={text.title}>비밀번호를 바꿨어요.</h1>
        <p className={text.lead}>모든 기기에서 로그아웃됐어요. 새 비밀번호로 다시 로그인해 주세요.</p>
        <div className={text.actions}><Link className="button" href="/login">로그인하기</Link></div>
      </AuthFrame>
    );
  return (
    <AuthFrame>
      {token === null ? (
        <Loading />
      ) : !token || link.error ? (
        <>
          <h1 className={text.title}>링크를 쓸 수 없어요.</h1>
          <p className={text.lead}>{link.error?.message ?? "링크 주소를 확인해 주세요."} 새 링크를 받아 다시 시도해 주세요.</p>
          <div className={text.actions}><Link className="button" href="/password/forgot">새 링크 받기</Link></div>
        </>
      ) : link.isPending ? (
        <Loading />
      ) : (
        <>
          <h1 className={text.title}>새 비밀번호를 정해 주세요.</h1>
          <p className={text.lead}>{MIN_PASSWORD}~{MAX_PASSWORD}자로 정해 주세요. 문자 조합은 자유지만 너무 흔한 비밀번호는 쓸 수 없어요.</p>
          <form className={text.form} onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <label className="form-field">
              새 비밀번호
              <input type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} autoFocus />
            </label>
            <label className="form-field">
              새 비밀번호 확인
              <input type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={busy} />
            </label>
            {error && <p className="field-error" role="alert">{error}</p>}
            <button type="submit" className="button" disabled={busy}>{busy ? "바꾸는 중…" : "비밀번호 바꾸기"}</button>
          </form>
        </>
      )}
    </AuthFrame>
  );
}

/**
 * The token of a mailed link (API: 비밀번호 설정 링크): `#token=` in the
 * address, read once, kept in memory and taken out of the address so it is
 * not left in history or shared.
 * null until read (the first render has no address on the server).
 */
function useLinkToken() {
  const [token, setToken] = useState<string | null>(null);
  // Kept across a re-run of the effect (development runs it twice): the
  // address no longer has the token after the first read.
  const taken = useRef<string | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    const value = taken.current ?? new URLSearchParams(url.hash.slice(1)).get("token") ?? "";
    taken.current = value;
    url.hash = "";
    window.history.replaceState(window.history.state, "", url);
    // Read from the address once, after the first render (none on the server).
    setToken(value);
  }, []);
  return token;
}
