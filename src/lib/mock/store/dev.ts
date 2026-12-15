import { DataError } from "../../data/errors";
import { places } from "../data";
import { connectionProfiles } from "../connections";
import { DEFAULT_LATENCY, initialDevSettings, memberSession, type DevSettings, type FailureKind, type MailPurpose, type OutboxMail } from "./database";
import { MediaStore } from "./media";

const DAY = 86_400_000;
/** The password the Mock panel gives the demo account. */
export const DEMO_PASSWORD = "plasurf-demo";

/** What the Mock panel shows; rebuilt only when the store changes. */
export type DevSnapshot = {
  /** The store's clock (ms) and how far it was moved. */
  now: number;
  settings: Omit<DevSettings, "outbox">;
  session:
    | { state: "anonymous" | "signupRequired" }
    | { state: "authenticated"; username: string; visibility: "public" | "private"; restricted: boolean };
  /** The signed-in account's profiles, the acting one marked. */
  profiles: { id: string; username: string; isDefault: boolean; current: boolean }[];
  /** Accounts made in this browser (the demo and signed-up ones). */
  accounts: {
    profileId: string; username: string; current: boolean;
    /** A scheduled withdrawal; `past` once its recovery deadline has gone by. */
    withdrawal?: { recoveryDeadline: string; past: boolean };
  }[];
  /** A pending account signed in again and may cancel until `expiresAt` (the recovery cookie). */
  recovery: { username: string; expiresAt: number; expired: boolean } | null;
  myReviews: { placeId: string; placeName: string; restricted: boolean }[];
  sentRequests: { id: string; username: string }[];
  outbox: (OutboxMail & { purpose: MailPurpose; status: "유효" | "만료" | "사용됨" | "교체됨" })[];
};

/**
 * Development scenarios for the Mock panel: switch who is signed in, make
 * other members act, restrict content as an operator would, read the mail
 * the mock "sent", break things and move the clock. Not part of lib/data.
 */
export abstract class DevStore extends MediaStore {
  private snapshot?: { version: number; value: DevSnapshot };

  /** The panel's view of the store, the same object until something changes. */
  devSnapshot = (): DevSnapshot => {
    if (this.snapshot?.version === this.version) return this.snapshot.value;
    const value = this.buildSnapshot();
    this.snapshot = { version: this.version, value };
    return value;
  };

