"use client";

import type { Signup } from "../use-signup";

/** Step 2: username and nickname, with a preview. */
export function SignupProfileStep({ signup }: { signup: Signup }) {
  const { setStep, setError, form, username, nickname } = signup;
  return (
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
  );
}
