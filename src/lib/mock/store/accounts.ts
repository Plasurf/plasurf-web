import type { Session } from "../../data/types";
import { demoProfile } from "../data";
import { DataError } from "../../data/errors";
import type { MyProfile, NewAccount, SignupCode, SignupContext } from "../../data/types";
import { normalizeText, textLength } from "../../data/text";
import { normalizeUsername, usernameProblem } from "../../data/username";
import { SIGNUP_CODE_ATTEMPTS, SIGNUP_CODE_MINUTES, SIGNUP_SENDS_PER_10_MINUTES } from "../../data/accounts";
import { DEMO_CODE } from "../demo-code";
import { consents, expires, memberSession, otherProfiles } from "./database";
import { StoreCore, tooLong } from "./core";
import { MAX_NICKNAME } from "../../data/profiles";

/** Accounts (lib/data/accounts.ts): session, sign-in and sign-up. */
export abstract class AccountsStore extends StoreCore {
  session(): Session {
    this.expireSession();
    return this.db.session;
  }

  logout() {
    this.db.session = { state: "anonymous" };
    this.db.verifiedEmail = null;
    this.db.challenge = null;
    this.persist();
  }

  /** The provider round trip is simulated: the result page reads the session. */
  startSocialLogin() {
    this.simulateOAuthRedirect();
    return { authorizationUrl: "/auth/result" };
  }

  signupContext(): SignupContext {
    this.signup();
    return {
      expiresAt: this.db.session.state !== "anonymous" ? this.db.session.expiresAt : expires(this.now()),
      requiredConsents: consents,
      verifiedEmail: this.db.verifiedEmail,
    };
  }

  protected emailTaken(email: string) {
    const key = email.toLowerCase();
    return Object.values(this.db.accounts).some((account) => account.email.toLowerCase() === key);
  }

  sendSignupCode(input: string): SignupCode {
    this.signup();
    const email = input.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new DataError("EMAIL_INVALID", "이메일 주소를 확인해 주세요.", "invalid");
    if (this.emailTaken(email))
      throw new DataError("EMAIL_UNAVAILABLE", "이미 가입된 이메일이에요.", "conflict");
    const now = this.now();
    const key = email.toLowerCase();
    this.db.signupSends ??= {};
    const recent = (this.db.signupSends[key] ?? []).filter((at) => now - at < SIGNUP_CODE_MINUTES * 60_000);
    if (recent.length >= SIGNUP_SENDS_PER_10_MINUTES)
      throw new DataError("EMAIL_SEND_LIMIT_REACHED", "인증 메일은 10분에 5번까지 보낼 수 있어요. 잠시 후 다시 요청해 주세요.", "invalid");
    this.db.signupSends[key] = [...recent, now];
    // A new code replaces the previous one.
    this.db.challenge = { email, expiresAt: now + SIGNUP_CODE_MINUTES * 60_000, attempts: 0 };
    this.db.verifiedEmail = null;
    // Nothing is sent: the Mock panel's mailbox shows the mail instead.
    this.db.dev?.outbox.push({ id: `mail-${crypto.randomUUID()}`, to: email, code: DEMO_CODE, sentAt: now, expiresAt: this.db.challenge.expiresAt });
    this.persist();
    return {
      expiresAt: new Date(this.db.challenge.expiresAt).toISOString(),
      remainingSends: SIGNUP_SENDS_PER_10_MINUTES - recent.length - 1,
    };
  }

  verifySignupCode(input: string, code: string) {
    this.signup();
    const challenge = this.db.challenge;
    if (!challenge || challenge.expiresAt <= this.now() || challenge.email.toLowerCase() !== input.trim().toLowerCase())
      throw new DataError("CODE_EXPIRED", "인증 코드가 만료되었어요. 코드를 다시 받아 주세요.", "invalid");
    const attempts = challenge.attempts ?? 0;
    if (attempts >= SIGNUP_CODE_ATTEMPTS)
      throw new DataError("CODE_ATTEMPTS_EXCEEDED", "입력 횟수를 모두 사용했어요. 코드를 다시 받아 주세요.", "invalid");
    if (code !== DEMO_CODE) {
      challenge.attempts = attempts + 1;
      this.persist();
      const left = SIGNUP_CODE_ATTEMPTS - challenge.attempts;
      throw left > 0
        ? new DataError("CODE_INVALID", `인증 코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`, "invalid")
        : new DataError("CODE_ATTEMPTS_EXCEEDED", "입력 횟수를 모두 사용했어요. 코드를 다시 받아 주세요.", "invalid");
    }
    // A code works once.
    this.db.challenge = null;
    this.db.verifiedEmail = challenge.email;
    this.persist();
    return { verifiedEmail: challenge.email };
  }

  completeSignup(form: NewAccount): Session {
    this.signup();
    const email = form.email.trim();
    if (!this.db.verifiedEmail || this.db.verifiedEmail.toLowerCase() !== email.toLowerCase())
      throw new DataError("EMAIL_NOT_VERIFIED", "먼저 이메일 인증을 완료해 주세요.", "conflict");
    // Verifying did not hold the address: check again now.
    if (this.emailTaken(email))
      throw new DataError("EMAIL_UNAVAILABLE", "이미 가입된 이메일이에요.", "conflict");
    const username = normalizeUsername(form.username);
    const problem = usernameProblem(username);
    if (problem) throw new DataError("USERNAME_INVALID", problem, "invalid");
    const taken = [...otherProfiles, ...Object.values(this.db.accounts).map(({ profile }) => profile)]
      .some((profile) => profile.username === username);
    if (taken || (this.db.usernameHolds[username] ?? 0) > this.now())
      throw new DataError("USERNAME_UNAVAILABLE", "이미 쓰이고 있거나 잠시 쓸 수 없는 사용자명이에요.", "conflict");
    const nickname = normalizeText(form.nickname ?? "");
    if (textLength(nickname) > MAX_NICKNAME) throw tooLong("NICKNAME_TOO_LONG", "닉네임은", MAX_NICKNAME);
    const accepted = form.acceptedConsents;
    if (!consents.every((c) => accepted.some((a) => a.key === c.key && a.version === c.version)))
      throw new DataError("CONSENTS_CHANGED", "필수 동의 항목을 다시 확인해 주세요.", "conflict");
    const profile: MyProfile = {
      ...structuredClone(demoProfile),
      id: `profile-${this.db.identity}`,
      username,
      nickname: nickname || null,
      bio: null,
      followerCount: 0,
      followingCount: 0,
    };
    this.db.accounts[this.db.identity] = {
      email: this.db.verifiedEmail,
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
    this.persist();
    return this.db.session;
  }
}
