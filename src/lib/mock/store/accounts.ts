import type * as Api from "../../api/contract";
import { demoProfile } from "../data";
import { DataError } from "../../data/errors";
import type { StoredProfile, StoredSession } from "./model";
import { normalizeText, textLength } from "../../data/text";
import { normalizeUsername, usernameProblem } from "../../data/username";
import { RECOVERY_DAYS, RESET_LINK_MINUTES, RESET_PER_HOUR, SIGNUP_CODE_ATTEMPTS, SIGNUP_CODE_MINUTES, SIGNUP_SENDS_PER_10_MINUTES } from "../../data/accounts";
import { DEMO_CODE } from "../demo-code";
import { consentContents, consents, expires, LOCATION_TERMS_VERSION, locationTerms, type StoredLocationConsent, memberSession, otherProfiles, type MailPurpose, type OAuthProvider, type StoredChallenge } from "./database";
import { providersOf, StoreCore, tooLong } from "./core";
import { MAX_NICKNAME } from "../../data/profiles";
import { passwordProblem } from "../../data/password";

/** Accounts (API: member/authentication.yaml, signup.yaml, account-recovery.yaml): session, sign-in and sign-up. */
export abstract class AccountsStore extends StoreCore {
  /** The session cookie, ended once it expires. */
  session(): StoredSession {
    this.expireSession();
    return this.db.session;
  }

  /** The signed-in account behind the session cookie, or null (API: GET /me/account). */
  accountInfo() {
    const session = this.session();
    if (session.state !== "authenticated") return null;
    const account = this.db.accounts[session.accountId];
    return account && this.actingKey() ? { accountId: session.accountId, profileId: session.profileId, email: account.email, expiresAt: session.expiresAt } : null;
  }

  logout() {
    this.db.session = { state: "anonymous" };
    this.db.verifiedEmail = null;
    this.db.challenge = null;
    this.persist();
  }

  /** The provider round trip is simulated: the result page gets the answer at once. */
  startSocialLogin(provider: OAuthProvider = "kakao"): Api.OAuthStartResult {
    const result = this.simulateOAuthRedirect(provider);
    return { authorizationUrl: oauthResultPath(provider, result) };
  }

  /**
   * Links another social sign-in to my account (policy: 로그인 수단 연결):
   * one per provider; unlinking is not offered yet. The Mock panel can make
   * the next one conflict (the social account belongs to someone else).
   */
  startOAuthLink(provider: OAuthProvider): Api.OAuthStartResult {
    const account = this.ownerOf(this.account());
    const providers = providersOf(account);
    let result: "linked" | "linkConflict" = "linked";
    if (!providers.includes(provider)) {
      if (this.db.dev?.linkConflict) {
        this.db.dev.linkConflict = false;
        result = "linkConflict";
      } else {
        account.providers = [...providers, provider];
      }
      this.persist();
    }
    return { authorizationUrl: oauthResultPath(provider, result) };
  }

  /**
   * Email and password sign-in; a pending withdrawal gets the recovery cookie
   * instead (409). Repeated failures wait longer each time (429 with
   * Retry-After); a success clears the address's count.
   */
  signInWithPassword(input: string, password: string) {
    const email = input.trim().toLowerCase();
    const entry = Object.entries(this.db.accounts).find(([, item]) => !item.ownerId && item.email.toLowerCase() === email);
    const [key, account] = entry ?? [];
    const wrong = () => new DataError("INVALID_CREDENTIALS", "이메일 또는 비밀번호가 맞지 않아요.", "unauthenticated");
    // The attempt limit comes first, the same for unknown addresses.
    const failures = (this.db.loginFailures ??= {});
    const now = this.now();
    const record = failures[email];
    if (record && record.blockedUntil > now) throw loginLimited(record.blockedUntil - now);
    if (!key || !account?.password || account.password !== password.normalize("NFC")) {
      const count = (record?.count ?? 0) + 1;
      const wait = count >= LOGIN_FREE_FAILURES ? Math.min(LOGIN_FIRST_WAIT_SECONDS * 2 ** (count - LOGIN_FREE_FAILURES), LOGIN_MAX_WAIT_SECONDS) : 0;
      failures[email] = { count, blockedUntil: now + wait * 1000 };
      this.persist();
      if (wait) throw loginLimited(wait * 1000);
      throw wrong();
    }
    delete failures[email];
    this.db.identity = key;
    this.db.withdrawalRecovery = null;
    if (account.withdrawal) {
      if (Date.parse(account.withdrawal.recoveryDeadline) <= this.now()) throw wrong();
      this.db.session = { state: "anonymous" };
      this.db.withdrawalRecovery = this.recoveryCookie(key);
      this.persist();
      throw new DataError("WITHDRAWAL_PENDING", "탈퇴가 예약된 계정이에요.", "conflict");
    }
    this.db.session = memberSession(key, this.defaultProfileId(key), this.now());
    this.persist();
    return this.db.session;
  }

