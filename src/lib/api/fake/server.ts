import { DataError } from "../../data/errors";
import { mockEngine } from "../../mock/instance";
import { hasUnstorableText } from "./params";
import { routes, type Redirect, type WithStatus } from "./router";
import "./routes";
import { FAKE_STORAGE, receiveUpload } from "./media";
import { checkToken } from "./tokens";
import { openCursor, sealCursors } from "./cursors";

// The fake member API: answers requests in the OpenAPI shape from the mock
// store, in the same JS context as the app (decision 0009). Data clients
// reach it through lib/api/client.ts while NEXT_PUBLIC_API_BASE_URL is unset.

const STATUS_BY_KIND: Record<DataError["kind"], number> = {
  invalid: 400,
  unauthenticated: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  unavailable: 503,
};

/** Errors whose API status the kind alone doesn't say. */
const STATUS_BY_CODE: Record<string, number> = {
  EMAIL_CHALLENGE_RATE_LIMITED: 429,
  LOGIN_RATE_LIMITED: 429,
  MEDIA_UPLOAD_RATE_LIMITED: 429,
};

let requestCount = 0;

const PROFILE_GONE = "이 탭에서 쓰던 프로필이 삭제돼 기본 프로필로 바꿨어요. 내용을 확인하고 다시 시도해 주세요.";

function json(status: number, body: unknown, requestId: string, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "X-Request-Id": requestId, ...extra },
  });
}

/** A response without a body, as a server sends it (Content-Length: 0). */
function empty(status: number, requestId: string) {
  return new Response(null, { status, headers: { "Content-Length": "0", "X-Request-Id": requestId } });
}

function isWithStatus(value: unknown): value is WithStatus<unknown> {
  return typeof value === "object" && value !== null && "withStatus" in value;
}

function isRedirect(value: unknown): value is Redirect {
  return typeof value === "object" && value !== null && "redirect" in value;
}

export async function fakeFetch(request: Request): Promise<Response> {
  const requestId = `req_fake_${++requestCount}`;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const engine = mockEngine();
  // Test hook: the requests this tab sent, newest last (e2e and browser checks count them).
  if (typeof window !== "undefined") {
    const log = ((window as { __plasurfRequests?: string[] }).__plasurfRequests ??= []);
    log.push(`${request.method} ${path}`);
    if (log.length > 500) log.splice(0, log.length - 500);
  }
  await new Promise((resolve) => setTimeout(resolve, engine.settings().latency));
  // One server for every tab: answer from what any tab saved last.
  engine.syncFromStorage();
  if (request.url.startsWith(FAKE_STORAGE)) return receiveUpload(engine, request);

  for (const candidate of routes) {
    if (candidate.method !== request.method) continue;
    const match = candidate.pattern.exec(path);
    if (!match) continue;
    const params = Object.fromEntries(candidate.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])]));
    try {
      const text = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      const body = text ? JSON.parse(text) : undefined;
      // Characters UTF-8 cannot store, in the body or the query: an input error, never cleaned.
      if (hasUnstorableText(body) || hasUnstorableText([...url.searchParams.entries()]))
        return json(400, { code: "VALIDATION_FAILED", message: "저장할 수 없는 문자가 들어 있어요.", requestId }, requestId);
      // Bearer routes: no token is a guest; a token for another or ended session is expired.
      const token = candidate.auth === "bearer" ? checkToken(engine, request.headers.get("Authorization")) : null;
      if (token?.state === "expired")
        return json(401, { code: "ACCESS_TOKEN_EXPIRED", message: "로그인 정보를 새로 받아야 해요.", requestId }, requestId);
      // Public routes too: the token names a profile deleted in another tab.
      if (token?.state === "profileUnavailable")
        return json(409, { code: "PROFILE_UNAVAILABLE", message: PROFILE_GONE, requestId }, requestId);
      // A cursor is good only for the path, query and caller it was issued to.
      const caller = token?.state === "valid" ? token.profileId : token?.state === "none" ? "guest" : "session";
      const query = new URLSearchParams(url.searchParams);
      const sent = url.searchParams.getAll("cursor");
      if (sent.length === 1) query.set("cursor", openCursor(sent[0], path, url.searchParams, caller));
      const context = { engine, params, query, headers: request.headers, body } as never;
      const seal = <T,>(value: T) => sealCursors(value, path, url.searchParams, caller);
      const answer = await (token?.state === "none" ? engine.asGuest(() => candidate.handler(context))
        : token?.state === "valid" ? engine.asProfile(token.profileId, () => candidate.handler(context))
        : candidate.handler(context));
      if (isWithStatus(answer))
        return answer.body === undefined
          ? empty(answer.status, requestId)
          : json(answer.status, seal(answer.body), requestId);
      if (isRedirect(answer))
        return new Response(null, { status: 302, headers: { Location: answer.redirect, "X-Request-Id": requestId } });
      if (answer === undefined) return empty(204, requestId);
      return json(candidate.status, seal(answer), requestId);
    } catch (error) {
      if (error instanceof SyntaxError)
        return json(400, { code: "VALIDATION_FAILED", message: "요청 형식을 확인해 주세요.", requestId }, requestId);
      if (error instanceof DataError)
        return json(STATUS_BY_CODE[error.code] ?? STATUS_BY_KIND[error.kind], { code: error.code, message: error.message, requestId }, requestId,
          error.retryAfterSeconds !== undefined ? { "Retry-After": String(error.retryAfterSeconds) } : {});
      console.error("[fake api]", request.method, path, error);
      return json(500, { code: "INTERNAL_ERROR", message: "요청을 처리하지 못했어요.", requestId }, requestId);
    }
  }
  return json(404, { code: "FAKE_ROUTE_MISSING", message: `가짜 서버에 ${request.method} ${path} 처리가 없어요.`, requestId }, requestId);
}
