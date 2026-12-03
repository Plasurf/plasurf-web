import { runMock } from "./data/mock";

// Display-only prototype configuration, independent of the mock engine.
export const DEMO_CODE = "123456";

/** Prototype controls: sign in as a new person, or start the demo over. */
export const demoControls = {
  selectIdentity: (identity: "new" | "existing") => runMock((store) => store.selectIdentity(identity)),
  reset: () => runMock((store) => store.reset()),
};
