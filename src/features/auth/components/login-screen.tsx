"use client";
import { useUIStore } from "@/shared/ui/provider";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { accounts } from "@/lib/data/accounts";
import { AuthFrame } from "./auth-frame";
import styles from "./auth-content.module.css";

export function LoginScreen() {
  const router = useRouter();
  const notify = useUIStore((state) => state.notify);
  const [busy, setBusy] = useState(false);
  async function login() {
    setBusy(true);
    try {
      const { authorizationUrl } = await accounts.startSocialLogin("kakao");
      router.push(authorizationUrl);
    } catch (e) {
      notify((e as Error).message, true);
      setBusy(false);
    }
  }
  return (
    <AuthFrame>
      <h1 className={styles.title}>
        나의 다음 장소를
        <br />
        만날 시간.
      </h1>
      <p className={styles.lead}>
        좋아하는 곳을 모으고,
        <br />
        좋아하는 사람의 취향을 따라가 보세요.
      </p>
      <div className={styles.actions}>
        <button className="kakao-button" disabled={busy} onClick={() => login()}>
          <MessageCircle size={21} fill="currentColor" />
          {busy ? "연결하고 있어요…" : "카카오로 계속하기"}
        </button>
        <Link className="button secondary" href="/explore">
          로그인 없이 둘러보기
        </Link>
      </div>
    </AuthFrame>
  );
}
