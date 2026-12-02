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
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasData, "No product recommendations exist — skipping test");
  return firstRow;
}

test.describe("Product Recommendations — Duplicate", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("51[CC] User can click on [...] and Duplicate btn to duplicate Product Recommendation", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    const originalName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();

    // Click the [...] more options button on the first row
    const moreBtn = firstRow.locator("button").last();
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /duplicate/i })
      .last();
    await expect(menu).toBeVisible({ timeout: 5000 });

    await menu.getByRole("menuitem", { name: /^duplicate$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Duplicate opens the CREATE form pre-filled with the copied data
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/_create/, { timeout: 10000 });

    // Name field is pre-populated with a copy of the original name
    await expect(page.getByRole("textbox").first()).toHaveValue(
      new RegExp(originalName, "i"),
      { timeout: 5000 },
    );
  });

  test("52[CC] Duplicate pre-fills same fields and appends _COPY to the Name", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Capture original row values from the table
    const originalName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();

    const moreBtn = firstRow.locator("button").last();
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /duplicate/i })
      .last();
    await menu.getByRole("menuitem", { name: /^duplicate$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Name must be originalName + _COPY
    await expect(page.getByRole("textbox").first()).toHaveValue(
      `${originalName}_COPY`,
      { timeout: 5000 },
    );

    // Model is pre-selected — a radio button is checked
    await expect(
      page.locator('input[type="radio"]:checked').first(),
    ).toBeVisible({ timeout: 5000 });

    // Event Type section is visible
    await expect(page.getByText(/select an event type/i).first()).toBeVisible({
      timeout: 5000,
    });
  });
});