  private buildSnapshot(): DevSnapshot {
    const dev = this.settings();
    const now = this.now();
    const session = this.db.session;
    const actingKey = session.state === "authenticated" && new Date(session.expiresAt).getTime() > now ? this.actingKey() : undefined;
    const account = actingKey ? this.db.accounts[actingKey] : undefined;
    const challenge = this.db.challenge;
    const { outbox, ...settings } = dev;
    return {
      now,
      settings,
      session: account
        ? { state: "authenticated", username: account.profile.username, visibility: account.profile.visibility, restricted: account.profile.restricted }
        : { state: session.state === "signupRequired" && new Date(session.expiresAt).getTime() > now ? "signupRequired" : "anonymous" },
      profiles: account && session.state === "authenticated"
        ? this.profileKeys(session.accountId).map((key) => {
          const { profile } = this.db.accounts[key];
          return { id: profile.id, username: profile.username, isDefault: profile.id === this.defaultProfileId(session.accountId), current: profile.id === session.profileId };
        })
        : [],
      accounts: Object.values(this.db.accounts).filter((entry) => !entry.ownerId).map(({ profile, withdrawal }) => ({
        profileId: profile.id, username: profile.username, current: profile.id === account?.profile.id,
        ...(withdrawal ? { withdrawal: { recoveryDeadline: withdrawal.recoveryDeadline, past: Date.parse(withdrawal.recoveryDeadline) <= now } } : {}),
      })),
      recovery: this.db.withdrawalRecovery
        ? {
          username: this.db.accounts[this.db.withdrawalRecovery.accountId]?.profile.username ?? "",
          expiresAt: this.db.withdrawalRecovery.expiresAt,
          expired: this.db.withdrawalRecovery.expiresAt <= now,
        }
        : null,
      myReviews: account
        ? Object.values(account.records).flatMap((record) => record.representativeRecord ? [{
          placeId: record.placeId,
          placeName: places.find(({ id }) => id === record.placeId)?.name ?? record.placeId,
          restricted: record.representativeRecord.restricted,
        }] : [])
        : [],
      sentRequests: account
        ? this.db.followRequests
          .filter((request) => request.senderId === account.profile.id && request.state === "pending")
          .flatMap((request) => {
            const to = this.summaryOf(request.recipientId);
            return to ? [{ id: request.id, username: to.username }] : [];
          })
        : [],
      outbox: [...outbox].reverse().map((mail, index, newestFirst) => {
        const purpose = mail.purpose ?? "signup";
        // Password links each stand alone: used, expired or still usable.
        if (purpose === "passwordReset") {
          const link = this.db.resetLinks?.[new URLSearchParams(mail.link?.split("?")[1]).get("token") ?? ""];
          const status = !link ? "만료" : link.used ? "사용됨" : link.expiresAt > now ? "유효" : "만료";
          return { ...mail, purpose, status };
        }
        // The newest mail of its purpose may still be usable; older ones were replaced.
        const latest = newestFirst.findIndex((item) => (item.purpose ?? "signup") === purpose) === index;
        const current = purpose === "signup" ? challenge : this.db.withdrawalChallenge;
        const active = latest && current?.email === mail.to && current.expiresAt === mail.expiresAt;
        const used = purpose === "signup" ? !!this.db.verifiedEmail : !current;
        const status = active ? (mail.expiresAt > now ? "유효" : "만료")
          : latest ? (used ? "사용됨" : "만료") : "교체됨";
        return { ...mail, purpose, status };
      }),
    };
  }

  /** Development settings, also read by runMock (latency, failures). */
  settings(): DevSettings {
    return (this.db.dev ??= initialDevSettings());
  }

  private changeSettings(change: (dev: DevSettings) => void) {
    change(this.settings());
    this.write();
  }

  // ---- Session and accounts ----

  /** The current session ends now; the next call asks to log in again. */
  expireCurrentSession() {
    if (this.db.session.state === "anonymous") return;
    this.db.session = { ...this.db.session, expiresAt: new Date(this.now() - 1000).toISOString() };
    this.write();
  }

  /** Sign in as the seeded demo account. */
  loginAsDemo() {
    this.db.identity = "demo";
    return this.simulateOAuthRedirect();
  }

  /**
   * Sign in as another account made in this browser, to see things from its
   * side. A pending withdrawal answers withdrawalPending instead.
   */
  loginAs(profileId: string) {
    this.db.identity = this.accountKey(profileId);
    return this.simulateOAuthRedirect();
  }

  // ---- Sign-in methods (policy: 로그인 수단 연결) ----

  /** Give the demo account a password, to try email sign-in without the mail link. */
  setDemoPassword() {
    const demo = this.db.accounts.demo;
    if (!demo) throw new DataError("NOT_FOUND", "데모 계정이 없어요.", "notFound");
    demo.password = DEMO_PASSWORD;
    this.write();
    return DEMO_PASSWORD;
  }

  /** The next social account linking answers linkConflict (it belongs to someone else). */
  setLinkConflict(on: boolean) {
    this.settings().linkConflict = on;
    this.write();
  }

  /** The next photo attachment answers 409 MEDIA_NOT_READY. */
  setMediaNotReady(on: boolean) {
    this.settings().mediaNotReady = on;
    this.write();
  }

  // ---- Profiles (policy: 여러 프로필 사용) ----

  /** Add profiles with made-up names up to `count` in all (at most MAX_PROFILES). */
  addMockProfiles(count: number) {
    const made: string[] = [];
    for (let i = 0; i < 20 && this.myProfiles().length < count; i++) {
      const username = `extra.${Math.random().toString(36).slice(2, 7)}`;
      if (this.usernameTaken(username)) continue;
      made.push(this.createProfile({ username }).username);
    }
    return made.length ? made.map((name) => `@${name}`).join(", ") : "추가 없음";
  }