  /** A new person starts signing up with email (POST /signup-sessions). */
  startEmailSignup(): Api.LinkStatus {
    this.db.identity = `surfer-${Date.now()}`;
    this.db.session = { state: "signupRequired", expiresAt: expires(this.now()) };
    this.db.signupMethod = { kind: "email" };
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.persist();
    return { expiresAt: this.db.session.expiresAt };
  }


  /** Whether a username could be used now; checking doesn't hold it (members or sign-up). */
  checkUsername(input: string): { normalizedUsername: string; available: boolean } {
    const session = this.session();
    if (session.state === "anonymous")
      throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
    const normalizedUsername = normalizeUsername(input);
    // A name in use is unavailable, mine included (the editor doesn't check an unchanged name).
    const available = !usernameProblem(normalizedUsername) && !this.usernameTaken(normalizedUsername);
    return { normalizedUsername, available };
  }

  /** Someone has the name, or it was let go less than USERNAME_HOLD_DAYS ago. */
  protected usernameTaken(name: string) {
    const taken = [...otherProfiles, ...Object.values(this.db.accounts).map(({ profile }) => profile)]
      .some((profile) => profile.username === name);
    return taken || (this.db.usernameHolds[name] ?? 0) > this.now();
  }

  // ---- Password links (policy: 비밀번호 재설정) ----

  /**
   * Mails a password link when the address belongs to an active account or a
   * withdrawal before its deadline; at most RESET_PER_HOUR per address. The
   * answer is the same either way.
   */
  requestPasswordReset(input: string) {
    const email = input.trim().toLowerCase();
    const now = this.now();
    const entry = Object.entries(this.db.accounts).find(([, account]) => !account.ownerId && account.email.toLowerCase() === email);
    if (!entry) return;
    const [accountId, account] = entry;
    const deadline = account.withdrawal ? Date.parse(account.withdrawal.recoveryDeadline) : Infinity;
    if (deadline <= now) return;
    this.db.resetLinks ??= {};
    const recent = Object.values(this.db.resetLinks).filter((link) => link.accountId === accountId && now - link.sentAt < 60 * 60_000);
    if (recent.length >= RESET_PER_HOUR) return;
    const token = `reset-${crypto.randomUUID()}`;
    const expiresAt = Math.min(now + RESET_LINK_MINUTES * 60_000, deadline);
    this.db.resetLinks[token] = { accountId, expiresAt, used: false, sentAt: now };
    this.db.dev?.outbox.push({ id: `mail-${crypto.randomUUID()}`, to: account.email, code: "", sentAt: now, expiresAt, purpose: "passwordReset", link: `/password/reset#token=${token}` });
    this.persist();
  }

  /** A password link that can still be used: its expiry (LINK_INVALID otherwise). */
  validateResetLink(token: string): Api.LinkStatus {
    return { expiresAt: new Date(this.usableLink(token).link.expiresAt).toISOString() };
  }

  /**
   * Sets the password from a link and ends every session of the account;
   * the member signs in again with it.
   */
  resetPassword(token: string, password: string) {
    const { link, account } = this.usableLink(token);
    const problem = passwordProblem(password);
    if (problem) throw new DataError("PASSWORD_INVALID", problem, "invalid");
    account.password = password.normalize("NFC");
    link.used = true;
    const session = this.db.session;
    if (session.state === "authenticated" && session.accountId === link.accountId) this.db.session = { state: "anonymous" };
    if (this.db.withdrawalRecovery?.accountId === link.accountId) this.db.withdrawalRecovery = null;
    this.persist();
  }

