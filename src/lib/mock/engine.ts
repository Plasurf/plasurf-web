// The in-browser mock store behind every lib/data client. Each area lives in
// store/<area>.ts; MockEngine is the whole chain.
import { MediaStore } from "./store/media";

export { DEMO_CODE } from "../demo";
export { STORAGE_KEY, consents } from "./store/database";

export class MockEngine extends MediaStore {}
