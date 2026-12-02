import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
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

function visibleDeleteButton(page: Page) {
  return page.locator("button:visible").filter({ hasText: /^delete$/i });
}

/** Creates a test-owned PR by duplicating the first one (creating from scratch is unreliable). */
async function duplicateFirstPR(page: Page): Promise<string> {
  const prName = `autocb${Date.now()}`;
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
    await row.hover();
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(row).toHaveCount(0, { timeout: 15000 });
  } catch {
    // best-effort
  }
}

test.describe("Product Recommendations — Checkboxes", () => {
  test.setTimeout(90000);

  let createdPR: string | undefined;

  test.beforeEach(async ({ page }) => {
    createdPR = undefined;
    await goToProductRecommendations(page);
  });

  test.afterEach(async ({ page }) => {
    if (createdPR) await deletePRIfExists(page, createdPR);
  });

  test("40 User can see checkboxes at the left for each and every Product Recommendation line", async ({
    page,
  }) => {
    await firstRowOrSkip(page);

    const rows = prRows(page);
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    for (let i = 0; i < rowCount; i++) {
      await expect(
        rows.nth(i).getByRole("gridcell").first().getByRole("checkbox"),
      ).toBeVisible({ timeout: 5000 });
    }
  });

  test("41 User can select a line via clicking on a checkbox", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    const checkbox = firstRow.getByRole("checkbox");
    await expect(checkbox).not.toBeChecked({ timeout: 5000 });

    await checkbox.click();

    await expect(checkbox).toBeChecked({ timeout: 5000 });
  });

  test("42 User can see DELETE btn after selecting one or more checkboxes", async ({
    page,
  }) => {
    const firstRow = await firstRowOrSkip(page);

    await expect(visibleDeleteButton(page)).toHaveCount(0);

    await firstRow.getByRole("checkbox").click();

    await expect(visibleDeleteButton(page).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("43[CC] User can click on DELETE btn to delete one or more selected checkboxes", async ({
    page,
  }) => {
    createdPR = await duplicateFirstPR(page);
    const targetRow = prRows(page).filter({ hasText: createdPR }).first();
    await expect(targetRow).toBeVisible({ timeout: 15000 });

    await targetRow.getByRole("checkbox").click();
    await visibleDeleteButton(page).first().click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    await expect(prRows(page).filter({ hasText: createdPR })).toHaveCount(0, {
      timeout: 15000,
    });
  });
});
