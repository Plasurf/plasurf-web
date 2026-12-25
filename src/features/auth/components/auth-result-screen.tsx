"use client";
import { takeReturnPath } from "@/features/auth/return-path";
import { useRefreshSession } from "@/features/auth/hooks";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useUIStore } from "@/shared/ui/provider";
import { routes } from "@/shared/routes";
import { Loading } from "@/shared/ui/components";
import { isProvider, PROVIDER_NAME } from "../providers";
import { AuthFrame } from "./auth-frame";
import text from "./auth-content.module.css";

/** Where the app goes on its own after these results. */
const PASS_THROUGH = new Set(["signedIn", "signupRequired", "withdrawalPending", "linked"]);
/**
 * A spent or expired attempt (Back to the provider and on again, another tab):
 * the result alone can't tell, so the session decides (API: 소셜 인증 결과 처리).
 */
const CHECK_SESSION = "restartRequired";

/**
 * The social sign-in result (GET /auth/oauth/{provider}/callback → 303 here):
 * the result says what happened; the session itself is read from the API.
 */
export function AuthResultScreen() {
  const refresh = useRefreshSession();
  const router = useRouter();
  const notify = useUIStore((state) => state.notify);
  const params = useSearchParams();
  const result = params.get("result");
  const provider = params.get("provider");
  const name = isProvider(provider) ? PROVIDER_NAME[provider] : "소셜";
  const [sessionError, setError] = useState("");
  // restartRequired: unknown until the session is read; then still signed in or not.
  const [restart, setRestart] = useState<"checking" | "signedIn" | "none">("checking");

  useEffect(() => {
    if (result === CHECK_SESSION) {
      let active = true;
      refresh()
        .then((session) => {
          if (!active) return;
          // A sign-up still open goes on where it was.
          if (session.state === "signupRequired") router.replace("/signup");
          // Signed in: this attempt (a login or a link) did nothing, so say so, with a way on.
          else setRestart(session.state === "authenticated" ? "signedIn" : "none");
        })
        .catch(() => {
          if (active) setRestart("none");
        });
      return () => {
        active = false;
      };
    }
    if (result && !PASS_THROUGH.has(result)) return;
    // A pending withdrawal signed in again: offer to take it back.
    if (result === "withdrawalPending") {
      router.replace(routes.accountRecovery());
      return;
    }
    let active = true;
    refresh()
      .then((session) => {
        if (!active) return;
        if (result === "linked") {
          notify(`${name} 계정을 연결했어요.`);
          router.replace(routes.accountSettings());
        } else
          router.replace(
            session.state === "authenticated" ? takeReturnPath() ?? "/"
              : session.state === "signupRequired" ? "/signup" : "/login",
          );
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [refresh, router, result, name, notify]);

  const failure = sessionError ? { title: "잠시만요.", body: sessionError, action: "login" as const }
    : result === CHECK_SESSION
      ? restart === "checking" ? null
        : { ...failureOf(result, name), ...(restart === "signedIn" ? { action: "continue" as const } : {}) }
      : result && !PASS_THROUGH.has(result) ? failureOf(result, name) : null;
  return (
    <AuthFrame>
      {failure ? (
        <>
          <h1 className={text.title}>{failure.title}</h1>
          <p className={text.lead}>{failure.body}</p>
          <div className={text.actions}>
            {failure.action === "settings" ? (
              <Link className="button" href={routes.accountSettings()}>계정 설정으로</Link>
            ) : failure.action === "continue" ? (
              <button className="button" type="button" onClick={() => router.replace(takeReturnPath() ?? "/")}>계속하기</button>
            ) : (
              <Link className="button" href="/login">로그인으로</Link>
            )}
          </div>
        </>
      ) : (
        <Loading text="당신의 다음 장소를 준비하고 있어요" />
      )}
    </AuthFrame>
  );
}

function failureOf(result: string, name: string): { title: string; body: string; action: "login" | "settings" } {
  switch (result) {
    case "linkConflict":
      return {
        title: "연결할 수 없어요.",
        body: `이 ${name} 계정은 다른 Plasurf 계정에 연결되어 있거나, 이 계정에 이미 다른 ${name} 계정이 연결되어 있어요.`,
        action: "settings",
      };
    case "accountUnavailable":
      return { title: "로그인할 수 없어요.", body: "이용할 수 없는 계정이에요. 탈퇴했거나 이용이 제한된 계정일 수 있어요.", action: "login" };
    case "cancelled":
      return { title: "로그인이 취소됐어요.", body: "다시 시작하려면 로그인 화면에서 방법을 골라 주세요.", action: "login" };
    case "restartRequired":
      return { title: "다시 시작해 주세요.", body: "인증 시간이 지났거나 다른 창에서 진행됐어요. 처음부터 다시 시도해 주세요.", action: "login" };
    case "providerUnavailable":
      return { title: `${name}에 연결할 수 없어요.`, body: "잠시 뒤 다시 시도하거나 다른 로그인 방법을 이용해 주세요.", action: "login" };
    default:
      return { title: "잠시만요.", body: "인증을 완료하지 못했어요. 다시 시도해 주세요.", action: "login" };
  }
}
