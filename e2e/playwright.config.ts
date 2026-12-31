import { defineConfig, devices } from "@playwright/test"

const url = "http://127.0.0.1:4178"

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  outputDir: "../test-results",
  reporter: [["list"]],
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  // `start` builds first, so the flows always run against the current page.
  webServer: { command: "pnpm run start", url, reuseExistingServer: false },
})
