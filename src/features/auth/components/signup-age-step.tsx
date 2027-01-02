"use client";
import { useState } from "react";

/**
 * Before the email is asked for: the person says they are 14 or older
 * (policy: 가입 연령; web: 가입 전 연령 자기 확인). Starts unticked. The answer
 * lives only in the open sign-up screen: it is not sent, nor kept in the
 * browser, so a reload asks again.
 */
export function SignupAgeStep({ onConfirm }: { onConfirm: () => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (checked) onConfirm();
      }}
    >
      <label className="consent-all">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>만 14세 이상입니다</span>
      </label>
      <button className="button full-width auth-next" type="submit" disabled={!checked}>
        계속하기
      </button>
    </form>
  );
}
