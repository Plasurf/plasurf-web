// Where member API requests go: a configured API, or the in-app fake server
// (decision 0009) while NEXT_PUBLIC_API_BASE_URL is unset.

const configuredBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
/** True while the fake server answers instead of a real member API. */
export const usesFakeServer = !configuredBase;
export const API_BASE_URL = configuredBase ?? "https://fake.plasurf.test/api/v1";

/**
 * Sends a request: to the fake server while it answers (API paths and its
 * stand-in object storage), otherwise over the network with the browser's
 * cookies (refresh and sign-up cookies are the API's).
 */
export async function transport(request: Request): Promise<Response> {
  if (usesFakeServer) {
    const { fakeFetch } = await import("./fake/server");
    return fakeFetch(request);
  }
  return fetch(request, { credentials: request.url.startsWith(API_BASE_URL) ? "include" : "omit" });
}
