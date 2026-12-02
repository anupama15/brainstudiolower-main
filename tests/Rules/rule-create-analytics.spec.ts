import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const ANALYTICS_COLLECTION = "productsClothing";
const ANALYTICS_AREA = "Production";

async function ensureRevenueCtrColumnsVisible(page: Page) {
  const customizeBtn = page
    .locator("button")
    .filter({ hasText: /customize view/i })
    .first();
  await customizeBtn.waitFor({ state: "visible", timeout: 10000 });
  await customizeBtn.click();
  await page.waitForTimeout(500);

  const drawer = page.getByRole("dialog").first();
  await drawer.waitFor({ state: "visible", timeout: 5000 });

  let changed = false;
  for (const columnLabel of ["Revenue ($)", "CTR"]) {
    const label = drawer
      .locator("label")
      .filter({ hasText: columnLabel })
      .first();
    await label.waitFor({ state: "visible", timeout: 5000 });

    const isChecked = await label
      .locator('input[type="checkbox"]')
      .first()
      .isChecked({ timeout: 3000 })
      .catch(() => false);

    if (!isChecked) {
      await label.click();
      await page.waitForTimeout(300);
      changed = true;
    }
  }

  if (changed) {
    const applyBtn = drawer.getByRole("button", { name: /^apply$/i }).first();
    await applyBtn.waitFor({ state: "visible", timeout: 5000 });
    await applyBtn.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
  } else {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }
}

test.describe("Rule Analytics", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    const { collection, area } = getTestTarget();
    await page.goto(`/merchandising/rules/${collection}/${area}`);
    await page.waitForLoadState("networkidle");
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 30000 })
      .catch(() => {});
  });

  test("292[CC] [SS] [ANALYTICS] Validate that the user is able to see Analytics for the Rule at Analytics tab", async ({
    page,
  }) => {
    // Step 1: Select productsClothing / Production via the area dropdown UI.
    // The area button has accessible name "Area <currentArea>" inside navigation "Area Selection".
    const areaBtn = page
      .getByRole("navigation", { name: /area selection/i })
      .getByRole("button")
      .first();
    await areaBtn.waitFor({ state: "visible", timeout: 10000 });
    await areaBtn.click();
    await page.waitForTimeout(400);

    const productionOption = page
      .getByRole("option", { name: new RegExp(`^${ANALYTICS_AREA}$`, "i") })
      .or(
        page
          .locator('[role="option"], li')
          .filter({ hasText: new RegExp(`^${ANALYTICS_AREA}$`, "i") }),
      )
      .first();
    await productionOption.waitFor({ state: "visible", timeout: 10000 });
    await productionOption.click();
    await page.waitForTimeout(300);

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle");
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Step 2: Wait for rules table
    await page.waitForSelector("text=Rules", { timeout: 15000 });
    await page.waitForLoadState("networkidle");

    // Step 3: Ensure Revenue ($) and CTR columns are visible
    await ensureRevenueCtrColumnsVisible(page);
    await page.waitForTimeout(500);

    // Step 4: Assert Revenue ($) and CTR column headers are in the table
    await expect(
      page
        .locator('th, [role="columnheader"]')
        .filter({ hasText: /revenue/i })
        .first(),
    ).toBeVisible({ timeout: 10000 });

    await expect(
      page
        .locator('th, [role="columnheader"]')
        .filter({ hasText: /^ctr$/i })
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 5: Search for the rule known to have analytics data ("catchall").
    // This avoids pagination issues — the rule may be on page 4-5 of 6.
    const searchInput = page.locator('input[placeholder*="Search" i]').first();
    await searchInput.waitFor({ state: "visible", timeout: 10000 });
    await searchInput.fill("catchall");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);

    // Find a row with a sparkline chart — cell has <svg> AND a digit
    await page
      .locator("table tbody tr")
      .first()
      .waitFor({ state: "visible", timeout: 10000 });

    const rowWithChart = page
      .getByRole("row")
      .filter({
        has: page
          .locator("td")
          .filter({ has: page.locator("svg") })
          .filter({ hasText: /\d/ }),
      })
      .first();

    await expect(rowWithChart).toBeVisible({ timeout: 15000 });

    // Step 6: Click the rule name to open the edit view
    const ruleNameCell = rowWithChart.locator("td").nth(4);
    const ruleName = (await ruleNameCell.textContent())?.trim() ?? "";
    expect(ruleName.length).toBeGreaterThan(0);

    await ruleNameCell.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);

    // Step 7: Confirm the rule edit page opened
    await expect(
      page
        .getByRole("button", { name: /^review$/i })
        .or(page.getByRole("button", { name: /^cancel$/i }))
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 8: Navigate to the Analytics tab
    const analyticsTab = page
      .getByRole("tab", { name: /analytics/i })
      .or(page.locator('[role="tab"]').filter({ hasText: /analytics/i }))
      .first();
    await analyticsTab.waitFor({ state: "visible", timeout: 10000 });
    await analyticsTab.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);

    // Step 9: Assert that charts are visible on the Analytics tab
    await expect(
      page
        .getByRole("tabpanel")
        .filter({ has: page.locator("svg, canvas") })
        .locator("svg, canvas")
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });
});
