// Display-only prototype configuration, independent of the mock engine.
export const DEMO_CODE = "123456";
import { ensureApiReady, mockMode } from "./api/runtime";

async function control(action: string, body = {}) {
  if (!mockMode) throw new Error("데모 모드에서만 사용할 수 있어요.");
  await ensureApiReady();
  const response = await fetch(`/__plasurf_demo/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("데모 상태를 변경하지 못했어요.");
}
export const demoControls = {
  selectIdentity: (identity: "new" | "existing") =>
    control("identity", { identity }),
  reset: () => control("reset"),
};
