"use client";

import { MAX_PASSWORD, MIN_PASSWORD, passwordProblem } from "@/lib/data/password";
import type { Signup } from "../use-signup";
import { useUsernameCheck } from "../use-username-check";
import { UsernameStatus } from "./username-status";

/** Step 2: username and nickname (with a preview), and a password for email sign-ups. */
export function SignupProfileStep({ signup }: { signup: Signup }) {
  const { setStep, setError, form, username, nickname, method } = signup;
  const check = useUsernameCheck(username);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        if (!(await form.trigger(["username", "nickname"]))) return;
        if (check.status === "taken") return setError("이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.");
        if (method === "email") {
          const { password, passwordConfirm } = form.getValues();
          const problem = passwordProblem(password);
          if (problem) return setError(problem);
          if (password !== passwordConfirm) return setError("비밀번호가 서로 달라요. 다시 확인해 주세요.");
        }
        setStep(2);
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
        <UsernameStatus status={check.status} />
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
      {method === "email" && (
        <>
          <label className="form-field">
            비밀번호 <span className="required-mark">필수</span>
            <input type="password" required autoComplete="new-password" {...form.register("password")} />
            <small>{MIN_PASSWORD}~{MAX_PASSWORD}자. 문자 조합은 자유예요. 너무 흔한 비밀번호는 쓸 수 없어요.</small>
          </label>
          <label className="form-field">
            비밀번호 확인 <span className="required-mark">필수</span>
            <input type="password" required autoComplete="new-password" {...form.register("passwordConfirm")} />
          </label>
        </>
      )}
      {(form.formState.errors.username ||
        form.formState.errors.nickname || signup.error) && (
          <p className="field-error" role="alert">
            {form.formState.errors.username?.message ||
              form.formState.errors.nickname?.message || signup.error}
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
  );
}
