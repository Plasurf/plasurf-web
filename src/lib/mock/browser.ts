import { setupWorker } from "msw/browser";
import { MockEngine } from "./engine";
import { createMockHandlers } from "./handlers";

let engine: MockEngine | undefined;
const worker = setupWorker(
  ...createMockHandlers(() => (engine ??= new MockEngine(window.localStorage))),
);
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
