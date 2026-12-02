import { test as base } from "@playwright/test";

export const test = base.extend({
  page: async ({ page }, use) => {
    // Detect auth expiry: if the login form appears mid-test (session expired /
    // redirected), fail immediately with a clear message instead of timing out
    // on a missing element.
    await page.addLocatorHandler(
      page.locator('input[name="email"]').first(),
      async () => {
        const url = page.url();
        if (
          url.includes("/login") ||
          url.includes("/u/login") ||
          url.includes("auth0.com") ||
          url.includes("groupbycloud.com/u/")
        ) {
          throw new Error(
            `Authentication session has expired (redirected to login: ${url}). ` +
              `Delete the stale auth file and re-run to force re-authentication:\n` +
              `  TEST_ENV=${process.env.TEST_ENV || "lower"} npx playwright test`,
          );
        }
      },
      { noWaitAfter: true },
    );

    // Auto-dismiss cookie consent banner whenever it blocks an action.
    // Click the LAST accept button first — it belongs to the topmost banner
    // and is not blocked by any overlapping element.
    await page.addLocatorHandler(
      page.locator('[data-testid="cookie-consent-banner"]').first(),
      async () => {
        const btns = page.locator('[data-testid="cookie-consent-accept-btn"]');
        // Topmost banner first (no interception issues)
        const count = await btns.count();
        if (count > 0) {
          await btns.last().click();
          await page.waitForTimeout(300);
        }
        // Dismiss any remaining banners
        if (
          await btns
            .first()
            .isVisible({ timeout: 1000 })
            .catch(() => false)
        ) {
          await btns.first().click();
        }
      },
    );
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await use(page);
  },
});

export { expect } from "@playwright/test";
