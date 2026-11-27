import { defineConfig, devices } from "@playwright/test"
import { ENV, hasAdmin } from "./config/env"

const ADMIN_STATE = ".auth/admin.json"

export default defineConfig({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // one retry absorbs dev-server hiccups; a test that passes only on retry is reported as "flaky"
  retries: process.env.CI ? 2 : 1,
  // ponytail: 2 workers. `next dev` renders every request from scratch, and on a busy laptop a third
  // parallel browser makes add-to-bag take over a minute. Raise it when testing a production build.
  workers: Number(process.env.E2E_WORKERS) || 2,
  timeout: 150_000,
  expect: {
    timeout: 15_000,
    // visual tests: tolerate anti-aliasing noise, fail on real layout or colour changes
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled", caret: "hide" },
  },
  // baselines are per project and per OS (fonts render differently on macOS and Linux)
  snapshotPathTemplate: "{testDir}/visual/__screenshots__/{projectName}-{platform}/{arg}{ext}",
  outputDir: "reports/artifacts",
  reporter: [["list"], ["html", { open: "never", outputFolder: "reports/html" }], ["json", { outputFile: "reports/results.json" }]],
  use: {
    baseURL: ENV.storefront,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
  },
  projects: [
    {
      name: "desktop",
      testIgnore: [/mobile\//, /admin\//],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // phone layout + the core buy flow at 390px (CLAUDE.md: "check 390px width")
      name: "phone",
      testMatch: [/mobile\//, /checkout\/cod\.spec\.ts/, /a11y\//, /visual\//],
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    ...(hasAdmin()
      ? [
          { name: "admin-setup", testMatch: /admin\/auth\.setup\.ts/, use: { baseURL: ENV.backend } },
          {
            name: "admin",
            testMatch: /admin\/.*\.spec\.ts/,
            // till-safety rings up cash sales, and shop-books checks "today's cash" to the taka: run side by side in two workers, each saw the
            // other's sales in the totals (once +300 and once +150 on a full run). So it runs after every other admin spec has finished.
            testIgnore: /admin\/till-safety\.spec\.ts/,
            dependencies: ["admin-setup"],
            use: { ...devices["Desktop Chrome"], baseURL: ENV.backend, storageState: ADMIN_STATE },
          },
          {
            name: "admin-till-safety",
            testMatch: /admin\/till-safety\.spec\.ts/,
            dependencies: ["admin"],
            use: { ...devices["Desktop Chrome"], baseURL: ENV.backend, storageState: ADMIN_STATE },
          },
        ]
      : []),
  ],
})
