"use client";
import { accounts } from "@/lib/data/accounts";
import { normalizeUsername } from "@/lib/data/username";
import type { Signup } from "../use-signup";
import { ExistingMemberNote } from "./existing-member-note";

/** Step 3: required consents, then create the account. */
export function SignupConsentStep({ signup }: { signup: Signup }) {
  const { refresh, notify, router, context, setStep, email, username, nickname, accepted, setAccepted, busy, error, setLegal, run, emailInUse } = signup;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (!context) return;
          await accounts.completeSignup({
            email: email.trim(),
            username: normalizeUsername(username),
            nickname: nickname.trim() || null,
            ...(signup.method === "email" ? { password: signup.password } : {}),
            acceptedConsents: context.requiredConsents.map((c) => ({
              key: c.key,
              version: c.version,
            })),
          });
          await refresh();
          notify("반가워요! 첫 번째 장소를 발견해 보세요.");
          router.replace("/");
        });
      }}
    >
      <label className="consent-all">
        <input
          type="checkbox"
          checked={
            !!context &&
            accepted.length === context.requiredConsents.length
          }
          onChange={(e) =>
            setAccepted(
              e.target.checked
                ? (context?.requiredConsents.map((c) => c.key) ?? [])
                : [],
            )
          }
        />
        <span>필수 항목에 모두 동의해요</span>
      </label>
      <div className="consent-list">
        {context?.requiredConsents.map((c) => (
          <div key={c.key}>
            <label>
              <input
                type="checkbox"
                required
                checked={accepted.includes(c.key)}
                onChange={(e) =>
                  setAccepted((prev) =>
                    e.target.checked
                      ? [...prev, c.key]
                      : prev.filter((k) => k !== c.key),
                  )
                }
              />
              <span>
                <em>[필수]</em> {c.title}
              </span>
            </label>
            <button
              type="button"
              className="text-link"
              onClick={() => setLegal(c)}
            >
              보기
            </button>
          </div>
        ))}
      </div>
      <p className="form-note">
        프로토타입의 동의 항목이에요. 실제 서비스 가입이나 법적 동의는
        처리되지 않아요.
      </p>
      {emailInUse && <ExistingMemberNote email={email.trim()} />}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="auth-step-buttons">
        <button
          className="button secondary"
          type="button"
          onClick={() => setStep(1)}
        >
          이전
        </button>
        <button
          className="button"
          type="submit"
          disabled={
            busy ||
            !context ||
            accepted.length !== context.requiredConsents.length
          }
        >
          {busy ? "가입 중…" : "Plasurf 시작하기"}
        </button>
      </div>
    </form>
  );
}
