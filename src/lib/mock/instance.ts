import { MockEngine } from "./engine";

let engine: MockEngine | undefined;

/** The one in-browser mock store, shared by the MSW routes and the data clients. */
export function mockEngine() {
  return (engine ??= new MockEngine(window.localStorage));
}
