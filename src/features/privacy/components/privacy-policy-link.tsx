import { routes } from "@/shared/routes";

/**
 * 개인정보 처리방침, opened in a new tab so a sign-up or a code request in
 * progress stays as it is (plasurf-docs: 회원 웹의 개인정보 처리방침).
 */
export function PrivacyPolicyLink({ className }: { className?: string }) {
  return (
    <a href={routes.privacy()} target="_blank" rel="noopener" className={className ?? "privacy-link"}>
      개인정보 처리방침
    </a>
  );
}

/** The line before a code or link is mailed: the policy can be read first. */
export function MailPrivacyNote() {
  return (
    <p className="privacy-note">
      메일을 받기 전에 <PrivacyPolicyLink />에서 이메일 처리와 발송 위탁 내용을 확인할 수 있어요.
    </p>
  );
}
