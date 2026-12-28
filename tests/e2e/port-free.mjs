// Before `pnpm test:e2e`: the flows serve the build on the port Kakao Maps
// allows (localhost:3000, playwright.config.ts). A `pnpm dev` already there
// would clash, so say so instead of failing inside Playwright.
import { connect } from "node:net";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);
const socket = connect({ host: "127.0.0.1", port });
socket.once("connect", () => {
  socket.destroy();
  console.error(`포트 ${port}을 다른 서버가 쓰고 있어요. e2e는 빌드 결과를 이 포트에서 직접 띄우니, 개발 서버(pnpm dev)를 끄고 다시 실행해 주세요.`);
  process.exit(1);
});
socket.once("error", () => process.exit(0));
