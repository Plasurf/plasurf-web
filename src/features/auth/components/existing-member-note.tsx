import Link from "next/link";

/**
 * Someone who already has an account (policy: 로그인 수단 연결): sign in the
 * way they used before, then link this sign-in in account settings.
 * With `email`, the verified address turned out to be taken.
 */
export function ExistingMemberNote({ email }: { email?: string }) {
  return (
    <div className="form-note existing-member" role={email ? "alert" : undefined}>
      <p>
        {email ? <><strong>{email}</strong>은 이미 가입된 이메일이에요. </> : "이미 Plasurf 계정이 있나요? "}
        원래 쓰던 방법으로 로그인한 뒤 <strong>계정 설정 › 로그인 수단</strong>에서 이 소셜 계정을 연결할 수 있어요.
      </p>
      <Link href="/login" className="text-link">원래 방법으로 로그인하기</Link>
    </div>
  );
}
