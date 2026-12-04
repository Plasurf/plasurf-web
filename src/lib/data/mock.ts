import type { MockEngine } from "../mock/engine";
import { runData } from "./run";

// Direct access to the in-browser mock store, with a little latency and
// copied results like a network round trip. Data clients go through the
// member API (and its fake server) instead; this opens the store at start.

async function engine() {
  const { mockEngine } = await import("../mock/instance");
  return mockEngine();
}

export async function runMock<T>(run: (store: MockEngine) => T | Promise<T>, name?: string): Promise<T> {
  const call = async () => {
    const store = await engine();
    await new Promise((resolve) => setTimeout(resolve, store.settings().latency));
    return structuredClone(await run(store));
  };
  return name ? runData(name, call) : call();
}
