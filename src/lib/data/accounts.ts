import { api, ok } from "../api/client";
import { clearAccess, refreshAccess, setAccess } from "../api/session";
import { DataError } from "./errors";
import { dataClient } from "./run";
import type { AccountInfo, ConsentKey, NewAccount, OAuthProvider, Session, SignupCode, SignupContext } from "./types";

/** Codes are 6 digits, valid 10 minutes, 10 tries each (policy: 이메일 본인 확인). */
export const SIGNUP_CODE_MINUTES = 10;
export const SIGNUP_CODE_ATTEMPTS = 10;
/** Sign-up mails per address in the last 10 minutes, the first included. */
export const SIGNUP_SENDS_PER_10_MINUTES = 5;
/** A scheduled withdrawal can be taken back for this many days (policy: 계정 탈퇴와 복구). */
export const RECOVERY_DAYS = 30;
/** A password link works this long after it was sent (policy: 비밀번호 재설정). */
export const RESET_LINK_MINUTES = 30;
/** Password links per address in the last hour. */
export const RESET_PER_HOUR = 3;
/** Signing in to a pending withdrawal allows taking it back for this long. */
export const RECOVERY_SESSION_MINUTES = 30;

/**
 * Sign-in, sign-up and the session (product policy: 계정 가입과 인증).
 */
export type AccountsClient = {
  session(): Promise<Session>;
  /** Ends this login session. */
  logout(): Promise<void>;
  /**
   * Email and password. A pending withdrawal fails with WITHDRAWAL_PENDING
   * (409) and may then be cancelled (withdrawalRecovery); a wrong pair is
   * INVALID_CREDENTIALS.
   */
  login(email: string, password: string): Promise<Session>;
  /** Social sign-in; continue at the returned address (the result page). */
  startSocialLogin(provider: OAuthProvider): Promise<{ authorizationUrl: string }>;
  /** Starts an email sign-up (the social one starts from a first social sign-in). */
  startEmailSignup(): Promise<void>;
  signupContext(): Promise<SignupContext>;
  /**
   * Sends a new code (the previous one stops working). Emails are compared
   * without regard to case; checking does not hold the address.
   */
  sendSignupCode(email: string): Promise<SignupCode>;
  /** A code works once; after 10 wrong tries a new one is needed. */
  verifySignupCode(email: string, code: string): Promise<{ verifiedEmail: string }>;
  /** Account, first profile and accepted consents, all at once. Email sign-ups send a password. */
  completeSignup(account: NewAccount): Promise<Session>;
  /** Whether a username could be used now (members and sign-ups); it isn't held. */
  checkUsername(username: string): Promise<{ normalizedUsername: string; available: boolean }>;
  /** The signed-in account: registered email (where account mail goes) and sign-in methods. */
  account(): Promise<AccountInfo>;
  /** Links another social sign-in; continue at the returned address. */
  linkProvider(provider: OAuthProvider): Promise<{ authorizationUrl: string }>;
  /** Mails a password link; the answer never says whether the account exists. */
  requestPasswordReset(email: string): Promise<void>;
  /** A password link that can still be used: until when (LINK_INVALID otherwise). */
  validateResetLink(token: string): Promise<{ expiresAt: string }>;
  /** Sets the password from the link and ends every session; sign in again after. */
  resetPassword(token: string, password: string): Promise<void>;
  /** Mails a withdrawal code to the registered email. */
  sendWithdrawalCode(): Promise<SignupCode>;
  /**
   * Schedules the withdrawal with that code: every profile and its content
   * is hidden and this session ends. Recoverable until `recoveryDeadline`.
   */
  scheduleWithdrawal(challengeId: string, code: string): Promise<{ recoveryDeadline: string }>;
  /**
   * After a pending withdrawal signed in again (OAuth result
   * withdrawalPending): until when it can be taken back.
   * WITHDRAWAL_RECOVERY_UNAVAILABLE when that sign-in expired.
   */
  withdrawalRecovery(): Promise<{ recoveryDeadline: string }>;
  /** Takes the withdrawal back and signs in to the default profile at once. */
  cancelWithdrawal(): Promise<Session>;
  /** This tab acts as another of my profiles from now on (other tabs keep theirs). */
  switchProfile(profileId: string): Promise<Session>;
};

/** Titles of the consent documents the API lists by code. */
export const CONSENT_TITLES: Record<ConsentKey, string> = {
  termsOfService: "서비스 이용약관",
  privacy: "개인정보 수집 및 이용",
  locationInformation: "위치정보 이용약관",
};

/**
 * The contract lists Origin as a header of the cookie routes. Browsers set it
 * themselves (scripts can't), so this only satisfies the types and the fake.
 */
const origin = () => ({ Origin: typeof window !== "undefined" ? window.location.origin : "http://localhost" });