  // ---- Withdrawal (policy: 계정 탈퇴와 복구) ----

  /** Schedule my withdrawal at once, skipping the mailed code. */
  scheduleMyWithdrawalNow() {
    const account = this.ownerOf(this.account());
    const now = this.now();
    account.withdrawal = { requestedAt: new Date(now).toISOString(), recoveryDeadline: new Date(now + 30 * DAY).toISOString() };
    this.db.session = { state: "anonymous" };
    this.write();
    return account.withdrawal.recoveryDeadline;
  }

  /** Let an account's recovery deadline go by (it can no longer be cancelled). */
  passWithdrawalDeadline(profileId: string) {
    const account = this.db.accounts[this.accountKey(profileId)];
    if (!account.withdrawal) return;
    account.withdrawal.recoveryDeadline = new Date(this.now() - 1000).toISOString();
    this.write();
  }

  /** Undo a withdrawal directly, as if it never happened. */
  clearWithdrawal(profileId: string) {
    const key = this.accountKey(profileId);
    delete this.db.accounts[key].withdrawal;
    if (this.db.withdrawalRecovery?.accountId === key) this.db.withdrawalRecovery = null;
    this.write();
  }

  /** End the 30 minutes a pending account has to cancel after signing in again. */
  expireWithdrawalRecovery() {
    if (!this.db.withdrawalRecovery) return;
    this.db.withdrawalRecovery.expiresAt = this.now() - 1000;
    this.write();
  }

  private accountKey(profileId: string) {
    const key = Object.keys(this.db.accounts).find((id) => this.db.accounts[id].profile.id === profileId);
    if (!key) throw new DataError("NOT_FOUND", "그 계정이 없어요.", "notFound");
    return key;
  }

  /** A new person finishes social sign-in and lands on sign-up. */
  startNewSignup() {
    this.selectIdentity("new");
    this.simulateOAuthRedirect();
  }

  /** Switch my profile between public and private (as in profile settings). */
  setMyVisibility(visibility: "public" | "private") {
    this.updateMyProfile({ visibility });
  }

  // ---- Other members ----

  /**
   * A member who doesn't follow me follows me: a request if my profile is
   * private, otherwise a new follower with a notification.
   */
  receiveFollow(): string {
    const account = this.account();
    const me = account.profile.id;
    const followers = new Set(this.connectionIds(me, "followers"));
    const pending = new Set(this.db.followRequests.filter((r) => r.recipientId === me && r.state === "pending").map((r) => r.senderId));
    const sender = connectionProfiles.find((profile) =>
      profile.id.startsWith("member-") && !followers.has(profile.id) && !pending.has(profile.id) && !this.blocked(account, profile.id));
    if (!sender) throw new DataError("NOT_FOUND", "팔로우할 회원이 더 없어요.", "notFound");
    const createdAt = new Date(this.now()).toISOString();
    const id = crypto.randomUUID();
    if (account.profile.visibility === "private") {
      this.db.followRequests.push({ id: `request-${id}`, senderId: sender.id, recipientId: me, state: "pending", createdAt });
    } else {
      this.db.followRequests.push({ id: `request-${id}`, senderId: sender.id, recipientId: me, state: "approved", createdAt });
      this.db.events?.push({ id: `event-${id}`, kind: "followerAdded", actorId: sender.id, recipientId: me, createdAt });
    }
    this.write();
    return sender.username;
  }

  /** The private profile I asked to follow answers my request. */
  answerMyRequest(requestId: string, approve: boolean) {
    const account = this.account();
    const request = this.db.followRequests.find((item) =>
      item.id === requestId && item.senderId === account.profile.id && item.state === "pending");
    if (!request) throw new DataError("NOT_FOUND", "기다리는 요청이 없어요.", "notFound");
    request.state = approve ? "approved" : "rejected";
    if (approve) {
      account.followingIds = [...new Set([...account.followingIds, request.recipientId])];
      account.profile.followingCount = account.followingIds.length;
      this.db.events?.push({
        id: `event-${crypto.randomUUID()}`, kind: "followRequestApproved", actorId: request.recipientId,
        recipientId: account.profile.id, createdAt: new Date(this.now()).toISOString(),
      });
    }
    this.write();
  }

