import * as dotenv from "dotenv";
import * as path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
import { chromium, FullConfig } from "@playwright/test";
import * as fs from "fs";

function getEnvConfig(env: string) {
  const configs = {
    lower: {
      baseURL: "https://cc.gbiqa-lo.groupbycloud.com",
      username: process.env.LOWER_USERNAME || process.env.TEST_EMAIL || "",
      password: process.env.LOWER_PASSWORD || process.env.TEST_PASSWORD || "",
      storageStatePath: "./playwright/.auth/auth-lower.json",
      tenant: "gbiqa",
    },
    upper: {
      baseURL: "https://cc.gbiqa.groupbycloud.com",
      username: process.env.UPPER_USERNAME || process.env.TEST_EMAIL || "",
      password: process.env.UPPER_PASSWORD || process.env.TEST_PASSWORD || "",
      storageStatePath: "./playwright/.auth/auth-upper.json",
      tenant: "gbiqa",
    },
  };

  return configs[env as keyof typeof configs] || configs.lower;
}

async function globalSetup(config: FullConfig) {
  const env = process.env.TEST_ENV || "lower";
  const isCI = !!process.env.CI;

  console.log("🌍 Using environment: " + env.toUpperCase());

  const { baseURL, username, password, storageStatePath, tenant } =
    getEnvConfig(env);

  console.log("📍 Base URL: " + baseURL);
  console.log("🔐 Auth file: " + storageStatePath);

  // In CI, always re-authenticate; locally, skip only if file is fresh enough
  const SESSION_MAX_AGE_HOURS = 4;
  if (!isCI && fs.existsSync(storageStatePath)) {
    const fileAgeHours =
      (Date.now() - fs.statSync(storageStatePath).mtimeMs) / (1000 * 60 * 60);
    const ageLabel = fileAgeHours.toFixed(1) + "h old";
    if (fileAgeHours < SESSION_MAX_AGE_HOURS) {
      console.log(
        `✅ Auth file is fresh (${ageLabel}), skipping re-authentication`,
      );
      return;
    }
    console.log(`⚠️ Auth file is stale (${ageLabel}), re-authenticating...`);
  }

  if (isCI) {
    console.log("🔄 Running in CI - forcing fresh authentication");
  }

  // Check if credentials are provided
  if (!username || !password) {
    console.error("❌ Missing credentials!");
    console.error("Username:", username ? "provided" : "MISSING");
    console.error("Password:", password ? "provided" : "MISSING");
    throw new Error("Authentication credentials not provided");
  }

  console.log("🔐 Starting authentication process...");
  console.log("👤 Username:", username);

  const authDir = path.dirname(storageStatePath);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }

  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    console.log("📍 Step 1: Navigating to login page...");
    await page.goto(baseURL + "/login");

    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(3000);

    console.log("📝 Step 2: Filling tenant and email on first page...");

    // Fill tenant field
    const tenantField = page.locator('input[name="tenant"]');
    await tenantField.waitFor({ state: "visible", timeout: 15000 });
    await tenantField.fill(tenant);
    console.log("✅ Tenant filled: " + tenant);
    await page.waitForTimeout(300);

    // Fill email field
    const emailField = page.locator('input[type="email"]').first();
    await emailField.fill(username);
    console.log("✅ Email filled");
    await page.waitForTimeout(300);

    // Click LOGIN button (first page)
    console.log("🚀 Step 3: Clicking LOGIN button...");
    const loginButton = page.locator('button:has-text("Login")').first();
    await loginButton.click();

    // Wait for navigation to password page
    console.log("⏳ Step 4: Waiting for redirect to password page...");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2000);

    console.log("📍 Current URL:", page.url());

    // Fill password on second page
    console.log("🔑 Step 5: Filling password on second page...");
    const passwordField = page.locator('input[type="password"]').first();
    await passwordField.waitFor({ state: "visible", timeout: 10000 });
    await passwordField.fill(password);
    console.log("✅ Password filled");
    await page.waitForTimeout(300);

    // Click CONTINUE button (second page)
    console.log("🚀 Step 6: Clicking CONTINUE button...");
    const continueButton = page.locator('button:has-text("Continue")').first();
    await continueButton.click();

    console.log("⏳ Step 7: Waiting for navigation to merchandising page...");
    await page.waitForURL("**/merchandising", { timeout: 15000 });

    console.log("✅ Successfully authenticated!");
    console.log("📍 Final URL:", page.url());
    console.log("💾 Saving authentication state to: " + storageStatePath);

    await page.context().storageState({ path: storageStatePath });

    console.log("✅ Authentication state saved successfully");
  } catch (error) {
    console.error("❌ Authentication failed:", error);
    console.error("📍 Final URL:", page.url());

    const screenshotPath = `auth-error-${env}.png`;
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.error("📸 Screenshot saved to: " + screenshotPath);

    const html = await page.content();
    const htmlPath = `auth-error-${env}.html`;
    fs.writeFileSync(htmlPath, html);
    console.error("📄 HTML saved to: " + htmlPath);

    throw error;
  } finally {
    await browser.close();
  }
}

export default globalSetup;