/** A signed-in session, from the access token just received. */
async function memberSession(expiresAt: string): Promise<Session> {
  const account = await ok(api.GET("/me/account"));
  return { state: "authenticated", accountId: account.id, profileId: account.profileId, expiresAt };
}

export const accounts = dataClient<AccountsClient>("accounts", {
  async session() {
    // The refresh cookie says whether this browser is signed in.
    const access = await refreshAccess();
    if (access) return memberSession(access.expiresAt);
    // Otherwise a sign-up may be in progress (after a first social sign-in).
    const signup = await api.GET("/signup-sessions/current");
    if (signup.data) return { state: "signupRequired", expiresAt: signup.data.expiresAt };
    if (signup.response.status !== 401) await ok(Promise.resolve(signup));
    return { state: "anonymous" };
  },
  async logout() {
    try {
      await ok(api.DELETE("/auth/session"));
    } finally {
      clearAccess();
    }
  },
  async login(email, password) {
    const access = await ok(api.POST("/auth/session", { params: { header: origin() }, body: { email, password } }));
    setAccess(access);
    return memberSession(access.expiresAt);
  },
  startSocialLogin: (provider) => ok(api.POST("/auth/oauth/{provider}/login", { params: { path: { provider }, header: origin() }, body: {} })),
  async startEmailSignup() {
    await ok(api.POST("/signup-sessions", { params: { header: origin() } }));
  },
  async signupContext() {
    const signup = await ok(api.GET("/signup-sessions/current"));
    return {
      expiresAt: signup.expiresAt,
      requiredConsents: signup.requiredConsents.map(({ code, version, documentUrl }) => ({
        key: code as ConsentKey,
        version,
        title: CONSENT_TITLES[code as ConsentKey] ?? code,
        url: documentUrl,
        required: true as const,
      })),
      verifiedEmail: signup.emailVerified ? signup.email : null,
      method: signup.signupMethod,
    };
  },
  sendSignupCode: (email) => ok(api.POST("/signup-sessions/current/email-challenges", { params: { header: origin() }, body: { email } })),
  async verifySignupCode(_email, code) {
    // The code answers the challenge the sign-up session holds now.
    const signup = await ok(api.GET("/signup-sessions/current"));
    if (!signup.challenge)
      throw new DataError("EMAIL_CHALLENGE_UNAVAILABLE", "인증 코드를 더 쓸 수 없어요. 코드를 다시 받아 주세요.", "conflict");
    const verified = await ok(api.POST("/signup-sessions/current/email-verifications", {
      params: { header: origin() },
      body: { challengeId: signup.challenge.challengeId, code },
    }));
    return { verifiedEmail: verified.email };
  },
  async completeSignup(account) {
    const result = await ok(api.POST("/signup-sessions/current/complete", {
      params: { header: origin() },
      body: {
        username: account.username,
        ...(account.nickname ? { nickname: account.nickname } : {}),
        ...(account.password !== undefined ? { password: account.password } : {}),
        consents: account.acceptedConsents.map(({ key, version }) => ({ code: key, version })),
      },
    }));
    setAccess(result);
    return { state: "authenticated", accountId: result.accountId, profileId: result.profileId, expiresAt: result.expiresAt };
  },
  checkUsername: (username) => ok(api.POST("/profile-username-checks", { body: { username } })),
  async account() {
    const account = await ok(api.GET("/me/account"));
    return { email: account.email, providers: account.linkedProviders, hasPassword: account.hasPassword };
  },
  linkProvider: (provider) => ok(api.POST("/auth/oauth/{provider}/link", { params: { path: { provider }, header: origin() }, body: {} })),
  async requestPasswordReset(email) {
    await ok(api.POST("/auth/password-reset-requests", { body: { email } }));
  },
  validateResetLink: (token) => ok(api.POST("/auth/link-validations", { body: { token } })),
  async resetPassword(token, password) {
    await ok(api.POST("/auth/password-resets", { body: { token, password } }));
    clearAccess();
  },
  sendWithdrawalCode: () => ok(api.POST("/me/account/withdrawal/email-challenges")),
  async scheduleWithdrawal(challengeId, code) {
    const result = await ok(api.POST("/me/account/withdrawal", { body: { challengeId, code } }));
    // Every login of the account ends with it.
    clearAccess();
    return result;
  },
  async switchProfile(profileId) {
    const access = await ok(api.POST("/auth/session/profile", { body: { profileId } }));
    setAccess(access);
    return memberSession(access.expiresAt);
  },
  withdrawalRecovery: () => ok(api.GET("/auth/withdrawal-recovery")),
  async cancelWithdrawal() {
    const access = await ok(api.POST("/auth/withdrawal-recovery", { params: { header: origin() } }));
    setAccess(access);
    return memberSession(access.expiresAt);
  },
});
