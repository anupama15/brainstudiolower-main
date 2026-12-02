import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);

    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput.fill(area);
    await page.waitForTimeout(500);

    await page.getByRole("option", { name: new RegExp(area, "i") }).click();
    await page.waitForLoadState("networkidle");

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle");
  }
}

const CC_CHECKBOX_RULE = `cc-checkbox-rule-${Date.now()}`;
const CC_NON_COPYABLE_RULE = `cc-non-copyable-rule-${Date.now()}`;

// Track rules created this session to avoid duplicate creation across beforeEach calls
const createdRules = new Set<string>();

/** Ensures a rule exists; creates it if missing (once per session). */
async function ensureRuleExists(page: Page, ruleName: string) {
  // Rule names use Date.now() so they're unique per run. If already created
  // this session, return immediately — no search needed.
  if (createdRules.has(ruleName)) return;

  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  await page.click("text=CREATE", { timeout: 10000 });
  await page.waitForSelector(
    'input[placeholder*="Name"], input[name*="name"]',
    { timeout: 10000 },
  );
  await page
    .locator('input[placeholder*="Name"], input[name*="name"]')
    .first()
    .fill(ruleName);
  await page.click('button:has-text("REVIEW")', { timeout: 10000 });
  await page.click('button:has-text("SAVE")', { timeout: 10000 });
  await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
  await page.waitForLoadState("networkidle");
  createdRules.add(ruleName);
  // SAVE may redirect to the rule detail page. Always navigate back to the rules
  // list so subsequent steps (search, row interactions) find the table correctly.
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
}

/**
 * Ensures a rule exists and that its "Copyable to other areas" toggle is OFF.
 * This is used to set up the disabled COPY TO AREA button tests.
 */
