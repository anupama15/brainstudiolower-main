import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

// productsClothingTest (lower) only holds a Recently Viewed model, whose Delete is disabled.
const RECS_MODEL_COLLECTION: Record<string, string> = {
  lower: "productsClothing",
  upper: "productsClothing",
};

function getRecsModelCollection(): string {
  return RECS_MODEL_COLLECTION[getEnvironment()] ?? "productsClothing";
}

async function goToModelManagement(page: Page) {
  const collection = getRecsModelCollection();
  await page.goto(`/merchandising/recsModel/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

// The list renders as a grid (not a <table>); data rows contain a "More options" button.
// Prefers a deletable model; upper productionproduct only has Recently Viewed (Delete disabled).
async function firstModelRow(page: Page) {
  const rows = page
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: /more options/i }) });
  await rows.first().waitFor({ state: "visible", timeout: 30000 });
  const deletable = rows.filter({ hasNotText: /recently viewed/i });
  return (await deletable.count()) > 0 ? deletable.first() : rows.first();
}

/** Opens the three-dots (more) menu on the first model row. */
async function openRowMenu(page: Page) {
  const firstRow = await firstModelRow(page);
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button", { name: /more options/i }).click();
  await page.waitForTimeout(300);
}

// ─── Delete tests ─────────────────────────────────────────────────────────────

test.describe("Model Management — Delete", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToModelManagement(page);
  });

  test("MM-D-01: Three-dots menu is accessible on a model row", async ({
    page,
  }) => {
    const firstRow = await firstModelRow(page);
    await expect(firstRow).toBeVisible({ timeout: 15000 });
    await firstRow.hover();
    await expect(
      firstRow.getByRole("button", { name: /more options/i }),
    ).toBeVisible({ timeout: 5000 });
  });

  test("MM-D-02: Three-dots menu contains a Delete option", async ({
    page,
  }) => {
    await openRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /delete/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("MM-D-03: Clicking Delete opens a confirmation dialog", async ({
    page,
  }) => {
    await openRowMenu(page);
    const deleteItem = page.getByRole("menuitem", { name: /delete/i }).first();
    const isDisabled = await deleteItem
      .evaluate((el) => el.getAttribute("aria-disabled") === "true")
      .catch(() => false);
    test.skip(
      isDisabled,
      "Delete disabled — no deletable model in this environment",
    );
    await deleteItem.click();
    await page.waitForTimeout(300);
    await expect(page.getByRole("dialog").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("MM-D-04: Delete dialog contains a Cancel button", async ({ page }) => {
    await openRowMenu(page);
    const deleteItem = page.getByRole("menuitem", { name: /delete/i }).first();
    const isDisabled = await deleteItem
      .evaluate((el) => el.getAttribute("aria-disabled") === "true")
      .catch(() => false);
    test.skip(
      isDisabled,
      "Delete disabled — no deletable model in this environment",
    );
    await deleteItem.click();
    await page.waitForTimeout(300);
    await expect(
      page.getByRole("button", { name: /cancel/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("MM-D-05: Cancelling the delete dialog dismisses it without deleting", async ({
    page,
  }) => {
    const firstRow = await firstModelRow(page);
    // read before opening the menu: the open MUI menu hides the grid from role queries
    const modelId = (await firstRow.innerText()).split("\n")[0].trim();
    await openRowMenu(page);
    const deleteItem = page.getByRole("menuitem", { name: /delete/i }).first();
    const isDisabled = await deleteItem
      .evaluate((el) => el.getAttribute("aria-disabled") === "true")
      .catch(() => false);
    test.skip(
      isDisabled,
      "Delete disabled — no deletable model in this environment",
    );
    await deleteItem.click();
    await page.waitForTimeout(300);

    await page
      .getByRole("button", { name: /cancel/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("row").filter({ hasText: modelId }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("MM-D-06: Delete dialog contains a confirm/delete button", async ({
    page,
  }) => {
    await openRowMenu(page);
    const deleteItem = page.getByRole("menuitem", { name: /delete/i }).first();
    const isDisabled = await deleteItem
      .evaluate((el) => el.getAttribute("aria-disabled") === "true")
      .catch(() => false);
    test.skip(
      isDisabled,
      "Delete disabled — no deletable model in this environment",
    );
    await deleteItem.click();
    await page.waitForTimeout(300);
    await expect(
      page.getByRole("button", { name: /delete|confirm|proceed/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });
});
