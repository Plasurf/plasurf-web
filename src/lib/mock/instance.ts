import { MockEngine } from "./engine";

let engine: MockEngine | undefined;

/** The one mock store, shared by the MSW routes and the data clients. */
export function mockEngine() {
  return (engine ??= new MockEngine(window.localStorage));
}

/** Tests outside a browser point the data clients at their own store. */
export function setMockEngine(next: MockEngine | undefined) {
  engine = next;
}
