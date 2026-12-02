import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  return getEnvironment() === "upper"
    ? "productionproduct"
    : "productsClothingTest";
}

async function goToProductRecommendations(page: Page) {
  const collection = getCollection();

  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

async function firstRowOrSkip(page: Page) {
  const firstRow = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell") })
    .first();
  const hasData = await firstRow
    .waitFor({ state: "visible", timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasData, "No product recommendations exist — skipping test");
  return firstRow;
}

test.describe("Product Recommendations — View Audit Log", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("53[CC] User can click on [...] and View Audit Log btn to open Audit Log", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);
    const rowName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();

    // Click the [...] more options button on the first row
    const moreBtn = firstRow.locator("button").last();
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /view audit log/i })
      .last();
    await expect(menu).toBeVisible({ timeout: 5000 });

    await menu.getByRole("menuitem", { name: /^view audit log$/i }).click();
    await page.waitForTimeout(800);

    // VIEW MORE LOGS button confirms the Audit Log modal opened
    await expect(
      page.getByRole("button", { name: /view more.*logs/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Modal title contains the row name
    await expect(page.getByText(rowName).first()).toBeVisible({
      timeout: 5000,
    });

    // Audit Events badge is visible
    await expect(page.getByText(/audit events?/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("54[CC] User can view Audit Log popup with all expected elements", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);
    const rowName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();

    // Open the Audit Log modal
    const moreBtn = firstRow.locator("button").last();
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /view audit log/i })
      .last();
    await menu.getByRole("menuitem", { name: /^view audit log$/i }).click();
    await page.waitForTimeout(800);

    // Product Recommendation name is shown as the modal title
    await expect(page.getByText(rowName).first()).toBeVisible({
      timeout: 10000,
    });

    // VIEW MORE LOGS button
    await expect(
      page.getByRole("button", { name: /view more.*logs/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Search input
    await expect(
      page.getByRole("textbox").filter({ hasText: "" }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Table column headers (audit log is a grid, rendered outside any role=dialog)
    const headers = page.getByRole("columnheader");
    await expect(
      headers.filter({ hasText: /^timestamp$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(headers.filter({ hasText: /^id$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(headers.filter({ hasText: /^name$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(headers.filter({ hasText: /^type$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(headers.filter({ hasText: /^action$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(headers.filter({ hasText: /^email$/i }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(headers.filter({ hasText: /^comment$/i }).first()).toBeVisible(
      { timeout: 5000 },
    );

    // Audit Events badge showing count
    await expect(page.getByText(/\d+\s+audit events?/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Pagination controls
    await expect(page.getByRole("combobox").last()).toBeVisible({
      timeout: 5000,
    });
  });
});
