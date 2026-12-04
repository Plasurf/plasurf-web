import type { MockEngine } from "../../mock/engine";
import type { paths } from "../schema";

// The fake server's route table. A route names an OpenAPI path and method;
// its handler's input and answer are typed from that operation, so a handler
// that drifts from the contract fails the type check.

type Method = "get" | "post" | "put" | "patch" | "delete";
type Operation<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>;
type Json<R> = R extends { content: { "application/json": infer B } } ? B : never;
type Responses<O> = O extends { responses: infer R } ? R : never;

/** What a handler returns: a 200 or 201 JSON body, or nothing for 204. */
type BodyAt<O, S extends number> = S extends keyof Responses<O> ? Json<Responses<O>[S]> : never;
export type SuccessBody<O> =
  [BodyAt<O, 200> | BodyAt<O, 201>] extends [never] ? void : BodyAt<O, 200> | BodyAt<O, 201>;

type PathParams<O> = O extends { parameters: { path: infer X } } ? NonNullable<X> : Record<string, never>;
type RequestBody<O> = O extends { requestBody?: infer B } ? Json<NonNullable<B>> : never;

export type Context<O> = {
  engine: MockEngine;
  params: PathParams<O>;
  query: URLSearchParams;
  headers: Headers;
  body: RequestBody<O>;
};

/** A handler can also answer with a redirect (image downloads). */
export type Redirect = { redirect: string };

/** An answer with a status other than the route's default (e.g. a replayed 200 on a 201 route). */
export type WithStatus<B> = { status: number; body: B; withStatus: true };
export function withStatus<B>(status: number, body: B): WithStatus<B> {
  return { status, body, withStatus: true };
}

type Answer<O> = SuccessBody<O> | Redirect | WithStatus<SuccessBody<O>>;
type Handler<O> = (context: Context<O>) => Answer<O> | Promise<Answer<O>>;

/**
 * How a route knows who is asking: the access token (`bearer`, the default;
 * no token means a guest) or the browser's session cookie (`cookie`: refresh,
 * sign-out, sign-up, OAuth start).
 */
export type RouteAuth = "bearer" | "cookie";

export type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  status: number;
  auth: RouteAuth;
  handler: (context: Context<unknown>) => unknown;
};

export const routes: Route[] = [];

export function route<P extends keyof paths & string, M extends Method>(
  method: M,
  path: P,
  handler: Handler<Operation<P, M>>,
  options: { status?: 200 | 201; auth?: RouteAuth } = {},
) {
  const keys: string[] = [];
  const source = path.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\w+)\}/g, (_match, key: string) => {
    keys.push(key);
    return "([^/]+)";
  });
  routes.push({
    method: method.toUpperCase(),
    pattern: new RegExp(`^${source}$`),
    keys,
    status: options.status ?? 200,
    auth: options.auth ?? "bearer",
    handler: handler as Route["handler"],
  });
}