  private usableLink(token: string) {
    const link = this.db.resetLinks?.[token];
    const account = link && this.db.accounts[link.accountId];
    const deadline = account?.withdrawal ? Date.parse(account.withdrawal.recoveryDeadline) : Infinity;
    if (!link || !account || link.used || link.expiresAt <= this.now() || deadline <= this.now())
      throw new DataError("LINK_INVALID", "이 링크는 더 쓸 수 없어요. 새 링크를 요청해 주세요.", "notFound");
    return { link, account };
  }

  /** The signed-in account and its sign-in methods (GET /me/account). */
  /** The location terms version in effect, or null (none published now). */
  private locationTermsInEffect(): Api.ConsentDocument | null {
    const version = this.db.locationTerms === undefined ? LOCATION_TERMS_VERSION : this.db.locationTerms;
    return version === null ? null : locationTerms[version] ?? null;
  }

  /** My account's consent not ended yet, if any. */
  private openLocationConsent(): StoredLocationConsent | undefined {
    return this.ownerOf(this.account()).locationConsents?.find((item) => !item.endedAt);
  }

  /**
   * My account's current-location consent (API: GET /me/location-consent):
   * valid only for the version in effect and not withdrawn. Every profile of
   * the account sees the same.
   */
  locationConsent(): Api.LocationConsent {
    const document = this.locationTermsInEffect();
    const open = this.openLocationConsent();
    if (document && open?.version === document.version) return { document, consented: true };
    return { document, consented: false };
  }

  /**
   * Consents to the version shown (API: PUT /me/location-consent). The same
   * version again keeps the consent; a new one ends the previous consent.
   */
  acceptLocationConsent(version: string): Api.LocationConsent & { consented: true } {
    const document = this.locationTermsInEffect();
    if (!document)
      throw new DataError("CONSENT_DOCUMENT_UNAVAILABLE", "지금은 위치정보 이용약관을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.", "unavailable");
    if (version !== document.version)
      throw new DataError("LOCATION_CONSENT_CHANGED", "위치정보 이용약관이 바뀌었어요. 바뀐 내용을 확인해 주세요.", "conflict");
    const account = this.ownerOf(this.account());
    const open = this.openLocationConsent();
    if (open?.version === version) return { document, consented: true };
    const now = new Date(this.now()).toISOString();
    const history = account.locationConsents ?? [];
    account.locationConsents = [
      ...history.map((item) => (item === open ? { ...item, endedAt: now, endReason: "REPLACED" as const } : item)),
      { version, acceptedAt: now },
    ];
    this.persist();
    return { document, consented: true };
  }

  /** Withdraws my account's consent (API: DELETE /me/location-consent); nothing to withdraw is fine too. */
  withdrawLocationConsent() {
    const account = this.ownerOf(this.account());
    const open = this.openLocationConsent();
    if (!open) return;
    const now = new Date(this.now()).toISOString();
    account.locationConsents = (account.locationConsents ?? []).map((item) =>
      item === open ? { ...item, endedAt: now, endReason: "WITHDRAWN" as const } : item);
    this.persist();
  }

  /** Test hook: publishes another location terms version, or none (null). */
  setLocationTerms(version: string | null) {
    this.db.locationTerms = version;
    this.persist();
  }

  memberAccount(): Api.MemberAccount {
    const account = this.ownerOf(this.account());
    const session = this.db.session as Extract<StoredSession, { state: "authenticated" }>;
    return {
      id: session.accountId,
      email: account.email,
      defaultProfileId: this.defaultProfileId(session.accountId),
      profileId: session.profileId,
      linkedProviders: providersOf(account),
      hasPassword: !!account.password,
    };
  }

  protected emailTaken(email: string) {
    const key = email.toLowerCase();
    return Object.values(this.db.accounts).some((account) => !account.ownerId && account.email.toLowerCase() === key);
  }

