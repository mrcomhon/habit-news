import { defineConfig } from "@playwright/test";

const PORT = 3100;

/**
 * Uses the Chrome that is already installed (channel "chrome"): no browser downloads.
 * The app runs as a production build with NEWS_SOURCE=sample, so tests do not
 * depend on the network and always see the same news.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    locale: "ru-RU",
    timezoneId: "Asia/Almaty",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "e2e",
      testMatch: /main\.spec\.ts/,
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: "screenshots",
      testMatch: /screenshots\.spec\.ts/,
      // No animations: a frame must never be caught halfway through a transition.
      use: { contextOptions: { reducedMotion: "reduce" } },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { NEWS_SOURCE: "sample", NEXT_TELEMETRY_DISABLED: "1" },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
