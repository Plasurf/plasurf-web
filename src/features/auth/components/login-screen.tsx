"use client";
import { useUIStore } from "@/shared/ui/provider";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, Sparkles } from "lucide-react";
import { accounts } from "@/lib/data/accounts";
import { AuthFrame } from "./auth-frame";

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
      <div className="login-form">
        <span className="auth-welcome-icon">
          <Sparkles size={28} />
        </span>
        <span className="eyebrow">WELCOME TO PLASURF</span>
        <h2>
          나의 다음 장소를
          <br />
          만날 시간.
        </h2>
        <p>
          좋아하는 곳을 모으고,
          <br />
          좋아하는 사람의 취향을 따라가 보세요.
        </p>
        <button
          className="kakao-button"
          disabled={busy}
          onClick={() => login()}
        >
          <MessageCircle size={21} fill="currentColor" />
          {busy ? "연결하고 있어요…" : "카카오로 계속하기"}
        </button>
        <Link className="text-link login-browse" href="/explore">
          로그인 없이 장소 둘러보기
        </Link>
      </div>
    </AuthFrame>
  );
}
