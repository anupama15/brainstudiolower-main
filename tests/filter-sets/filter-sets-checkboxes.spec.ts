import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Filter Sets list page for the active env's collection. */
async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();

  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** The "select-all" checkbox in the table header (next to the Status column). */
function headerCheckbox(page: Page): Locator {
  return page.locator('[role="grid"] input[name="select_all_rows"]').first();
}

/** All row checkboxes in the table body. */
function rowCheckboxes(page: Page): Locator {
  return page.locator('[role="grid"] input[name="select_row"]');
}

/** Currently checked row checkboxes. */
function checkedRowCheckboxes(page: Page): Locator {
  return page.locator('[role="grid"] input[name="select_row"]:checked');
}

/** The "[N] Filter Sets Selected" status text that replaces the counter. */
function selectedText(page: Page): Locator {
  return page.getByText(/^\d+\s+Filter Sets? Selected$/i).first();
}

/** Reads the integer N from "[N] Filter Sets Selected". */
async function readSelectedCount(page: Page): Promise<number> {
  const t =
    (await selectedText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

/** The visible toolbar DELETE button. There can be hidden DELETE entries in
 *  per-row action menus; restrict to visible-only buttons. */
function deleteBtn(page: Page): Locator {
  return page
    .locator("button:visible")
    .filter({ hasText: /^delete$/i })
    .first();
}

/** Skips the current test when the active collection has no Filter Sets. */
async function skipIfNoFilterSets(page: Page) {
  // "No data available" can flash while the grid is still loading, so wait for rows first
  const hasRows = await rowCheckboxes(page)
    .first()
    .waitFor({ state: "attached", timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  if (!hasRows) {
    test.skip(true, "No filter sets exist on the active collection");
  }
}

test.describe("Filter Sets Checkboxes", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToFilterSets(page);
  });

  test("14.Validate that all Filter Sets at current page can be selected/deselected after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const header = headerCheckbox(page);
    await expect(header).toBeVisible({ timeout: 15000 });

    // Wait for the grid to finish rendering rows so `total` is stable
    let total = 0;
    await expect
      .poll(
        async () => {
          const prev = total;
          total = await rowCheckboxes(page).count();
          return total > 0 && total === prev;
        },
        { timeout: 15000, intervals: [500] },
      )
      .toBe(true);

    // Initial: nothing selected
    await expect(checkedRowCheckboxes(page)).toHaveCount(0);

    // Click header → every visible row gets selected
    await header.click();
    await expect(header).toBeChecked();
    await expect(checkedRowCheckboxes(page)).toHaveCount(total);

    // Click again → every visible row gets deselected
    await header.click();
    await expect(header).not.toBeChecked();
    await expect(checkedRowCheckboxes(page)).toHaveCount(0);
  });

  test("15.Validate that [n] Filter Sets Selected text appears after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const total = await rowCheckboxes(page).count();
    expect(total).toBeGreaterThan(0);

    // No "Selected" text before clicking the header checkbox
    await expect(selectedText(page)).toHaveCount(0);

    await headerCheckbox(page).click();
    await page.waitForTimeout(800);

    // "[N] Filter Sets Selected" appears with N == number of visible rows
    await expect(selectedText(page)).toBeVisible({ timeout: 5000 });
    expect(await readSelectedCount(page)).toBe(total);
  });

  test("16.Validate that DELETE btn appears after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    // Before: no visible DELETE button (toolbar shows FILTERS instead)
    expect(
      await page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .count(),
    ).toBe(0);

    await headerCheckbox(page).click();
    await page.waitForTimeout(800);

    // The DELETE button appears in the toolbar. NOTE: the button may be
    // disabled if any selected filter set has "In use" status; we only assert
    // that it APPEARS (becomes visible), per the test wording.
    await expect(deleteBtn(page)).toBeVisible({ timeout: 5000 });
  });

  test("18.Validate that the user can select/deselect checkboxes one by one via clicking on the it", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const rows = rowCheckboxes(page);
    expect(await rows.count()).toBeGreaterThanOrEqual(2);

    // Click 1st row → 1 selected
    await rows.nth(0).click();
    await page.waitForTimeout(500);
    expect(await checkedRowCheckboxes(page).count()).toBe(1);

    // Click 2nd row → 2 selected
    await rows.nth(1).click();
    await page.waitForTimeout(500);
    expect(await checkedRowCheckboxes(page).count()).toBe(2);

    // Click 1st row again → 1 selected (1st deselected)
    await rows.nth(0).click();
    await page.waitForTimeout(500);
    expect(await checkedRowCheckboxes(page).count()).toBe(1);

    // Click 2nd row again → 0 selected (2nd deselected)
    await rows.nth(1).click();
    await page.waitForTimeout(500);
    expect(await checkedRowCheckboxes(page).count()).toBe(0);
  });

  test("19.Validate that [n] Filter Sets Selected text appears after clicking on the checkboxes one by one", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const rows = rowCheckboxes(page);
    expect(await rows.count()).toBeGreaterThanOrEqual(3);

    await rows.nth(0).click();
    await page.waitForTimeout(500);
    await expect(selectedText(page)).toHaveText(/^1 Filter Set Selected$/i, {
      timeout: 5000,
    });

    await rows.nth(1).click();
    await page.waitForTimeout(500);
    await expect(selectedText(page)).toHaveText(/^2 Filter Sets Selected$/i);

    await rows.nth(2).click();
    await page.waitForTimeout(500);
    await expect(selectedText(page)).toHaveText(/^3 Filter Sets Selected$/i);
  });

  test("20.Validate that DELETE btn appears after clicking on the checkboxes one by one (starting from 1st)", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const rows = rowCheckboxes(page);
    expect(await rows.count()).toBeGreaterThan(0);

    // Before: no visible DELETE button
    expect(
      await page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .count(),
    ).toBe(0);

    // After clicking the 1st row checkbox → DELETE appears. NOTE: the button
    // may be disabled if the selected filter set has "In use" status; this
    // test only asserts that it APPEARS (becomes visible).
    await rows.nth(0).click();
    await page.waitForTimeout(500);
    await expect(deleteBtn(page)).toBeVisible({ timeout: 5000 });
  });
});
