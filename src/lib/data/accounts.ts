import { mockClient } from "./mock";
import type { NewAccount, Session, SignupCode, SignupContext } from "./types";

/** Codes are 6 digits, valid 10 minutes, 10 tries each (policy: 이메일 본인 확인). */
export const SIGNUP_CODE_MINUTES = 10;
export const SIGNUP_CODE_ATTEMPTS = 10;
/** Sign-up mails per address in the last 10 minutes, the first included. */
export const SIGNUP_SENDS_PER_10_MINUTES = 5;

/**
 * Sign-in, sign-up and the session (product policy: 계정 가입과 인증).
 */
export type AccountsClient = {
  session(): Promise<Session>;
  /** Ends this login session. */
  logout(): Promise<void>;
  /** Social sign-in; continue at the returned address. */
  startSocialLogin(provider: "kakao"): Promise<{ authorizationUrl: string }>;
  signupContext(): Promise<SignupContext>;
  /**
   * Sends a new code (the previous one stops working). Emails are compared
   * without regard to case; checking does not hold the address.
   */
  sendSignupCode(email: string): Promise<SignupCode>;
  /** A code works once; after 10 wrong tries a new one is needed. */
  verifySignupCode(email: string, code: string): Promise<{ verifiedEmail: string }>;
  /** Account, first profile and accepted consents, all at once. */
  completeSignup(account: NewAccount): Promise<Session>;
};

export const accounts = mockClient<AccountsClient>("accounts", {
  session: (store) => store.session(),
  logout: (store) => store.logout(),
  startSocialLogin: (store) => store.startSocialLogin(),
  signupContext: (store) => store.signupContext(),
  sendSignupCode: (store, email) => store.sendSignupCode(email),
  verifySignupCode: (store, email, code) => store.verifySignupCode(email, code),
  completeSignup: (store, account) => store.completeSignup(account),
});
