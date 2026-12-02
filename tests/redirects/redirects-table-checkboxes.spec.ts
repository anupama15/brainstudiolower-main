import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_COPYABLE_REDIRECT = "cc-copyable-redirect";
const CC_NON_COPYABLE_REDIRECT = "cc-non-copyable-redirect";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Data rows of the Redirects grid (excludes the header row). */
function redirectRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

function selectAllCheckbox(page: Page) {
  return page.getByRole("checkbox", { name: /select all rows/i }).first();
}

/** Skips the current test when the active collection/area has no Redirects. */
async function skipIfNoRedirects(page: Page) {
  const hasRows = await redirectRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  if (!hasRows) {
    test.skip(true, "No redirects exist on the active collection/area");
  }
}

/** Ensures a redirect with the given name exists; creates it if missing.
 *  Uses the search box to find the redirect (works across paginated results). */
async function ensureRedirectExists(page: Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});

  // Search first so we find the redirect even on page 2+
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const found = redirectRows(page).filter({ hasText: name });
  const alreadyExists = await found
    .first()
    .waitFor({ state: "visible", timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (alreadyExists) return;

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});

  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  const allInputs = await page.locator("input").all();
  const triggerInput = allInputs[2];
  await triggerInput.click();
  await triggerInput.fill(name);
  await triggerInput.press("Enter");
  await page.waitForTimeout(300);

  await page.locator('input[name="url"]').fill(`/${name}.html`);
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Sets the Copyable switch ON for the given redirect.
 *  The Copyable column contains a switch (role=switch) directly in the row — no context menu needed. */
async function ensureRedirectCopyable(page: Page, name: string) {
  await ensureRedirectExists(page, name);
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = redirectRows(page).filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  const copyableSwitch = row.getByRole("switch");
  if (!(await copyableSwitch.isChecked())) {
    await copyableSwitch.click();
    await page.waitForTimeout(500);
  }
  await searchBox.fill("");
  await page.waitForTimeout(500);
}

/** Sets the Copyable switch OFF for the given redirect. */
async function ensureRedirectNotCopyable(page: Page, name: string) {
  await ensureRedirectExists(page, name);
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = redirectRows(page).filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  const copyableSwitch = row.getByRole("switch");
  if (await copyableSwitch.isChecked()) {
    await copyableSwitch.click();
    await page.waitForTimeout(500);
  }
  await searchBox.fill("");
  await page.waitForTimeout(500);
}

/** Deselects all selected rows via the header checkbox (handles indeterminate state). */
async function clearRowSelection(page: Page) {
  const headerCheckbox = selectAllCheckbox(page);
  if (!(await headerCheckbox.isVisible().catch(() => false))) return;
  for (let i = 0; i < 2; i++) {
    const isChecked = await headerCheckbox.isChecked().catch(() => false);
    const isIndeterminate = await headerCheckbox
      .evaluate((el) => (el as HTMLInputElement).indeterminate)
      .catch(() => false);
    if (!isChecked && !isIndeterminate) break;
    await headerCheckbox.click();
    await page.waitForTimeout(200);
  }
}

