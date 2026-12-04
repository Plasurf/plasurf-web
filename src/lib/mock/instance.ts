import { MockEngine } from "./engine";

declare global {
  interface Window {
    /** The mock store, for browser tests that prepare data (mock mode only). */
    __plasurfStore?: MockEngine;
  }
}

let engine: MockEngine | undefined;

/** The one mock store, shared by the fake member API and the data clients. */
export function mockEngine() {
  if (!engine) {
    engine = new MockEngine(window.localStorage);
    window.__plasurfStore = engine;
  }
  return engine;
}

/** Tests outside a browser point the data clients at their own store. */
export function setMockEngine(next: MockEngine | undefined) {
  engine = next;
}