  sendSignupCode(input: string): Api.EmailChallenge {
    this.signup();
    const email = input.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new DataError("VALIDATION_FAILED", "이메일 주소를 확인해 주세요.", "invalid");
    // Sending never says whether the address is taken: same rules either way (API: checked once the code matches).
    const now = this.now();
    const key = email.toLowerCase();
    this.db.signupSends ??= {};
    const recent = (this.db.signupSends[key] ?? []).filter((at) => now - at < SIGNUP_CODE_MINUTES * 60_000);
    if (recent.length >= SIGNUP_SENDS_PER_10_MINUTES)
      throw new DataError("EMAIL_CHALLENGE_RATE_LIMITED", "인증 메일은 10분에 5번까지 보낼 수 있어요. 잠시 후 다시 요청해 주세요.", "invalid");
    this.db.signupSends[key] = [...recent, now];
    // A new code replaces the previous one.
    this.db.challenge = { id: `challenge-${crypto.randomUUID()}`, email, expiresAt: now + SIGNUP_CODE_MINUTES * 60_000, attempts: 0 };
    this.db.verifiedEmail = null;
    // Nothing is sent: the Mock panel's mailbox shows the mail instead.
    this.db.dev?.outbox.push({ id: `mail-${crypto.randomUUID()}`, to: email, code: DEMO_CODE, sentAt: now, expiresAt: this.db.challenge.expiresAt });
    this.persist();
    return {
      challengeId: this.db.challenge.id!,
      expiresAt: new Date(this.db.challenge.expiresAt).toISOString(),
    };
  }

  /** Checks a code against the challenge it was sent for (API: EmailVerificationRequest). */
  verifySignupCode(challengeId: string, code: string): { email: string; emailVerified: true } {
    this.signup();
    const challenge = this.db.challenge;
    const unavailable = () => new DataError("EMAIL_CHALLENGE_UNAVAILABLE", "인증 코드를 더 쓸 수 없어요. 코드를 다시 받아 주세요.", "conflict");
    if (!challenge || challenge.expiresAt <= this.now() || (challenge.id && challenge.id !== challengeId)) throw unavailable();
    const attempts = challenge.attempts ?? 0;
    if (attempts >= SIGNUP_CODE_ATTEMPTS) throw unavailable();
    if (code !== DEMO_CODE) {
      challenge.attempts = attempts + 1;
      this.persist();
      const left = SIGNUP_CODE_ATTEMPTS - challenge.attempts;
      if (left <= 0) throw unavailable();
      throw new DataError("EMAIL_CODE_INVALID", `인증 코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`, "invalid");
    }
    // A code works once. Only a matching code tells whether the address is taken:
    // then it is spent, nothing is verified, and the sign-up goes on with another address.
    this.db.challenge = null;
    if (this.emailTaken(challenge.email)) {
      this.persist();
      throw new DataError("SIGNUP_EMAIL_IN_USE", "이미 가입된 이메일이에요.", "conflict");
    }
    this.db.verifiedEmail = challenge.email;
    this.persist();
    return { email: challenge.email, emailVerified: true };
  }

  /** A published consent document's text: by exact code and version, no sign-in needed. */
  consentDocument(code: string, version: string): Api.ConsentDocumentContent {
    const content = consentContents[`${code}@${version}`];
    const title = [...consents, ...Object.values(locationTerms)].find((item) => item.code === code && item.version === version)?.title;
    if (content === undefined || !title)
      throw new DataError("NOT_FOUND", "문서를 찾을 수 없어요.", "notFound");
    return { code, version, title, content };
  }

  /** The current sign-up: method, verified email and the challenge in use (API: SignupSession). */
  signupStatus(): Api.SignupSession {
    this.signup();
    const challenge = this.db.challenge && this.db.challenge.expiresAt > this.now() ? this.db.challenge : null;
    return {
      expiresAt: this.db.session.state !== "anonymous" ? this.db.session.expiresAt : expires(this.now()),
      signupMethod: this.db.signupMethod?.kind ?? "social",
      email: this.db.verifiedEmail ?? challenge?.email ?? null,
      emailVerified: !!this.db.verifiedEmail,
      challenge: challenge?.id ? { challengeId: challenge.id, expiresAt: new Date(challenge.expiresAt).toISOString() } : null,
      requiredConsents: consents,
    };
  }

