import { delay, http, HttpResponse } from "msw";
import { ApiError } from "../api/types";
import type { MockEngine } from "./engine";
import { DataError } from "../data/errors";

const STATUS: Record<DataError["kind"], number> = {
  invalid: 422, unauthenticated: 401, forbidden: 403, notFound: 404, conflict: 409, unavailable: 503,
};

// The same HTTP handlers run in the browser and in transport integration tests.
export function createMockHandlers(
  getEngine: () => MockEngine,
  latency = 80,
  origin = typeof window === "undefined" ? "http://plasurf.test" : window.location.origin,
) {
  return [
    http.all(`${origin}/api/v1/*`, async ({ request }) => {
      await delay(latency);
      try {
        const url = new URL(request.url);
        const contentType = request.headers.get("content-type") ?? "";
        const body = ["GET", "HEAD", "DELETE"].includes(request.method)
          ? undefined
          : contentType.includes("multipart/form-data")
            ? await request.formData()
            : contentType.includes("application/json")
              ? await request.json()
              : undefined;
        const engine = getEngine();
        const result = await engine.request(
          request.method,
          `${url.pathname}${url.search}`,
          body,
        );
        if (
          request.method === "POST" &&
          url.pathname === "/api/v1/auth/kakao/start"
        )
          engine.simulateOAuthRedirect();
        return result === undefined
          ? new HttpResponse(null, { status: 204 })
          : HttpResponse.json(result as Record<string, unknown>);
      } catch (error) {
        if (error instanceof ApiError)
          return HttpResponse.json(
            { code: error.code, message: error.message },
            { status: error.status },
          );
        if (error instanceof DataError)
          return HttpResponse.json(
            { code: error.code, message: error.message },
            { status: STATUS[error.kind] },
          );
        return HttpResponse.json(
          { code: "UNEXPECTED_ERROR", message: "요청을 처리하지 못했어요." },
          { status: 500 },
        );
      }
    }),
    http.post(`${origin}/__plasurf_demo/:action`, async ({ request, params }) => {
      try {
        const engine = getEngine();
        if (params.action === "identity") {
          const { identity } = (await request.json()) as {
            identity: "new" | "existing";
          };
          engine.selectIdentity(identity);
        } else if (params.action === "reset") engine.reset();
        else return new HttpResponse(null, { status: 404 });
        return new HttpResponse(null, { status: 204 });
      } catch (error) {
        return HttpResponse.json(
          { code: "STORAGE_UNAVAILABLE", message: (error as Error).message },
          { status: 503 },
        );
      }
    }),
  ];
}
