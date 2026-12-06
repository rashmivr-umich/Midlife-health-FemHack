import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  outputDir: "../.preflight/phase1-playwright",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3100", headless: true, viewport: { width: 390, height: 844 },
    channel: process.env.HERCIRCLE_PLAYWRIGHT_CHANNEL || undefined,
  },
  webServer: [
    { command: "node tests/mock-services.mjs", port: 4310, reuseExistingServer: false },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3100",
      port: 3100,
      reuseExistingServer: false,
      env: {
        SUPABASE_URL: "http://127.0.0.1:4310",
        SUPABASE_PUBLISHABLE_KEY: "playwright-public",
        HERCIRCLE_API_URL: "http://127.0.0.1:4310",
      },
    },
  ],
});
