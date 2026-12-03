import { setupWorker } from "msw/browser";
import { createMockHandlers } from "./handlers";
import { mockEngine } from "./instance";

const worker = setupWorker(...createMockHandlers(mockEngine));
let started: Promise<void> | undefined;
export function startMocking() {
  return (started ??= worker
    .start({ quiet: true, onUnhandledFrame: "bypass" })
    .then(() => undefined)
    .catch((error) => {
      started = undefined;
      throw error;
    }));
}
