import { test, expect } from "../fixtures/auth";
import { chromium } from "@playwright/test";
import * as path from "path";
import * as dotenv from "dotenv";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

// Known translations of "Log Out" label across supported languages
const LOG_OUT_LABEL_TRANSLATIONS = [
  "Log Out", // English
  "Déconnexion", // French
  "Abmelden", // German
  "Cerrar sesión", // Spanish
  "Sair", // Portuguese
  "Disconnetti", // Italian
  "Uitloggen", // Dutch
  "ログアウト", // Japanese
  "登出", // Chinese
];

/** Opens the user menu from /merchandising and returns the Log Out item locator. */
async function openMenuGetLogOutItem(page: any) {
  await page.goto("/merchandising");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  const userIcon = page.locator("header").getByRole("button").last();
  await expect(userIcon).toBeVisible({ timeout: 40000 });
  await userIcon.click();
  await page.waitForTimeout(500);

  for (const label of LOG_OUT_LABEL_TRANSLATIONS) {
    const candidate = page.getByText(label, { exact: true }).first();
    if (await candidate.isVisible({ timeout: 500 }).catch(() => false)) {
      return candidate;
    }
  }
  throw new Error("Log Out menu item not found in any supported language");
}

test.describe("Log Out", () => {
  test.setTimeout(90000);

  // Logout tests invalidate the shared session. Re-authenticate afterwards so
  // any tests that run after this describe block still have a valid auth state.
  test.afterAll(async () => {
    const env = process.env.TEST_ENV || "lower";
    const baseURL =
      env === "upper"
        ? "https://cc.gbiqa.groupbycloud.com"
        : "https://cc.gbiqa-lo.groupbycloud.com";
    const authFile =
      env === "upper"
        ? "./playwright/.auth/auth-upper.json"
        : "./playwright/.auth/auth-lower.json";
    const username =
      (env === "upper"
        ? process.env.UPPER_USERNAME
        : process.env.LOWER_USERNAME) ||
      process.env.TEST_EMAIL ||
      "";
    const password =
      (env === "upper"
        ? process.env.UPPER_PASSWORD
        : process.env.LOWER_PASSWORD) ||
      process.env.TEST_PASSWORD ||
      "";

    if (!username || !password) {
      console.warn(
        "⚠️ No credentials available — skipping post-logout re-auth.",
      );
      return;
    }

    console.log("🔄 Re-authenticating after logout test...");
    const browser = await chromium.launch();
    const page = await browser.newPage();
    try {
      await page.goto(`${baseURL}/login`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      const tenantField = page.locator('input[name="tenant"]');
      await tenantField.waitFor({ state: "visible", timeout: 15000 });
      await tenantField.fill("gbiqa");
      await page.locator('input[type="email"]').first().fill(username);
      await page.locator('button:has-text("Login")').first().click();

      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      const passwordField = page.locator('input[type="password"]').first();
      await passwordField.waitFor({ state: "visible", timeout: 15000 });
      await passwordField.fill(password);
      await page.locator('button:has-text("Continue")').first().click();

      await page.waitForURL("**/merchandising", { timeout: 30000 });
      await page.context().storageState({ path: authFile });
      console.log(`✅ Re-authenticated and saved session to ${authFile}`);
    } catch (e) {
      console.warn(`⚠️ Post-logout re-authentication failed: ${e}`);
    } finally {
      await browser.close();
    }
  });

  test("25 [CC] Validate that the user is able to click on Log Out button", async ({
    page,
  }) => {
    const logOutBtn = await openMenuGetLogOutItem(page);
    await expect(logOutBtn).toBeVisible({ timeout: 10000 });
    await expect(logOutBtn).toBeEnabled();

    const box = await logOutBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);

    await logOutBtn.click();
  });

  test("26[CC] Validate that the user is logged out after click on Log Out button", async ({
    page,
  }) => {
    const logOutBtn = await openMenuGetLogOutItem(page);
    await logOutBtn.click();

    // After logout the app should leave the merchandising area and show a login surface
    await page.waitForLoadState("networkidle");
    await expect(page).not.toHaveURL(/\/merchandising(\/|$)/i, {
      timeout: 20000,
    });

    // The user icon (logged-in indicator) must no longer be visible in the header
    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toHaveCount(0, { timeout: 10000 });
  });
});