test.describe("Redirects Table — Select All Checkbox", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
  });

  test("14 Validate that all Redirects at current page can be selected after clicking on the checkbox near Priority column name", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const dataRows = redirectRows(page);
    const rowCount = await dataRows.count();
    expect(rowCount).toBeGreaterThan(0);

    // The header checkbox sits in the header row, next to the "Priority" column header
    const headerCheckbox = selectAllCheckbox(page);
    await expect(headerCheckbox).toBeVisible({ timeout: 5000 });

    // Ensure no rows are pre-selected (click twice if indeterminate/checked)
    for (let i = 0; i < 2; i++) {
      const isChecked = await headerCheckbox.isChecked().catch(() => false);
      const isIndeterminate = await headerCheckbox
        .evaluate((el) => (el as HTMLInputElement).indeterminate)
        .catch(() => false);
      if (!isChecked && !isIndeterminate) break;
      await headerCheckbox.click();
      await page.waitForTimeout(200);
    }

    // Click the header checkbox to select all rows on the current page
    await headerCheckbox.click();
    await page.waitForTimeout(500);

    // Assert every data row on the current page is now checked
    for (let i = 0; i < rowCount; i++) {
      const rowCheckbox = dataRows.nth(i).getByRole("checkbox");
      await expect(rowCheckbox).toBeChecked({ timeout: 3000 });
    }

    // Cleanup — uncheck all
    await headerCheckbox.click();
    await page.waitForTimeout(200);
    // Handle indeterminate state if needed
    const stillChecked = await headerCheckbox.isChecked().catch(() => false);
    const stillIndeterminate = await headerCheckbox
      .evaluate((el) => (el as HTMLInputElement).indeterminate)
      .catch(() => false);
    if (stillChecked || stillIndeterminate) {
      await headerCheckbox.click();
      await page.waitForTimeout(200);
    }
  });

  test("16 Validate that COPY TO AREA btn appears after clicking on the checkbox near Priority column name", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).not.toBeVisible({ timeout: 3000 });

    const headerCheckbox = selectAllCheckbox(page);
    await expect(headerCheckbox).toBeVisible({ timeout: 5000 });
    await headerCheckbox.click();
    await page.waitForTimeout(500);

    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });

    await clearRowSelection(page);
  });

  test('17 Validate that the user is able to see enabled COPY TO AREA btn if "Copyable" checkbox is turned ON for all Redirects', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    await ensureRedirectCopyable(page, CC_COPYABLE_REDIRECT);

    // Use search to locate the redirect regardless of page position
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_COPYABLE_REDIRECT);
    await page.waitForTimeout(800);
    const copyableRow = redirectRows(page)
      .filter({ hasText: CC_COPYABLE_REDIRECT })
      .first();
    await copyableRow.waitFor({ state: "visible", timeout: 10000 });
    await copyableRow.getByRole("checkbox").click();
    await page.waitForTimeout(300);

    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });
    await expect(copyToAreaBtn).toBeEnabled({ timeout: 3000 });

    await clearRowSelection(page);
    await searchBox.fill("");
    await page.waitForTimeout(300);
  });

  test('18 Validate that the user is able to see disabled COPY TO AREA btn if "Copyable" checkbox is turned OFF at least for 1 Redirect', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    await ensureRedirectNotCopyable(page, CC_NON_COPYABLE_REDIRECT);

    // Use search so the non-copyable redirect is visible; select all shown rows
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_NON_COPYABLE_REDIRECT);
    await page.waitForTimeout(800);
    const headerCheckbox = selectAllCheckbox(page);
    await expect(headerCheckbox).toBeVisible({ timeout: 5000 });
    await headerCheckbox.click();
    await page.waitForTimeout(500);

    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });
    await expect(copyToAreaBtn).toBeDisabled({ timeout: 3000 });

    await clearRowSelection(page);
    await searchBox.fill("");
    await page.waitForTimeout(300);
  });

  test("19 Validate that DELETE btn appears after clicking on the checkbox near Priority column name", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const deleteBtn = page.getByRole("button", { name: /delete/i });
    await expect(deleteBtn).not.toBeVisible({ timeout: 3000 });

    const headerCheckbox = selectAllCheckbox(page);
    await expect(headerCheckbox).toBeVisible({ timeout: 5000 });
    await headerCheckbox.click();
    await page.waitForTimeout(500);

    await expect(deleteBtn).toBeVisible({ timeout: 5000 });

    await clearRowSelection(page);
  });

  test("20 Validate that the user can deselect all checkboxes via clicking on the checkbox near Priority column name", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const dataRows = redirectRows(page);
    const rowCount = await dataRows.count();
    expect(rowCount).toBeGreaterThan(0);

    const headerCheckbox = selectAllCheckbox(page);
    await expect(headerCheckbox).toBeVisible({ timeout: 5000 });

    // Select all
    await headerCheckbox.click();
    await page.waitForTimeout(500);
    await expect(dataRows.first().getByRole("checkbox")).toBeChecked({
      timeout: 3000,
    });

    // Deselect all — click the header checkbox again (checked → unchecked)
    await headerCheckbox.click();
    await page.waitForTimeout(500);

    for (let i = 0; i < rowCount; i++) {
      await expect(dataRows.nth(i).getByRole("checkbox")).not.toBeChecked({
        timeout: 3000,
      });
    }

    // COPY TO AREA and DELETE must be gone after deselect
    await expect(
      page.getByRole("button", { name: /copy to area/i }),
    ).not.toBeVisible({ timeout: 3000 });
    await expect(page.getByRole("button", { name: /delete/i })).not.toBeVisible(
      { timeout: 3000 },
    );
  });

  test("21 Validate that the user can select checkboxes one by one via clicking on it and [n] Redirects Selected text appears", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const dataRows = redirectRows(page);
    const rowCount = await dataRows.count();
    expect(rowCount).toBeGreaterThan(0);

    for (let i = 0; i < Math.min(rowCount, 3); i++) {
      const rowCheckbox = dataRows.nth(i).getByRole("checkbox");
      await rowCheckbox.click();
      await page.waitForTimeout(300);

      const n = i + 1;
      // Heading text is e.g. "1 Redirect Selected" or "2 Redirects Selected"
      const selectedMsg = page.getByText(
        new RegExp(`${n}\\s+Redirects?\\s+Selected`, "i"),
      );
      await expect(selectedMsg).toBeVisible({ timeout: 5000 });
    }

    await clearRowSelection(page);
  });

  test('23 Validate that the user is able to see disabled COPY TO AREA btn if "Copyable" checkbox is turned OFF', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    await ensureRedirectNotCopyable(page, CC_NON_COPYABLE_REDIRECT);

    // Search to locate the non-copyable redirect
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_NON_COPYABLE_REDIRECT);
    await page.waitForTimeout(800);
    const nonCopyableRow = redirectRows(page)
      .filter({ hasText: CC_NON_COPYABLE_REDIRECT })
      .first();
    await nonCopyableRow.waitFor({ state: "visible", timeout: 10000 });
    await nonCopyableRow.getByRole("checkbox").click();
    await page.waitForTimeout(300);

    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });
    await expect(copyToAreaBtn).toBeDisabled({ timeout: 3000 });

    await clearRowSelection(page);
    await searchBox.fill("");
    await page.waitForTimeout(300);
  });

  test("24 Validate that DELETE btn appears after clicking on the checkboxes one by one (starting from 1st)", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const deleteBtn = page.getByRole("button", { name: /delete/i });
    await expect(deleteBtn).not.toBeVisible({ timeout: 3000 });

    const firstRowCheckbox = redirectRows(page).first().getByRole("checkbox");
    await firstRowCheckbox.click();
    await page.waitForTimeout(300);

    await expect(deleteBtn).toBeVisible({ timeout: 5000 });

    await clearRowSelection(page);
  });

  test("25 Validate that the user can deselect checkboxes one by one via clicking on the checkbox near redirect Name", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const dataRows = redirectRows(page);
    const rowCount = await dataRows.count();
    expect(rowCount).toBeGreaterThanOrEqual(2);

    // Select first two rows
    await dataRows.nth(0).getByRole("checkbox").click();
    await page.waitForTimeout(200);
    await dataRows.nth(1).getByRole("checkbox").click();
    await page.waitForTimeout(200);

    await expect(dataRows.nth(0).getByRole("checkbox")).toBeChecked({
      timeout: 3000,
    });
    await expect(dataRows.nth(1).getByRole("checkbox")).toBeChecked({
      timeout: 3000,
    });

    // Deselect first row
    await dataRows.nth(0).getByRole("checkbox").click();
    await page.waitForTimeout(200);
    await expect(dataRows.nth(0).getByRole("checkbox")).not.toBeChecked({
      timeout: 3000,
    });
    await expect(dataRows.nth(1).getByRole("checkbox")).toBeChecked({
      timeout: 3000,
    });

    // Deselect second row
    await dataRows.nth(1).getByRole("checkbox").click();
    await page.waitForTimeout(200);
    await expect(dataRows.nth(1).getByRole("checkbox")).not.toBeChecked({
      timeout: 3000,
    });

    // COPY TO AREA and DELETE should no longer be visible
    await expect(
      page.getByRole("button", { name: /copy to area/i }),
    ).not.toBeVisible({ timeout: 3000 });
    await expect(page.getByRole("button", { name: /delete/i })).not.toBeVisible(
      { timeout: 3000 },
    );
  });
});
