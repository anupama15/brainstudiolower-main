import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

/** Navigates to the Tag Management page. */
async function goToTagManagement(page: Page) {
  await page.goto("/merchandising/tags");
  await page.waitForLoadState("networkidle").catch(() => {});
  const grid = page.getByRole("grid").first();
  // Lower sometimes hangs on the app's "Loading.." spinner; one reload recovers it.
  if (
    !(await grid
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false))
  ) {
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await grid.waitFor({ state: "visible", timeout: 30000 });
  }
  await page.waitForTimeout(1000);
}

/** Data rows of the Tags grid (excludes the header row). */
function tagRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Opens the Edit Tag page by clicking the Name cell of the first row. */
async function openEditByNameClick(page: Page) {
  const firstRow = tagRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  await firstRow.getByRole("gridcell").nth(1).click();
  await page.waitForURL(/[?&]id=/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

/** Opens the Edit Tag page via the row "..." menu → Edit. */
async function openEditByMenu(page: Page) {
  const firstRow = tagRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button", { name: /more options/i }).click();
  await page.waitForTimeout(500);
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForURL(/[?&]id=/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

test.describe("Tag Management — Edit", () => {
  test.setTimeout(60000);

  test("42.Validate that the user is able to click on tag Name to open the Edit Tag page", async ({
    page,
  }) => {
    await goToTagManagement(page);
    await openEditByNameClick(page);

    await expect(page).toHaveURL(/[?&]id=/);
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test('43.Validate that the user is able to click on "..." -> Edit to open the Edit Tag page', async ({
    page,
  }) => {
    await goToTagManagement(page);
    await openEditByMenu(page);

    await expect(page).toHaveURL(/[?&]id=/);
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("44.Validate that the user is able to see list of fields after going to Merchandising -> Tag Management -> Edit page", async ({
    page,
  }) => {
    await goToTagManagement(page);
    await openEditByNameClick(page);

    // 1. Edit Tag header
    await expect(page.getByText(/^edit tag$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();

    // 3. SAVE button
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible();

    // 4. Name input with "Name (required)*" mask and filled with tagName
    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toBeVisible();
    await expect(nameInput).not.toHaveValue("");
    const nameLabel = page
      .locator("label")
      .filter({ hasText: /name/i })
      .first();
    await expect(nameLabel).toBeVisible();
  });

  test("48.Validate that the user is able to click on DISCARD CHANGES btn in confirmation modal window and 1. Edit page closed 2. The user is redirected to Tag Management main page", async ({
    page,
  }) => {
    await goToTagManagement(page);
    await openEditByNameClick(page);

    // Make the form dirty
    const nameInput = page.locator('input[name="name"]');
    const orig = await nameInput.inputValue();
    await nameInput.fill(orig + "x");
    await page.waitForTimeout(500);

    // Click CANCEL → confirmation modal appears
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible();

    // Click DISCARD CHANGES
    await dialog.getByRole("button", { name: /^discard changes$/i }).click();
    await page.waitForTimeout(1500);

    // Edit page closed, redirected back to Tag Management list (no ?id= in URL)
    await page.waitForURL((u) => !/[?&]id=/.test(u.toString()), {
      timeout: 10000,
    });
    await expect(page.getByRole("grid").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('49.Validate that the user can open existing Tag, do not make any changes, click on SAVE button — Task "Update tag" completed!', async ({
    page,
  }) => {
    await goToTagManagement(page);
    await openEditByNameClick(page);

    // Click SAVE without making any changes
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForTimeout(2000);

    // Success toast: 'Update tag "<name>" completed!'
    await expect(page.getByText(/update tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });
  });
});
