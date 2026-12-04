"use client";
import { takeReturnPath } from "@/features/auth/return-path";
import { useRefreshSession } from "@/features/auth/hooks";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loading } from "@/shared/ui/components";
import { routes } from "@/shared/routes";
import { AuthFrame } from "./auth-frame";
import text from "./auth-content.module.css";

export function AuthResultScreen() {
  const refresh = useRefreshSession();
  const router = useRouter();
  const params = useSearchParams();
  const result = params.get("result");
  // A provider result in the address is shown as is; otherwise read the session.
  const resultError = !result || result === "withdrawalPending" ? "" : result === "cancelled"
    ? "로그인이 취소되었어요."
    : result === "accountUnavailable"
      ? "이용할 수 없는 계정이에요. 탈퇴했거나 이용이 제한된 계정일 수 있어요."
      : "인증을 완료하지 못했어요. 다시 시도해 주세요.";
  const [sessionError, setError] = useState("");
  const error = resultError || sessionError;
  useEffect(() => {
    // A pending withdrawal signed in again: offer to take it back.
    if (result === "withdrawalPending") {
      router.replace(routes.accountRecovery());
      return;
    }
    if (result) return;
    let active = true;
    refresh()
      .then((session) => {
        if (active)
          router.replace(
            session.state === "authenticated"
              ? takeReturnPath() ?? "/"
              : session.state === "signupRequired"
                ? "/signup"
                : "/login",
          );
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [refresh, router, result]);
  return (
    <AuthFrame>
      {error ? (
        <>
          <h1 className={text.title}>잠시만요.</h1>
          <p className={text.lead}>{error}</p>
          <div className={text.actions}>
            <Link className="button" href="/login">
              로그인 다시 하기
            </Link>
          </div>
        </>
      ) : (
        <Loading text="당신의 다음 장소를 준비하고 있어요" />
      )}
    </AuthFrame>
  );
}
