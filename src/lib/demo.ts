import { mockMode } from "./api/runtime";
import { runMock } from "./data/mock";

// Display-only prototype configuration, independent of the mock engine.
export const DEMO_CODE = "123456";

function control(run: Parameters<typeof runMock>[0]) {
  if (!mockMode) throw new Error("데모 모드에서만 사용할 수 있어요.");
  return runMock(run);
}
/** Prototype controls: sign in as a new person, or start the demo over. */
export const demoControls = {
  selectIdentity: (identity: "new" | "existing") => control((store) => store.selectIdentity(identity)),
  reset: () => control((store) => store.reset()),
};
