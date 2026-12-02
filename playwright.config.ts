import { defineConfig, devices } from "@playwright/test";
import * as fs from "fs";

const testEnv = process.env.TEST_ENV || "lower";
const baseURL =
  testEnv === "upper"
    ? "https://cc.gbiqa.groupbycloud.com"
    : "https://cc.gbiqa-lo.groupbycloud.com";

const authFile =
  testEnv === "upper"
    ? "./playwright/.auth/auth-upper.json"
    : "./playwright/.auth/auth-lower.json";

const storageState = fs.existsSync(authFile) ? authFile : undefined;

console.log(`🌍 Using environment: ${testEnv.toUpperCase()}`);
console.log(`📍 Base URL: ${baseURL}`);
console.log(`🔐 Auth file: ${storageState || "None (will login in tests)"}`);

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 45000,
  expect: {
    timeout: 5000,
  },
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 1,
  reporter: "html",
  globalSetup: "./tests/global-setup.ts", // ← ADD THIS LINE
  use: {
    baseURL,
    trace: "on",
    screenshot: "only-on-failure",
    navigationTimeout: 90000,
    storageState,
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
