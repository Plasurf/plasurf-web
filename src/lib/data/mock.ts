import type { MockEngine } from "../mock/engine";
import { dataFunctionNames, readPanelFailuresFrom, runData } from "./run";

// Mock binding for data clients not yet moved to the member API: calls the
// in-browser store directly (no HTTP), with a little latency and copied
// results like a network round trip. The Mock panel sets the latency and
// which calls fail (store settings).

async function engine() {
  const { mockEngine } = await import("../mock/instance");
  return mockEngine();
}

// While the mock store answers (directly or behind the fake API), the Mock
// panel's failures apply to every data function.
readPanelFailuresFrom(async () => (await engine()).settings());

export async function runMock<T>(run: (store: MockEngine) => T | Promise<T>, name?: string): Promise<T> {
  const call = async () => {
    const store = await engine();
    await new Promise((resolve) => setTimeout(resolve, store.settings().latency));
    return structuredClone(await run(store));
  };
  return name ? runData(name, call) : call();
}

/**
 * Declare a client's mock implementation: each method gets the store first,
 * and runs through runMock under the name "area.method".
 */
export function mockClient<C extends Record<string, (...args: never[]) => Promise<unknown>>>(
  area: string,
  implementation: { [K in keyof C]: (store: MockEngine, ...args: Parameters<C[K]>) => Awaited<ReturnType<C[K]>> | Promise<Awaited<ReturnType<C[K]>>> },
): C {
  for (const method of Object.keys(implementation)) dataFunctionNames.push(`${area}.${method}`);
  return Object.fromEntries(
    Object.entries(implementation).map(([method, run]) => [
      method,
      (...args: unknown[]) => runMock((store) => (run as (store: MockEngine, ...rest: unknown[]) => unknown)(store, ...args), `${area}.${method}`),
    ]),
  ) as unknown as C;
}
