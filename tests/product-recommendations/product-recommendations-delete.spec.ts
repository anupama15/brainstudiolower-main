import { test, expect } from "../fixtures/auth";
import { Locator, Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  // upper productionproduct is at the GCP serving-config quota, so creating test PRs fails there
  return getEnvironment() === "upper"
    ? "productsClothing"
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

/** Data rows of the Product Recommendations ARIA grid (not a <table>). */
function prRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

async function firstRowOrSkip(page: Page) {
  const firstRow = prRows(page).first();
  const hasData = await firstRow
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  test.skip(!hasData, "No product recommendations exist — skipping test");
  return firstRow;
}

async function openDeleteDialog(page: Page, row: Locator) {
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 5000 });
  return dialog;
}

/** Creates a test-owned PR by duplicating the first one (creating from scratch is unreliable). */
async function duplicateFirstPR(page: Page): Promise<string> {
  const prName = `autodel${Date.now()}`;
  const source = await firstRowOrSkip(page);
  const sourceEventType = (
    await source.getByRole("gridcell").nth(4).innerText()
  ).trim();
  await source.hover();
  await page.waitForTimeout(300);
  await source.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /^duplicate$/i }).click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  await page.getByRole("textbox").first().fill(prName);
  // App bug: Duplicate appends "_COPY" to eventType too, which the API rejects — re-pick the real one.
  await page.getByRole("combobox", { name: /event type/i }).click();
  await page
    .getByRole("option", { name: sourceEventType, exact: true })
    .click();
  await page.waitForTimeout(400);

  // App shows no UI error on failure (e.g. GCP serving-config quota), so assert the API response
  const [createResponse] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        /\/collections\/[^/]+\/recommendation/.test(r.url()),
      { timeout: 30000 },
    ),
    page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click(),
  ]);
  expect(
    createResponse.ok(),
    `Create PR API failed: ${await createResponse.text().catch(() => "")}`,
  ).toBe(true);
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await goToProductRecommendations(page);
  return prName;
}

/** Best-effort cleanup if a test-owned PR survived a failed test. */
async function deletePRIfExists(page: Page, name: string) {
  try {
    await goToProductRecommendations(page);
    const row = prRows(page).filter({ hasText: name }).first();
    if ((await row.count()) === 0) return;
    const dialog = await openDeleteDialog(page, row);
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(row).toHaveCount(0, { timeout: 15000 });
  } catch {
    // best-effort
  }
}

test.describe("Product Recommendations — Delete", () => {
  test.setTimeout(90000);

  let createdPR: string | undefined;

  test.beforeEach(async ({ page }) => {
    createdPR = undefined;
    await goToProductRecommendations(page);
  });

  test.afterEach(async ({ page }) => {
    if (createdPR) await deletePRIfExists(page, createdPR);
  });

  test("55[CC] User can click on [...] and Delete btn to delete a Product Recommendation", async ({
    page,
  }) => {
    createdPR = await duplicateFirstPR(page);
    const row = prRows(page).filter({ hasText: createdPR }).first();
    await expect(row).toBeVisible({ timeout: 15000 });

    const dialog = await openDeleteDialog(page, row);
    await expect(dialog).toContainText(createdPR);
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    await expect(prRows(page).filter({ hasText: createdPR })).toHaveCount(0, {
      timeout: 15000,
    });
  });

  test("56[CC] User can see Delete Product Recommendation pop-up window after clicking on Delete btn", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);
    const dialog = await openDeleteDialog(page, firstRow);
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("57[CC] User can see Delete Product Recommendation pop-up with correct content", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);
    const rowName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();

    const dialog = await openDeleteDialog(page, firstRow);
    await expect(
      dialog.getByText(/are you sure you want to delete/i),
    ).toBeVisible({ timeout: 5000 });
    await expect(dialog).toContainText(rowName);
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("58[CC] User can click CANCEL btn to close the Delete pop-up without deleting", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);
    const rowName = (
      await firstRow.getByRole("gridcell").nth(1).innerText()
    ).trim();
    const rowsBefore = await prRows(page).count();

    const dialog = await openDeleteDialog(page, firstRow);
    await dialog.getByRole("button", { name: /^cancel$/i }).click();

    await expect(dialog).toHaveCount(0);
    await expect(prRows(page)).toHaveCount(rowsBefore);
    await expect(
      prRows(page).filter({ hasText: rowName }).first(),
    ).toBeVisible();
  });

  test("59[CC] User can click DELETE btn to delete a Product Recommendation", async ({
    page,
  }) => {
    createdPR = await duplicateFirstPR(page);
    const row = prRows(page).filter({ hasText: createdPR }).first();
    await expect(row).toBeVisible({ timeout: 15000 });

    const dialog = await openDeleteDialog(page, row);
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    await expect(prRows(page).filter({ hasText: createdPR })).toHaveCount(0, {
      timeout: 15000,
    });
  });
});
