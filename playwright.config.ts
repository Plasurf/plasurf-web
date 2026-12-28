import { defineConfig, devices } from "@playwright/test";

// Where the built app is served for the flows: http://localhost:3000, an address
// the Kakao Maps key allows, so the home map flows run locally as in CI. Stop
// `pnpm dev` first (tests/e2e/port-free.mjs checks before the run).
const host = process.env.PLAYWRIGHT_HOST ?? "localhost";
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: `http://${host}:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
        // PLAYWRIGHT_CHANNEL=chrome runs the installed Chrome instead of Playwright's own browser.
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      },
    },
  ],
  webServer: {
    command: `pnpm start --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
