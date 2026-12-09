"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupFormSchema, type SignupFormValues } from "@/features/auth/forms";
import { useAuthState, useRefreshSession } from "@/features/auth/hooks";
import { useSignupContext, useVerifyEmail } from "@/features/auth/queries";
import { useUIStore } from "@/shared/ui/provider";
import { DataError } from "@/lib/data/errors";
import type { ConsentItem } from "@/lib/data/types";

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
  const [step, setStep] = useState(0);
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
  // The verified address already has an account: sign in with it and link instead.
  const [emailInUse, setEmailInUse] = useState(false);
  useEffect(() => {
    if (!ready) return;
    if (session.state !== "signupRequired") {
      router.replace(session.state === "authenticated" ? "/" : "/login");
      return;
    }
    if (context?.verifiedEmail) setValue("email", context.verifiedEmail);
  }, [ready, session.state, router, context?.verifiedEmail, setValue]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (e instanceof DataError && e.code === "SIGNUP_EMAIL_IN_USE") setEmailInUse(true);
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return { setError, refresh, notify, router, context, method, verifyEmail, step, setStep, form, email, code, username, nickname, password, sent, setSent, verified, setVerified, accepted, setAccepted, busy, error, setLegal, run, legal, emailInUse };
}

export type Signup = ReturnType<typeof useSignup>;
