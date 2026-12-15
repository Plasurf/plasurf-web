import { DataError } from "../../data/errors";
import type { MockEngine } from "../../mock/engine";
import { invalid, requireMember } from "./params";
import { route, withStatus } from "./router";
import { issueToken } from "./tokens";

// Sessions, OAuth start and sign-up (member/authentication.yaml, member/signup.yaml).
// These routes read the session cookie, which in the fake is the mock store's session.

function sessionUnavailable() {
  return new DataError("SESSION_UNAVAILABLE", "다시 로그인해 주세요.", "unauthenticated");
}

/** Sign-up routes answer 401 SIGNUP_SESSION_UNAVAILABLE without a sign-up in progress. */
function inSignup<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof DataError && error.code === "AUTHENTICATION_REQUIRED")
      throw new DataError("SIGNUP_SESSION_UNAVAILABLE", "가입을 다시 시작해 주세요.", "unauthenticated");
    throw error;
  }
}

function accessSession(engine: MockEngine) {
  const issued = issueToken(engine);
  if (!issued) throw sessionUnavailable();
  return issued;
}

// A token for the asked profile (this tab's), or the default one.
route("post", "/auth/session/refresh", ({ engine, body }) => {
  if (!engine.accountInfo()) throw sessionUnavailable();
  engine.selectProfile(body?.profileId);
  const { accessToken, expiresAt, profileId } = accessSession(engine);
  return { accessToken, expiresAt, profileId };
}, { auth: "cookie" });

// This tab acts as another profile of the account.
route("post", "/auth/session/profile", ({ engine, body }) => {
  requireMember(engine);
  if (typeof body?.profileId !== "string") throw invalid();
  engine.switchProfile(body.profileId);
  const { accessToken, expiresAt, profileId } = accessSession(engine);
  return { accessToken, expiresAt, profileId };
});

route("delete", "/auth/session", ({ engine }) => {
  engine.logout();
}, { auth: "cookie" });

route("post", "/auth/session", ({ engine, body }) => {
  if (typeof body?.email !== "string" || typeof body.password !== "string") throw invalid();
  engine.signInWithPassword(body.email, body.password);
  const { accessToken, expiresAt, profileId } = accessSession(engine);
  return { accessToken, expiresAt, profileId };
}, { auth: "cookie" });

route("get", "/me/account", ({ engine }) => {
  requireMember(engine);
  const info = engine.accountInfo()!;
  const methods = engine.signInMethods();
  return {
    id: info.accountId,
    email: info.email,
    defaultProfileId: methods.defaultProfileId,
    profileId: info.profileId,
    linkedProviders: methods.providers,
    hasPassword: methods.hasPassword,
  };
});

// The provider round trip is simulated: the answer comes at once as the
// result page's address (the real API redirects through the provider and
// its callback, GET /auth/oauth/{provider}/callback).
route("post", "/auth/oauth/{provider}/login", ({ engine, params }) => engine.startSocialLogin(params.provider), { auth: "cookie" });

route("post", "/auth/oauth/{provider}/link", ({ engine, params }) => {
  requireMember(engine);
  return engine.startOAuthLink(params.provider);
});

route("post", "/signup-sessions", ({ engine }) => engine.startEmailSignup(), { status: 201, auth: "cookie" });

// Members (profile edits) and sign-ups may check a name.
route("post", "/profile-username-checks", ({ engine, body }) => {
  if (typeof body?.username !== "string") throw invalid();
  return engine.checkUsername(body.username);
}, { auth: "cookie" });

// ---- Password links (member/account-recovery.yaml) ----

// The same 202 whether or not a link was sent.
route("post", "/auth/password-reset-requests", ({ engine, body }) => {
  if (typeof body?.email !== "string" || !body.email.includes("@")) throw invalid("이메일 주소를 확인해 주세요.");
  engine.requestPasswordReset(body.email);
  return withStatus(202, undefined);
}, { auth: "cookie" });

route("post", "/auth/link-validations", ({ engine, body }) => {
  if (typeof body?.token !== "string") throw invalid();
  return engine.validateResetLink(body.token);
}, { auth: "cookie" });

route("post", "/auth/password-resets", ({ engine, body }) => {
  if (typeof body?.token !== "string" || typeof body.password !== "string") throw invalid();
  engine.resetPassword(body.token, body.password);
}, { auth: "cookie" });

// Public: the same answer signed in or not.
route("get", "/consent-documents/{code}/{version}", ({ engine, params }) => engine.consentDocument(params.code, params.version));

route("get", "/signup-sessions/current", ({ engine }) => inSignup(() => {
  const status = engine.signupStatus();
  return {
    expiresAt: status.expiresAt,
    signupMethod: engine.signupMethod(),
    email: status.email,
    emailVerified: status.emailVerified,
    challenge: status.challenge,
    requiredConsents: status.requiredConsents.map(({ key, version, title, url }) => ({ code: key, version, title, documentUrl: url })),
  };
}), { auth: "cookie" });

route("post", "/signup-sessions/current/email-challenges", ({ engine, body }) => inSignup(() => {
  if (typeof body?.email !== "string") throw invalid("이메일 주소를 확인해 주세요.");
  return engine.sendSignupCode(body.email);
}), { status: 201, auth: "cookie" });

route("post", "/signup-sessions/current/email-verifications", ({ engine, body }) => inSignup(() => {
  if (typeof body?.challengeId !== "string" || typeof body.code !== "string") throw invalid();
  return { email: engine.verifySignupCode(body.challengeId, body.code).verifiedEmail, emailVerified: true as const };
}), { auth: "cookie" });

route("post", "/signup-sessions/current/complete", ({ engine, body }) => inSignup(() => {
  if (!body || typeof body.username !== "string" || !Array.isArray(body.consents)) throw invalid();
  engine.completeSignup({
    // The verified address comes from the sign-up session.
    email: "",
    username: body.username,
    nickname: body.nickname ?? null,
    acceptedConsents: body.consents.map(({ code, version }) => ({ key: code as never, version })),
    ...(body.password !== undefined ? { password: body.password } : {}),
  });
  return accessSession(engine);
}), { status: 201, auth: "cookie" });

// ---- Withdrawal and recovery (member/account-recovery.yaml) ----

route("post", "/me/account/withdrawal/email-challenges", ({ engine }) => {
  requireMember(engine);
  return engine.sendWithdrawalCode();
}, { status: 201 });

// The session cookie ends with the withdrawal; every token is refused from now on.
route("post", "/me/account/withdrawal", ({ engine, body }) => {
  requireMember(engine);
  if (typeof body?.challengeId !== "string" || typeof body.code !== "string") throw invalid();
  return engine.scheduleWithdrawal(body.challengeId, body.code);
});

// The recovery cookie (a pending withdrawal signed in again): its deadline,
// then taking the withdrawal back with a new member session.
route("get", "/auth/withdrawal-recovery", ({ engine }) => engine.withdrawalRecoveryStatus(), { auth: "cookie" });

route("post", "/auth/withdrawal-recovery", ({ engine }) => {
  engine.cancelWithdrawal();
  const { accessToken, expiresAt, profileId } = accessSession(engine);
  return { accessToken, expiresAt, profileId };
}, { auth: "cookie" });