async function ensureRuleNotCopyable(page: Page, ruleName: string) {
  await ensureRuleExists(page, ruleName);

  // Reload so the DOM is clean, then find the first VISIBLE search input.
  // On upper env with 100+ rules, STATUS/TAG dropdown internals are pre-rendered
  // and hidden in the DOM — .first() would pick the wrong one. We iterate all
  // matching inputs and take the first that is actually visible.
  await page.reload();
  await page.waitForLoadState("networkidle");

  let searchFilter = page.locator('input[placeholder*="Search" i]').first();
  const allSearchInputs = await page
    .locator('input[placeholder*="Search" i]')
    .all();
  for (const inp of allSearchInputs) {
    if (await inp.isVisible()) {
      searchFilter = inp;
      break;
    }
  }
  await searchFilter.waitFor({ state: "visible", timeout: 10000 });
  await searchFilter.fill(ruleName);
  await page.waitForTimeout(500);

  const row = page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await row.locator("button").last().click();
  await page.waitForTimeout(300);

  const menuItem = page
    .getByRole("menuitem")
    .filter({ hasText: /copyable to other areas/i });
  await menuItem.waitFor({ state: "visible", timeout: 5000 });
  const checkbox = menuItem.locator('input[type="checkbox"]');
  const isChecked = await checkbox.isChecked();
  if (isChecked) {
    // Uncheck it
    await menuItem.click();
    await page.waitForTimeout(400);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await searchFilter.clear();
  await page.waitForTimeout(300);
}

/** Deselects all selected rows, handling checked and indeterminate header checkbox states. */
async function clearRowSelection(page: Page) {
  const headerCheckbox = page.locator("thead").getByRole("checkbox").first();
  const isVisible = await headerCheckbox.isVisible().catch(() => false);
  if (!isVisible) return;

  // Up to 2 clicks: indeterminate → checked → unchecked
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

test.describe("Rule Table — Row Checkboxes", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await ensureRuleExists(page, CC_CHECKBOX_RULE);
  });

  test("166[CC] Validate that the user is able to see checkboxes at the left for each and every Rule line", async ({
    page,
  }) => {
    // Get all data rows (skip the header row at index 0)
    const allRows = page.getByRole("row");
    const rowCount = await allRows.count();

    // There must be at least one data row
    expect(rowCount).toBeGreaterThan(1);

    // Assert every data row has a checkbox on the left
    for (let i = 1; i < rowCount; i++) {
      const rowCheckbox = allRows.nth(i).getByRole("checkbox");
      await expect(rowCheckbox).toBeVisible({ timeout: 3000 });
    }
  });

  test("167[CC] Validate that the user can select a line via clicking on a checkbox", async ({
    page,
  }) => {
    // Use tbody tr to reliably target data rows (not the header row)
    const firstDataRow = page.locator("tbody tr").first();
    await firstDataRow.waitFor({ state: "visible", timeout: 10000 });
    const rowCheckbox = firstDataRow.getByRole("checkbox");

    // Step 1: Assert it is initially unchecked
    await expect(rowCheckbox).not.toBeChecked({ timeout: 3000 });

    // Step 2: Click the checkbox to select the row
    await rowCheckbox.click();
    await page.waitForTimeout(200);

    // Step 3: Assert the checkbox is now checked
    await expect(rowCheckbox).toBeChecked({ timeout: 3000 });

    // Cleanup
    await clearRowSelection(page);
  });

  test('168[CC] Validate that the user is able to see "N selected (of M items)" message after selecting a checkbox(-s)', async ({
    page,
  }) => {
    // Use tbody tr to reliably target only data rows
    const dataRows = page.locator("tbody tr");
    const totalRows = await dataRows.count();
    expect(totalRows).toBeGreaterThan(0);

    // Step 1: Select the first data row and assert "1 selected (of M items)"
    const firstCheckbox = dataRows.first().getByRole("checkbox");
    await firstCheckbox.click();
    await page.waitForTimeout(300);

    const selectedMessage = page.getByText(/1\s+selected.*of\s+\d+\s+items/i);
    await expect(selectedMessage).toBeVisible({ timeout: 5000 });

    // Step 2: If there is a second row, select it and assert "2 selected"
    if (totalRows >= 2) {
      const secondCheckbox = dataRows.nth(1).getByRole("checkbox");
      await secondCheckbox.click();
      await page.waitForTimeout(300);

      const twoSelectedMessage = page.getByText(
        /2\s+selected.*of\s+\d+\s+items/i,
      );
      await expect(twoSelectedMessage).toBeVisible({ timeout: 5000 });
    }

    // Cleanup
    await clearRowSelection(page);
  });

  test("169[CC] Validate that the user is able to see COPY TO AREA btn after selecting checkbox(-s)", async ({
    page,
  }) => {
    // Step 1: Assert COPY TO AREA button is not visible before any selection
    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Select the first data row
    const firstCheckbox = page
      .locator("tbody tr")
      .first()
      .getByRole("checkbox");
    await firstCheckbox.click();
    await page.waitForTimeout(300);

    // Step 3: Assert COPY TO AREA button is now visible
    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });

    // Cleanup
    await clearRowSelection(page);
  });

  test("170[CC] Validate that the user is able to see DELETE btn after selecting checkbox(-s)", async ({
    page,
  }) => {
    // Step 1: Assert DELETE button is not visible before any selection
    const deleteBtn = page.getByRole("button", { name: /^delete$/i });
    await expect(deleteBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Select the first data row
    const firstCheckbox = page
      .locator("tbody tr")
      .first()
      .getByRole("checkbox");
    await firstCheckbox.click();
    await page.waitForTimeout(300);

    // Step 3: Assert DELETE button is now visible
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });

    // Cleanup
    await clearRowSelection(page);
  });

  test('171[CC] Validate that the user is able to see disabled COPY TO AREA btn if "Copyable to other areas" checkbox is not selected', async ({
    page,
  }) => {
    // Step 1: Check the first visible rule on page 1.
    // If "Copyable to other areas" is ON, turn it OFF.
    // Then reload so the UI reflects the updated state before selecting the row.
    // Rule creation is only needed when the table is empty — with 100+ rules
    // on upper env we never need to create one here.
    const firstDataRow = page.locator("tbody tr").first();
    await firstDataRow.waitFor({ state: "visible", timeout: 15000 });

    await firstDataRow.hover();
    await firstDataRow.locator("button").last().click();
    await page.waitForTimeout(300);

    const menuItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    await menuItem.waitFor({ state: "visible", timeout: 5000 });
    const toggleCheckbox = menuItem.locator('input[type="checkbox"]');
    const isChecked = await toggleCheckbox.isChecked();
    if (isChecked) {
      // Turn "Copyable to other areas" OFF
      await menuItem.click();
      await page.waitForTimeout(400);
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Reload so the fresh data is used when evaluating the COPY TO AREA button state
    await page.reload();
    await page.waitForLoadState("networkidle");

    // Step 2: Select the first row's checkbox (toggle is now OFF)
    const firstRowAfterReload = page.locator("tbody tr").first();
    await firstRowAfterReload.waitFor({ state: "visible", timeout: 15000 });
    const rowCheckbox = firstRowAfterReload.getByRole("checkbox");
    await rowCheckbox.click();
    await page.waitForTimeout(300);

    // Step 3: Assert the COPY TO AREA button is visible but disabled
    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(copyToAreaBtn).toBeVisible({ timeout: 5000 });
    await expect(copyToAreaBtn).toBeDisabled({ timeout: 3000 });

    // Cleanup
    await clearRowSelection(page);
  });

  test("172[CC] Validate that the user is able to see \"Only rules marked as 'copyable to other areas' can be copied\" tooltip after hovering on disabled COPY TO AREA btn", async ({
    page,
  }) => {
    // Step 1: Check the first visible rule on page 1.
    // If "Copyable to other areas" is ON, turn it OFF.
    // Reload so fresh data is used when evaluating the COPY TO AREA button state.
    const firstDataRow = page.locator("tbody tr").first();
    await firstDataRow.waitFor({ state: "visible", timeout: 15000 });

    await firstDataRow.hover();
    await firstDataRow.locator("button").last().click();
    await page.waitForTimeout(300);

    const menuItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    await menuItem.waitFor({ state: "visible", timeout: 5000 });
    const toggleCheckbox = menuItem.locator('input[type="checkbox"]');
    const isChecked = await toggleCheckbox.isChecked();
    if (isChecked) {
      await menuItem.click();
      await page.waitForTimeout(400);
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    await page.reload();
    await page.waitForLoadState("networkidle");

    // Step 2: Select the first row's checkbox (toggle is now OFF)
    const firstRowAfterReload = page.locator("tbody tr").first();
    await firstRowAfterReload.waitFor({ state: "visible", timeout: 15000 });
    const rowCheckbox = firstRowAfterReload.getByRole("checkbox");
    await rowCheckbox.click();
    await page.waitForTimeout(300);

    // Step 3: The disabled button is wrapped in a <span> that receives pointer events
    // for the MUI Tooltip. Hover on the wrapper span to trigger the tooltip.
    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await copyToAreaBtn.waitFor({ state: "visible", timeout: 5000 });
    const tooltipWrapper = page
      .locator("span")
      .filter({ has: page.getByRole("button", { name: /copy to area/i }) })
      .first();
    await tooltipWrapper.hover();
    await page.waitForTimeout(800);

    // Step 4: Assert the tooltip popup is visible with the expected message
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toBeVisible({ timeout: 5000 });
    await expect(tooltip).toHaveText(
      /only rules marked as ['']copyable to other areas[''] can be copied/i,
    );

    // Cleanup
    await clearRowSelection(page);
  });
});
