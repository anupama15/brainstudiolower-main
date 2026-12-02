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

function dataRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

async function firstRowOrSkip(page: Page) {
  const firstRow = dataRows(page).first();
  const hasData = await firstRow
    .waitFor({ state: "visible", timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasData, "No product recommendations exist — skipping test");
  return firstRow;
}

test.describe("Product Recommendations — Edit Menu", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("44[CC] User can click on [...] and will see popup with buttons: Edit, Duplicate, View Audit Log, Delete", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Click the [...] more options button on the first row
    const moreBtn = firstRow.locator("button").last();
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /edit/i })
      .last();
    await expect(menu).toBeVisible({ timeout: 5000 });

    await expect(menu.getByRole("menuitem", { name: /^edit$/i })).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: /^duplicate$/i }),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: /^view audit log$/i }),
    ).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: /^delete$/i }),
    ).toBeVisible();
  });

  test("45[CC] User can click on [...] and Edit btn to edit existing Product Recommendation", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    const moreBtn = firstRow.locator("button").last();
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(300);

    const menu = page
      .locator('[role="menu"]')
      .filter({ hasText: /edit/i })
      .last();
    await expect(menu).toBeVisible({ timeout: 5000 });

    await menu.getByRole("menuitem", { name: /^edit$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Edit form is open — SAVE button visible and URL contains the record id
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 10000 });
  });

  test("46[CC] User can click on any Name to edit existing Product Recommendation", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    const nameCell = firstRow.getByRole("gridcell").nth(1);
    await expect(nameCell).toBeVisible({ timeout: 5000 });
    await nameCell.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Edit form is open — SAVE button visible and URL contains the record id
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 10000 });
  });

  test("47[CC] User can click on CANCEL btn to close Edit without any confirmation when no changes were made", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Open edit form via name click
    await firstRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Click CANCEL without making any changes
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // No confirmation dialog — goes straight back to the table
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(dataRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page).toHaveURL(/\/merchandising\/productRecommendations\//, {
      timeout: 5000,
    });
  });

  test("48[CC] User can click on CANCEL btn to close Edit when changes were made and confirmation window will appear", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Open edit form via name click
    await firstRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Make a change — append a character to the Name field
    const nameInput = page.getByRole("textbox").first();
    await nameInput.click();
    await nameInput.press("End");
    await nameInput.type("x");
    await page.waitForTimeout(300);

    // Click CANCEL — confirmation dialog should appear
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await expect(dialog.getByText(/you have made some changes/i)).toBeVisible();
    await expect(
      dialog.getByText(/do you want to discard all the changes you have made/i),
    ).toBeVisible();
    await expect(dialog.getByText(/this cannot be reversed/i)).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible();
  });

  test("49[CC] User can click on CANCEL in confirmation window then DISCARD CHANGES and return to Product Recommendation table", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Open edit form via name click
    await firstRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Make a change to trigger the confirmation on cancel
    const nameInput = page.getByRole("textbox").first();
    await nameInput.click();
    await nameInput.press("End");
    await nameInput.type("x");
    await page.waitForTimeout(300);

    // Click CANCEL — confirmation dialog appears
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click DISCARD CHANGES — returns to table without confirmation
    await dialog.getByRole("button", { name: /^discard changes$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(dataRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page).toHaveURL(/\/merchandising\/productRecommendations\//, {
      timeout: 5000,
    });
  });

  test("50[CC] User can click CANCEL in confirmation window to stay on Edit Product Recommendation", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    // Open edit form via name click
    await firstRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Make a change to trigger the confirmation on cancel
    const nameInput = page.getByRole("textbox").first();
    await nameInput.click();
    await nameInput.press("End");
    await nameInput.type("x");
    await page.waitForTimeout(300);

    // Click CANCEL on edit form — confirmation dialog appears
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.locator('[role="dialog"]');
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL inside the dialog — stays on edit form
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await page.waitForTimeout(300);

    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 5000 });
  });
});