  /** Makes the account with the sign-up's verified address and signs it in (the session cookie). */
  completeSignup(form: Api.SignupCompleteRequest): StoredSession {
    this.signup();
    // The verified address of this sign-up (the API takes it from the sign-up session).
    const email = this.db.verifiedEmail;
    if (!email)
      throw new DataError("SIGNUP_EMAIL_VERIFICATION_REQUIRED", "먼저 이메일 인증을 완료해 주세요.", "conflict");
    // Verifying did not hold the address: someone may have signed up with it since.
    // The sign-up stays; its verification is dropped so another address can be verified.
    if (this.emailTaken(email)) {
      this.db.verifiedEmail = null;
      this.persist();
      throw new DataError("SIGNUP_EMAIL_IN_USE", "이미 가입된 이메일이에요.", "conflict");
    }
    const username = normalizeUsername(form.username);
    const problem = usernameProblem(username);
    if (problem) throw new DataError("USERNAME_INVALID", problem, "invalid");
    if (this.usernameTaken(username))
      throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
    const nickname = normalizeText(form.nickname ?? "");
    if (textLength(nickname) > MAX_NICKNAME) throw tooLong("닉네임은", MAX_NICKNAME);
    // Email sign-ups sign in with a password; social ones with the provider.
    const method = this.db.signupMethod ?? { kind: "social" as const, provider: "kakao" as const };
    if (method.kind === "email") {
      const problem = passwordProblem(form.password ?? "");
      if (problem) throw new DataError("PASSWORD_INVALID", problem, "invalid");
    }
    // Exactly the documents in effect, each once, in any order: a missing,
    // repeated, extra or outdated one means the list changed.
    const accepted = form.consents;
    const sameList = accepted.length === consents.length &&
      consents.every((c) => accepted.filter((a) => a.code === c.code && a.version === c.version).length === 1);
    if (!sameList)
      throw new DataError("SIGNUP_CONSENTS_CHANGED", "필수 동의 항목을 다시 확인해 주세요.", "conflict");
    const profile: StoredProfile = {
      ...structuredClone(demoProfile),
      id: `profile-${this.db.identity}`,
      username,
      nickname: nickname || null,
      bio: null,
    };
    this.db.accounts[this.db.identity] = {
      email,
      ...(method.kind === "email" ? { password: (form.password ?? "").normalize("NFC"), providers: [] } : { providers: [method.provider] }),
      profile,
      records: {},
      followingIds: [],
      closeFriendIds: [],
      blockedIds: [],
      removedFollowerIds: [],
    };
    this.db.session = memberSession(this.db.identity, profile.id, this.now());
    this.db.challenge = null;
    this.db.verifiedEmail = null;
    this.db.signupMethod = null;
    this.persist();
    return this.db.session;
  }

  // ---- Withdrawal and recovery (policy: 계정 탈퇴와 복구) ----

  /** Mails a withdrawal code to the signed-in account's address. */
  sendWithdrawalCode(): Api.EmailChallenge {
    const account = this.account();
    const accountId = this.accountId();
    const now = this.now();
    this.db.withdrawalSends ??= {};
    const recent = (this.db.withdrawalSends[accountId] ?? []).filter((at) => now - at < SIGNUP_CODE_MINUTES * 60_000);
    if (recent.length >= SIGNUP_SENDS_PER_10_MINUTES)
      throw new DataError("EMAIL_CHALLENGE_RATE_LIMITED", "인증 메일은 10분에 5번까지 보낼 수 있어요. 잠시 후 다시 요청해 주세요.", "invalid");
    this.db.withdrawalSends[accountId] = [...recent, now];
    const challenge = { id: `challenge-${crypto.randomUUID()}`, accountId, email: account.email, expiresAt: now + SIGNUP_CODE_MINUTES * 60_000, attempts: 0 };
    this.db.withdrawalChallenge = challenge;
    this.mail(account.email, challenge.expiresAt, "withdrawal");
    this.persist();
    return { challengeId: challenge.id, expiresAt: new Date(challenge.expiresAt).toISOString() };
  }

