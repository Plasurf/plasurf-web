"use client";
import { Check, Mail } from "lucide-react";
import { accounts, SIGNUP_CODE_ATTEMPTS, SIGNUP_CODE_MINUTES } from "@/lib/data/accounts";
import { DemoCodeNote } from "./demo-code-note";
import type { Signup } from "../use-signup";
import { MailPrivacyNote } from "@/features/privacy/components/privacy-policy-link";

/** Step 1: send and verify the email code. */
export function SignupEmailStep({ signup }: { signup: Signup }) {
  const { notify, verifyEmail, setStep, form, email, code, sent, setSent, verified, setVerified, busy, error, run } = signup;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (verified) {
          setStep(1);
          return;
        }
        run(async () => {
          if (!(await form.trigger(sent ? ["email", "code"] : ["email"])))
            return;
          if (!sent) {
            await accounts.sendSignupCode(email.trim());
            setSent(true);
            notify("인증 코드를 보냈어요.");
          } else {
            await verifyEmail.mutateAsync({ email: email.trim(), code });
            setVerified(true);
            notify("이메일 확인을 마쳤어요.");
          }
        });
      }}
    >
      <label className="form-field">
        이메일 주소
        <div className="email-input">
          <Mail size={18} />
          <input
            type="email"
            required
            autoComplete="email"
            {...form.register("email")}
            disabled={sent || verified}
            placeholder="surfer@example.com"
          />
        </div>
      </label>
      {sent && (
        <>
          <DemoCodeNote />
          {/* True with the member API too. */}
          <p className="form-note">코드는 {SIGNUP_CODE_MINUTES}분 동안, {SIGNUP_CODE_ATTEMPTS}번까지 입력할 수 있어요.</p>
          <label className="form-field">
            인증 코드
            <input
              required
              aria-label="이메일 인증 코드"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              {...form.register("code", {
                onChange: (e) =>
                  form.setValue(
                    "code",
                    e.target.value.replace(/\D/g, ""),
                  ),
              })}
              disabled={verified}
              placeholder="6자리 숫자"
            />
          </label>
          {!verified && (
            <button
              type="button"
              className="text-link"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await accounts.sendSignupCode(email.trim());
                  form.setValue("code", "");
                  notify("새 인증 코드를 보냈어요. 이전 코드는 쓸 수 없어요.");
                })
              }
            >
              인증 코드 다시 요청
            </button>
          )}
        </>
      )}
      {verified && (
        <p className="success-message">
          <Check size={17} />
          이메일 인증을 완료했어요.
        </p>
      )}
      {(error ||
        form.formState.errors.email ||
        form.formState.errors.code) && (
          <p className="field-error" role="alert">
            {error ||
              form.formState.errors.email?.message ||
              form.formState.errors.code?.message}
          </p>
        )}
      {!verified && <MailPrivacyNote />}
      <button
        className="button full-width auth-next"
        disabled={busy}
        type="submit"
      >
        {busy
          ? "확인 중…"
          : verified
            ? "다음"
            : sent
              ? "인증 코드 확인"
              : "인증 코드 받기"}
      </button>
    </form>
  );
}