  /**
   * The newest review by someone I follow is edited by its author (as from
   * their own tab): new text and the next version. Reports made from what
   * was shown before answer REPORT_CONTENT_CHANGED.
   */
  editFollowingReview(): string {
    const account = this.account();
    const [entry] = this.followingReviews(account);
    if (!entry) throw new DataError("REVIEW_NOT_FOUND", "지인의 리뷰가 없어요.", "notFound");
    const { record, place } = entry;
    const now = new Date(this.now()).toISOString();
    const text = `${record.review ?? ""} (작성자가 방금 고쳤어요)`.trim();
    const version = String(Number(record.version) + 1);
    const stored = this.accountForProfile(record.author.id)?.records[record.placeId]?.representativeRecord;
    if (stored) Object.assign(stored, { review: text, updatedAt: now, version });
    else (this.db.reviewEdits ??= {})[record.id] = { review: text, updatedAt: now, version };
    this.write();
    return `@${record.author.username}님의 ${place.name} 리뷰`;
  }

  // ---- Operator actions ----

  /**
   * Stand-in for an operator's restriction (admin console, not a member
   * action): restrict or lift the current profile or one of its reviews.
   */
  setRestriction(target: { kind: "profile" } | { kind: "review"; placeId: string }, restricted: boolean) {
    const account = this.account();
    if (target.kind === "profile") account.profile.restricted = restricted;
    else {
      const review = account.records[target.placeId]?.representativeRecord;
      if (!review) throw new DataError("REVIEW_NOT_FOUND", "리뷰를 찾을 수 없어요.", "notFound");
      review.restricted = restricted;
    }
    this.write();
  }

  // ---- Mailbox ----

  /** The active sign-up code stops working now. */
  expireSignupCode() {
    const challenge = this.db.challenge;
    if (!challenge) return;
    const mail = this.settings().outbox.find((item) => item.to === challenge.email && item.expiresAt === challenge.expiresAt);
    challenge.expiresAt = this.now() - 1000;
    if (mail) mail.expiresAt = challenge.expiresAt;
    this.write();
  }

  /** Forget recent sends, lifting the 5-per-10-minutes limit. */
  resetSendLimits() {
    this.db.signupSends = {};
    this.write();
  }

  // ---- Failures ----

  setLatency(ms: number) {
    this.changeSettings((dev) => void (dev.latency = Math.max(0, ms)));
  }

  setFailAll(on: boolean) {
    this.changeSettings((dev) => void (dev.failAll = on));
  }

  /** Make one data function ("area.method") fail with the given kind, or stop. */
  setFailure(name: string, kind: FailureKind | null) {
    this.changeSettings((dev) => {
      if (kind) dev.failures[name] = kind;
      else delete dev.failures[name];
    });
  }

  setPhotoFailure(on: boolean) {
    this.changeSettings((dev) => void (dev.photoFailure = on));
  }

  setStorageFull(on: boolean) {
    this.changeSettings((dev) => void (dev.storageFull = on));
  }

  /** Clear every failure and restore the normal latency. */
  clearFailures() {
    this.changeSettings((dev) => Object.assign(dev, {
      latency: DEFAULT_LATENCY, failAll: false, failures: {}, photoFailure: false, storageFull: false,
    }));
  }

  // ---- Clock ----

  /**
   * Move the store's clock forward. A signed-in session is renewed so the
   * jump doesn't log you out; codes, NEW and OPEN age as they would.
   */
  shiftClock(days: number) {
    this.settings().clockOffset += days * DAY;
    this.renewSession();
    this.write();
  }

  resetClock() {
    this.settings().clockOffset = 0;
    this.renewSession();
    this.write();
  }

  private renewSession() {
    const session = this.db.session;
    if (session.state === "authenticated") this.db.session = memberSession(session.accountId, session.profileId, this.now());
  }
}
