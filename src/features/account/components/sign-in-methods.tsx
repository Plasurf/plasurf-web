"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, KeyRound, Mail } from "lucide-react";
import { PROVIDER_NAME, PROVIDERS } from "@/features/auth/providers";
import { accounts } from "@/lib/data/accounts";
import { useAccountId } from "@/features/auth/queries";
import { keys } from "@/shared/query/keys";
import type { OAuthProvider } from "@/lib/data/types";
import { useUIStore } from "@/shared/ui/provider";
import styles from "./sign-in-methods.module.css";
import { MailPrivacyNote } from "@/features/privacy/components/privacy-policy-link";

/**
 * The account's sign-in methods (policy: 로그인 수단 연결): the registered
 * email, a password (set or changed through a mailed link) and one linked
 * social account per provider. Unlinking isn't offered yet.
 */
export function SignInMethods({ active }: { active: boolean }) {
  const router = useRouter();
  const notify = useUIStore((state) => state.notify);
  const account = useQuery({ queryKey: keys.myAccount(useAccountId()), queryFn: () => accounts.account(), enabled: active });
  const [busy, setBusy] = useState<OAuthProvider | "password" | null>(null);

  async function sendPasswordLink(email: string) {
    setBusy("password");
    try {
      await accounts.requestPasswordReset(email);
      notify(`${email}로 비밀번호 설정 링크를 보냈어요.`);
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(null);
    }
  }

  async function link(provider: OAuthProvider) {
    setBusy(provider);
    try {
      const { authorizationUrl } = await accounts.linkProvider(provider);
      router.push(authorizationUrl);
    } catch (e) {
      notify((e as Error).message, true);
      setBusy(null);
    }
  }

  if (!account.data)
    return account.error ? <p className="field-error" role="alert">{account.error.message}</p> : null;
  const { email, providers, hasPassword } = account.data;
  return (
    <section className={styles.methods} aria-labelledby="sign-in-methods">
      <h3 id="sign-in-methods">로그인 수단</h3>
      <ul>
        <li>
          <Mail size={17} aria-hidden="true" />
          <span className={styles.name}>등록 이메일<small>{email}</small></span>
        </li>
        <li>
          <KeyRound size={17} aria-hidden="true" />
          <span className={styles.name}>비밀번호<small>{hasPassword ? "설정됨" : "아직 없어요"}</small></span>
          <button type="button" className="text-link" disabled={!!busy} onClick={() => void sendPasswordLink(email)}>
            {busy === "password" ? "보내는 중…" : hasPassword ? "바꾸기" : "설정하기"}
          </button>
        </li>
        {PROVIDERS.map((provider) => (
          <li key={provider}>
            <span className={`${styles.mark} ${styles[provider]}`} aria-hidden="true">{provider === "kakao" ? "K" : provider === "naver" ? "N" : "G"}</span>
            <span className={styles.name}>{PROVIDER_NAME[provider]}</span>
            {providers.includes(provider) ? (
              <span className={styles.linked}><Check size={14} />연결됨</span>
            ) : (
              <button type="button" className="text-link" disabled={!!busy} onClick={() => void link(provider)}>
                {busy === provider ? "연결하는 중…" : "연결하기"}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className={styles.note}>비밀번호는 등록 이메일로 받은 링크에서 정해요. 연결한 소셜 계정은 아직 해제할 수 없어요.</p>
      <MailPrivacyNote />
    </section>
  );
}