  /**
   * Schedules the withdrawal: every profile and its content is hidden, the
   * session ends, and the account can be recovered for RECOVERY_DAYS.
   */
  scheduleWithdrawal(challengeId: string, code: string): Api.WithdrawalStatus {
    const account = this.ownerOf(this.account());
    const accountId = this.accountId();
    const challenge = this.db.withdrawalChallenge;
    if (!challenge || challenge.id !== challengeId || challenge.accountId !== accountId)
      throw new DataError("EMAIL_CHALLENGE_UNAVAILABLE", "인증 코드를 더 쓸 수 없어요. 코드를 다시 받아 주세요.", "conflict");
    this.checkCode(challenge, code);
    const now = this.now();
    const recoveryDeadline = new Date(now + RECOVERY_DAYS * 86_400_000).toISOString();
    account.withdrawal = { requestedAt: new Date(now).toISOString(), recoveryDeadline };
    this.db.withdrawalChallenge = null;
    this.db.session = { state: "anonymous" };
    this.persist();
    return { recoveryDeadline };
  }

  /** The pending withdrawal the recovery cookie stands for (GET /auth/withdrawal-recovery). */
  withdrawalRecoveryStatus(): Api.WithdrawalStatus {
    return { recoveryDeadline: this.recoverableAccount().withdrawal!.recoveryDeadline };
  }

  /**
   * Takes the withdrawal back with the recovery cookie and signs in to the
   * default profile at once (a new session; earlier tokens stay invalid).
   */
  cancelWithdrawal(): StoredSession {
    const account = this.recoverableAccount();
    const accountId = this.db.withdrawalRecovery!.accountId;
    delete account.withdrawal;
    this.db.withdrawalRecovery = null;
    this.db.session = memberSession(accountId, this.defaultProfileId(accountId), this.now());
    this.persist();
    return this.db.session;
  }

  /** The account the recovery cookie may still recover. */
  private recoverableAccount() {
    const recovery = this.db.withdrawalRecovery;
    const account = recovery && recovery.expiresAt > this.now() ? this.db.accounts[recovery.accountId] : undefined;
    if (!account?.withdrawal || Date.parse(account.withdrawal.recoveryDeadline) <= this.now())
      throw new DataError("WITHDRAWAL_RECOVERY_UNAVAILABLE", "탈퇴 취소 시간이 지났어요. 다시 로그인해 주세요.", "unauthenticated");
    return account;
  }

  /** A mailed code: 10 tries, valid SIGNUP_CODE_MINUTES (policy: 숫자 코드 기준). */
  protected checkCode(challenge: StoredChallenge, code: string) {
    const unavailable = () => new DataError("EMAIL_CHALLENGE_UNAVAILABLE", "인증 코드를 더 쓸 수 없어요. 코드를 다시 받아 주세요.", "conflict");
    if (challenge.expiresAt <= this.now() || challenge.attempts >= SIGNUP_CODE_ATTEMPTS) throw unavailable();
    if (code === DEMO_CODE) return;
    challenge.attempts += 1;
    this.persist();
    const left = SIGNUP_CODE_ATTEMPTS - challenge.attempts;
    if (left <= 0) throw unavailable();
    throw new DataError("EMAIL_CODE_INVALID", `인증 코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`, "invalid");
  }

  /** Nothing is sent: the Mock panel's mailbox shows the mail instead. */
  protected mail(to: string, expiresAt: number, purpose: MailPurpose) {
    this.db.dev?.outbox.push({ id: `mail-${crypto.randomUUID()}`, to, code: DEMO_CODE, sentAt: this.now(), expiresAt, purpose });
  }

  protected accountId() {
    const session = this.db.session;
    if (session.state !== "authenticated") throw new DataError("AUTHENTICATION_REQUIRED", "로그인 후 이용할 수 있어요.", "unauthenticated");
    return session.accountId;
  }
}

/** Where the provider sends the browser back (GET /auth/oauth/{provider}/callback → 303). */
function oauthResultPath(provider: OAuthProvider, result: string) {
  return `/auth/oauth/result?provider=${provider}&result=${result}`;
}

// The policy leaves the numbers to the implementation (로그인 실패 제한);
// these are the mock store's: 5 failures in a row, then 30 s doubling to 15 min.
export const LOGIN_FREE_FAILURES = 5;
const LOGIN_FIRST_WAIT_SECONDS = 30;
const LOGIN_MAX_WAIT_SECONDS = 15 * 60;

function loginLimited(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return new DataError("LOGIN_RATE_LIMITED", `로그인 시도가 많아요. ${seconds}초 뒤에 다시 시도해 주세요.`, "invalid", seconds);
}
