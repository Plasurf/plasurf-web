"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupFormSchema, type SignupFormValues } from "@/features/auth/forms";
import { useAuthState, useRefreshSession } from "@/features/auth/hooks";
import { takeReturnPath } from "@/features/auth/return-path";
import { useSignupContext, useVerifyEmail } from "@/features/auth/queries";
import { useUIStore } from "@/shared/ui/provider";
import { DataError, isDataError } from "@/lib/data/errors";
import type { ConsentItem } from "@/lib/data/types";
import { keys } from "@/shared/query/keys";

/** The three signup steps' shared state: form values, verification, consents. */
export function useSignup() {
  const refresh = useRefreshSession();
  const notify = useUIStore((state) => state.notify);
  const { ready, session } = useAuthState();
  const router = useRouter();
  const contextQuery = useSignupContext(
    ready && session.state === "signupRequired",
  );
  const verifyEmail = useVerifyEmail();
  const context = contextQuery.data;
  // The step lives in the address (/signup, ?step=2, ?step=3) so Back goes to
  // the previous step instead of leaving the sign-up.
  const params = useSearchParams();
  const step = stepOf(params.get("step"));
  // The step this visit started on: history below it is not ours to go back into.
  const entry = useRef(step);
  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: { email: "", code: "", username: "", nickname: "", password: "", passwordConfirm: "" },
  });
  const [email, code, username, nickname, password] = useWatch({
    control: form.control,
    name: ["email", "code", "username", "nickname", "password"],
  });
  // Email sign-ups choose a password; social ones sign in with the provider.
  const method = context?.method ?? "social";
  const [sent, setSent] = useState(false);
  const [verifiedHere, setVerified] = useState(false);
  // Verified in this visit, or earlier in the same signup session.
  const verified = verifiedHere || !!context?.verifiedEmail;
  const { setValue } = form;
  const [accepted, setAccepted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [requestError, setError] = useState("");
  const error = requestError || contextQuery.error?.message || "";
  const [legal, setLegal] = useState<ConsentItem>();
  const client = useQueryClient();
  useEffect(() => {
    if (!ready) return;
    if (session.state !== "signupRequired") {
      // Signed in (the sign-up just finished, or opened when already a member):
      // back where the guest chose to log in, as after a login.
      router.replace(session.state === "authenticated" ? takeReturnPath() ?? "/" : "/login");
      return;
    }
    if (context?.verifiedEmail) setValue("email", context.verifiedEmail);
  }, [ready, session.state, router, context?.verifiedEmail, setValue]);
  /**
   * Moves to a step: forward adds a history entry; back returns through the
   * entries this visit added, so the browser's Back and 이전 agree.
   */
  function setStep(next: number) {
    if (next === step) return;
    if (next > step) router.push(stepPath(next), { scroll: false });
    else if (next >= entry.current) window.history.go(next - step);
    else {
      entry.current = next;
      router.replace(stepPath(next), { scroll: false });
    }
  }
  // A later step needs what the earlier ones gave: a verified email, then a
  // username (kept only in this page; gone after a reload). Otherwise go back.
  const reachable = !contextQuery.isSuccess || contextQuery.isFetching ? step : !verified ? 0 : step === 2 && !username ? 1 : step;
  useEffect(() => {
    if (reachable === step) return;
    entry.current = Math.min(entry.current, reachable);
    router.replace(stepPath(reachable), { scroll: false });
  }, [reachable, step, router]);
  /** The email step again: the code is spent, the address editable (API: 가입 완료 조건). */
  function verifyAgain(message: string) {
    setError(message);
    setStep(0);
    setSent(false);
    setVerified(false);
    setValue("code", "");
    void client.invalidateQueries({ queryKey: keys.signupContexts() });
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      const code = e instanceof DataError ? e.code : "";
      if (code === "SIGNUP_EMAIL_IN_USE")
        // Found once the code matched, or taken by another sign-up before completing.
        verifyAgain("이미 가입된 이메일이에요.");
      else if (code === "SIGNUP_EMAIL_VERIFICATION_REQUIRED")
        // The check is gone (a new code for another address, elsewhere): verify again.
        verifyAgain("이메일 확인이 필요해요. 인증 코드를 다시 받아 주세요.");
      else if (code === "SIGNUP_CONSENTS_CHANGED") {
        // Newer documents: read them and agree again, nothing ticked.
        setAccepted([]);
        setError("필수 동의 항목이 바뀌었어요. 내용을 확인하고 다시 동의해 주세요.");
        void client.invalidateQueries({ queryKey: keys.signupContexts() });
      } else if (code === "SIGNUP_SESSION_UNAVAILABLE" || isDataError(e, "unavailable")) {
        // No answer, or the sign-up is gone: the session says whether it went
        // through (a lost answer, a second click) or ran out (30 minutes).
        const now = await refresh().catch(() => null);
        if (now?.state === "authenticated") notify("반가워요! 첫 번째 장소를 발견해 보세요.");
        else if (now?.state === "anonymous") notify("가입 시간이 지났어요. 처음부터 다시 시작해 주세요.", true);
        else setError((e as Error).message);
        // Signed in or out, the effect above moves on (home, or the login screen).
      } else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { setError, refresh, notify, router, context, method, verifyEmail, step, setStep, form, email, code, username, nickname, password, sent, setSent, verified, setVerified, accepted, setAccepted, busy, error, setLegal, run, legal };
}

export type Signup = ReturnType<typeof useSignup>;

/** ?step=2 and ?step=3 are the 2nd and 3rd steps; anything else the first. */
function stepOf(value: string | null) {
  return value === "2" ? 1 : value === "3" ? 2 : 0;
}

function stepPath(step: number) {
  return step === 0 ? "/signup" : `/signup?step=${step + 1}`;
}
