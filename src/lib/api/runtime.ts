let ready: Promise<void> | undefined;

export const mockMode = process.env.NEXT_PUBLIC_API_MODE !== "real";

export function ensureApiReady() {
  if (typeof window === "undefined") return Promise.resolve();
  if (!mockMode) return Promise.resolve();
  return (ready ??= import("../mock/browser")
    .then(({ startMocking }) => startMocking())
    .catch((error) => {
      ready = undefined;
      throw error;
    }));
}
