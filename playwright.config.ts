import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/desktop",
  outputDir: "./test-results",
  timeout: 45000,
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:3000",
    headless: true,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
      args: ["--enable-unsafe-swiftshader"],
    },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    { command: "npm run dev:ui -- --host 127.0.0.1 --port 3000", url: "http://127.0.0.1:3000", reuseExistingServer: !process.env.CI },
    { command: "npm run dev:mock", url: "http://127.0.0.1:8787/health", reuseExistingServer: !process.env.CI },
  ],
});
