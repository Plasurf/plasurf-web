"use client";
import { useUIStore } from "@/shared/ui/provider";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageCircle, Sparkles } from "lucide-react";
import { accounts } from "@/lib/data/accounts";
import { demoControls } from "@/lib/demo";
import { AuthFrame } from "./auth-frame";

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const notify = useUIStore((state) => state.notify);
  const [busy, setBusy] = useState(false);
  async function login(fresh = false) {
    setBusy(true);
    try {
      if (fresh) await demoControls.selectIdentity("new");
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
          {busy
            ? "연결하고 있어요…"
            : params.get("new")
              ? "카카오로 가입 시작하기"
              : "카카오로 계속하기"}
        </button>
        <div className="login-divider">
          <span />
          처음 오셨나요?
          <span />
        </div>
        <button
          className="button secondary full-width"
          disabled={busy}
          onClick={() => login(true)}
        >
          새 계정 가입 체험
        </button>
        <Link className="text-link login-browse" href="/explore">
          로그인 없이 장소 둘러보기
        </Link>
        <p className="login-note">
          이 화면에서는 카카오 외부 연결 없이
          <br />
          로그인과 가입 흐름을 체험할 수 있어요.
        </p>
      </div>
    </AuthFrame>
  );
}
