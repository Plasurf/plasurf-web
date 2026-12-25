"use client";
import { useUIStore } from "@/shared/ui/provider";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { accounts } from "@/lib/data/accounts";
import { DataError, isDataError } from "@/lib/data/errors";
import { useCountdown } from "@/shared/ui/use-countdown";
import type { OAuthProvider } from "@/lib/data/types";
import { routes } from "@/shared/routes";
import { useAuthState, useRefreshSession } from "../hooks";
import { PROVIDERS } from "../providers";
import { takeReturnPath } from "../return-path";
import { AuthFrame } from "./auth-frame";
import { ProviderButton } from "./provider-button";
import text from "./auth-content.module.css";
import styles from "./login-screen.module.css";

/** Email and password first, then social sign-in (policy: 로그인 수단 연결). */
export function LoginScreen() {
  const router = useRouter();
  const refresh = useRefreshSession();
  const notify = useUIStore((state) => state.notify);
  const [busy, setBusy] = useState<OAuthProvider | "email" | "signup" | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  // The API's attempt limit: wait the seconds its Retry-After says.
  const waiting = useCountdown();
  // Already signed in (Back after a login, a bookmark): go on instead of a second login.
  const { ready, session } = useAuthState();
  useEffect(() => {
    if (ready && session.state === "authenticated" && busy === null) router.replace(takeReturnPath() ?? "/");
  }, [ready, session.state, busy, router]);

  async function social(provider: OAuthProvider) {
    setBusy(provider);
    try {
      const { authorizationUrl } = await accounts.startSocialLogin(provider);
      router.push(authorizationUrl);
    } catch (e) {
      notify((e as Error).message, true);
      setBusy(null);
    }
  }

  async function login() {
    setBusy("email");
    setError("");
    try {
      await accounts.login(email.trim(), password);
      await refresh();
      router.replace(takeReturnPath() ?? "/");
    } catch (e) {
      // A pending withdrawal: the right password opens the cancel screen.
      if (isDataError(e, "conflict") && (e as { code: string }).code === "WITHDRAWAL_PENDING") {
        router.push(routes.accountRecovery());
        return;
      }
      if (e instanceof DataError && e.retryAfterSeconds !== undefined) waiting.start(e.retryAfterSeconds);
      else setError((e as Error).message);
      setBusy(null);
    }
  }

  async function emailSignup() {
    setBusy("signup");
    try {
      await accounts.startEmailSignup();
      await refresh();
      router.push("/signup");
    } catch (e) {
      notify((e as Error).message, true);
      setBusy(null);
    }
  }

  return (
    <AuthFrame>
      <h1 className={text.title}>
        나의 다음 장소를
        <br />
        만날 시간.
      </h1>
      <p className={text.lead}>
        좋아하는 곳을 모으고,
        <br />
        좋아하는 사람의 취향을 따라가 보세요.
      </p>
      <form
        className={text.form}
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <label className="form-field">
          이메일
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!!busy} placeholder="surfer@example.com" />
        </label>
        <label className="form-field">
          비밀번호
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!!busy} />
        </label>
        {waiting.seconds > 0 ? (
          <p className="field-error" role="alert">로그인 시도가 많아 잠시 쉬어 가요. {waiting.seconds}초 뒤에 다시 시도해 주세요.</p>
        ) : error && <p className="field-error" role="alert">{error}</p>}
        <button type="submit" className="button" disabled={!!busy || waiting.seconds > 0}>
          {busy === "email" ? "로그인하는 중…" : waiting.seconds > 0 ? `${waiting.seconds}초 뒤 다시 시도` : "로그인"}
        </button>
      </form>
      <p className={styles.links}>
        <Link href="/password/forgot">비밀번호를 잊으셨나요?</Link>
        <span aria-hidden="true">·</span>
        <button type="button" disabled={!!busy} onClick={() => void emailSignup()}>이메일로 가입하기</button>
      </p>
      <p className={styles.divider}><span>또는 소셜 계정으로</span></p>
      <div className={text.actions}>
        {PROVIDERS.map((provider) => (
          <ProviderButton key={provider} provider={provider} busy={!!busy} onClick={() => void social(provider)} />
        ))}
      </div>
      <p className={text.foot}>
        <Link href="/explore">로그인 없이 둘러보기</Link>
      </p>
    </AuthFrame>
  );
}
