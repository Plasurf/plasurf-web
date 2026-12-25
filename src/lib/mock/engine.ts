// The in-browser mock store behind the fake member API (lib/api/fake). Each
// area lives in store/<area>.ts and answers in the API's types; store/dev.ts
// adds the Mock panel's scenarios. MockEngine is the whole chain.
import { DevStore } from "./store/dev";

export { DEMO_CODE } from "./demo-code";
export { STORAGE_KEY, consents } from "./store/database";

export type { DevSnapshot } from "./store/dev";
export type { FailureKind } from "./store/database";

export class MockEngine extends DevStore {}
