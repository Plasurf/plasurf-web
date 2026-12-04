"use client";
import { takeReturnPath } from "@/features/auth/return-path";
import layoutStyles from "./auth-layout.module.css";
import { useAuthState } from "@/features/auth/hooks";
import { useRefreshSession } from "@/features/auth/hooks";
import { useUIStore } from "@/shared/ui/provider";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Mail, MessageCircle, Sparkles } from "lucide-react";
import { accounts } from "@/lib/data/accounts";
import { demoControls } from "@/lib/demo";
import { DEMO_CODE } from "@/lib/demo";
import { normalizeUsername } from "@/lib/data/username";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupFormSchema, type SignupFormValues } from "@/features/auth/forms";
import { useSignupContext, useVerifyEmail } from "@/features/auth/queries";
import { Loading, Modal } from "@/shared/ui/components";

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className={`auth-layout ${layoutStyles.root}`}>
      <aside className="auth-visual">
        <Link href="/" className="auth-plasurf-brand">
          <img src="/brand/logo.svg" alt="Plasurf" />
        </Link>
        <div className="auth-place-photo">
          <img src="/images/cafe-1.jpg" alt="좋아하는 장소에서 보내는 오후" />
          <span>
            장소를 모으다.
            <br />
            취향을 찾다.
          </span>
        </div>
        <p>좋아하는 곳들이 모여, 나만의 지도가 되니까.</p>
      </aside>
      <main className="auth-form-side">
        <Link href="/" className="auth-mobile-brand">
          <img src="/brand/logo.svg" alt="Plasurf" />
        </Link>
        {children}
        <p className="auth-preview-label">
          Plasurf 화면 체험 · 이 브라우저에만 저장되는 데모
        </p>
      </main>
    </div>
  );
}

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

export function AuthResultScreen() {
  const refresh = useRefreshSession();
  const router = useRouter();
  const params = useSearchParams();
  const result = params.get("result");
  // A provider result in the address is shown as is; otherwise read the session.
  const resultError = !result ? "" : result === "cancelled"
    ? "로그인이 취소되었어요."
    : "인증을 완료하지 못했어요. 다시 시도해 주세요.";
  const [sessionError, setError] = useState("");
  const error = resultError || sessionError;
  useEffect(() => {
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
      <div className="login-form">
        {error ? (
          <>
            <h2>잠시만요.</h2>
            <p>{error}</p>
            <Link className="button" href="/login">
              로그인 다시 하기
            </Link>
          </>
        ) : (
          <Loading text="당신의 다음 장소를 준비하고 있어요" />
        )}
      </div>
    </AuthFrame>
  );
}

export function SignupScreen() {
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
    defaultValues: { email: "", code: "", username: "", nickname: "" },
  });
  const [email, code, username, nickname] = useWatch({
    control: form.control,
    name: ["email", "code", "username", "nickname"],
  });
  const [sent, setSent] = useState(false);
  const [verifiedHere, setVerified] = useState(false);
  // Verified in this visit, or earlier in the same signup session.
  const verified = verifiedHere || !!context?.verifiedEmail;
  const { setValue } = form;
  const [accepted, setAccepted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [requestError, setError] = useState("");
  const error = requestError || contextQuery.error?.message || "";
  const [legal, setLegal] = useState<string>();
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
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const titles = [
    "이메일을 알려 주세요.",
    "어떤 이름으로 만날까요?",
    "마지막으로 확인해 주세요.",
  ];
  return (
    <AuthFrame>
      <div className="signup-form">
        <Link href="/login" className="back-link">
          <ChevronLeft size={16} />
          로그인으로
        </Link>
        <div className="signup-progress" aria-label={`가입 ${step + 1}/3단계`}>
          {["이메일 확인", "프로필 입력", "필수 동의"].map((s, i) => (
            <span key={s} className={i <= step ? "active" : ""}>
              <b>{i < step ? <Check size={12} /> : i + 1}</b>
              {s}
              {i < 2 && <ChevronRight size={13} />}
            </span>
          ))}
        </div>
        <span className="eyebrow">NICE TO MEET YOU</span>
        <h2>{titles[step]}</h2>
        <p className="muted">
          {
            [
              "안전한 계정 이용을 위해 이메일을 확인해요.",
              "나를 표현하는 작은 이름, 나만의 취향의 시작.",
              "즐거운 장소 탐색을 위한 약속이에요.",
            ][step]
          }
        </p>
        {step === 0 && (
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
                <div className="prototype-code-note">
                  화면 체험용 인증 코드 <strong>{DEMO_CODE}</strong>
                  <span>실제 메일은 발송되지 않아요. 코드는 10분 동안, 10번까지 입력할 수 있어요.</span>
                </div>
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
                        const { remainingSends } = await accounts.sendSignupCode(email.trim());
                        form.setValue("code", "");
                        notify(`새 인증 코드를 보냈어요. 이전 코드는 쓸 수 없어요. (10분 안에 ${remainingSends}번 더 받을 수 있어요)`);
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
        )}
        {step === 1 && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              if (await form.trigger(["username", "nickname"])) setStep(2);
            }}
          >
            <label className="form-field">
              사용자명 <span className="required-mark">필수</span>
              <input
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                {...form.register("username", {
                  onChange: (e) =>
                    form.setValue("username", e.target.value.toLowerCase()),
                })}
                placeholder="my.surf"
              />
              <small>영문 소문자, 숫자, 밑줄(_), 마침표(.) · 1~30자. 마침표는 처음·끝에 쓰거나 연달아 쓸 수 없어요.</small>
            </label>
            <label className="form-field">
              닉네임 <span className="optional-mark">선택</span>
              <input
                autoComplete="nickname"
                {...form.register("nickname")}
                placeholder="어떻게 불러 드릴까요?"
              />
              <small>입력하지 않으면 사용자명이 표시돼요.</small>
            </label>
            {(form.formState.errors.username ||
              form.formState.errors.nickname) && (
                <p className="field-error" role="alert">
                  {form.formState.errors.username?.message ||
                    form.formState.errors.nickname?.message}
                </p>
              )}
            <div className="profile-preview-line">
              <span>{(nickname || username || "나").slice(0, 1)}</span>
              <div>
                <strong>{nickname || username || "나의 이름"}</strong>
                <small>@{username || "my.surf"}</small>
              </div>
              <span className="preview-badge">이렇게 보여요</span>
            </div>
            <div className="auth-step-buttons">
              <button
                className="button secondary"
                type="button"
                onClick={() => setStep(0)}
              >
                이전
              </button>
              <button className="button" type="submit">
                다음
              </button>
            </div>
          </form>
        )}
        {step === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                if (!context) return;
                await accounts.completeSignup({
                  email: email.trim(),
                  username: normalizeUsername(username),
                  nickname: nickname.trim() || null,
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
                    onClick={() => setLegal(c.title)}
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
        )}
      </div>
      {legal && (
        <Modal title={legal} onClose={() => setLegal(undefined)}>
          <p className="muted">
            이 문서는 화면 흐름을 확인하기 위한 예시입니다. 실제 약관 본문은
            정식 서비스 연결 시 제공됩니다.
          </p>
          <p>
            데모에서 입력한 이메일과 프로필, 장소 기록은 이 브라우저의 저장
            공간에만 보관됩니다. 외부 카카오 인증이나 메일 발송은 수행하지
            않습니다.
          </p>
          <div className="modal-actions">
            <button className="button" onClick={() => setLegal(undefined)}>
              확인
            </button>
          </div>
        </Modal>
      )}
    </AuthFrame>
  );
}
