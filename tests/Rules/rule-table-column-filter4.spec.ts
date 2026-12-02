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

/**
 * Ensures the "Created By" column is visible in the table.
 * The column is hidden by default and must be enabled via the "Customize View"
 * drawer (gear icon at the top right of the rules table toolbar).
 * The drawer has a checkbox list and requires clicking APPLY to confirm.
 */
async function ensureCreatedByColumnVisible(page: Page) {
  const createdByHeader = page
    .locator("th")
    .filter({ hasText: /^created by$/i })
    .first();
  // Give the table up to 8 s to render the column (handles cases where it's already
  // configured but hasn't fully rendered yet after page load).
  const alreadyVisible = await createdByHeader
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  if (alreadyVisible) return;

  // Open the "Customize View" drawer
  const customizeBtn = page
    .locator("button")
    .filter({ hasText: /customize view/i })
    .first();
  await customizeBtn.waitFor({ state: "visible", timeout: 10000 });
  await customizeBtn.click();
  await page.waitForTimeout(500);

  // Wait for the drawer (role="dialog") to open
  const panel = page.locator('[role="dialog"]');
  await panel.waitFor({ state: "visible", timeout: 5000 });

  // Find the "Created By" label row
  const createdByLabel = panel
    .locator("label")
    .filter({ hasText: /^created by$/i })
    .first();
  await createdByLabel.waitFor({ state: "visible", timeout: 5000 });

  const checkbox = createdByLabel.locator('input[type="checkbox"]').first();
  const isChecked = await checkbox.isChecked().catch(() => false);

  if (!isChecked) {
    // Column is disabled — enable it and click APPLY to save
    await createdByLabel.click();
    await page.waitForTimeout(300);
    const applyBtn = panel.getByRole("button", { name: /^apply$/i });
    await applyBtn.waitFor({ state: "visible", timeout: 3000 });
    await applyBtn.click();
    await page.waitForTimeout(500);
  } else {
    // Column is already configured — close without re-applying
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // Confirm the column is now visible (allow up to 10 s for table to re-render)
  await createdByHeader.waitFor({ state: "visible", timeout: 10000 });
}

test.describe("Rule Table — Created By column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await ensureCreatedByColumnVisible(page);
  });

  test("106[CC] Validate that the user is able to open/close Created By column filter", async ({
    page,
  }) => {
    // Step 1: Locate the Created By column header and click its filter icon
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });

    const filterIcon = createdByColHeader.locator("button").first();
    await filterIcon.waitFor({ state: "visible", timeout: 10000 });
    await filterIcon.click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Assert the filter panel is open — SELECT ALL button becomes visible
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await expect(selectAllBtn).toBeVisible({ timeout: 5000 });

    // Step 3: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter panel is no longer visible
    await expect(selectAllBtn).not.toBeVisible({ timeout: 5000 });
  });

  test('107[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' Created By persons after opening Created By column filter', async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });

    // Step 3: Click the "SELECT ALL" button
    const selectAllBtn = filterMenu.getByRole("button", {
      name: /select all/i,
    });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes inside the filter panel are checked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('108[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 person after opening Created By column filter', async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Assert CLEAR button is enabled and click it
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).not.toBeDisabled({ timeout: 3000 });
    await clearBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes are now unchecked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).not.toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("109[CC] Validate that the user is able to search Created By person after adding searched value to Search line", async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu and find the search input
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });

    const searchInput = filterMenu
      .locator('input[type="text"], input[placeholder*="search" i]')
      .first();
    await searchInput.waitFor({ state: "visible", timeout: 5000 });

    // Step 3: Get the first option text to derive a search value
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    const firstOptionText = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Use first character of the first option as search value
    const searchValue = firstOptionText.substring(0, 1);
    await searchInput.fill(searchValue);
    await page.waitForTimeout(400);

    // Step 4: Assert filtered options are shown
    const filteredCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const filteredCount = await filteredCheckboxes.count();
    expect(filteredCount).toBeGreaterThan(0);

    // Step 5: Clear search and assert all options return
    await searchInput.clear();
    await page.waitForTimeout(300);
    const allCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const allCount = await allCheckboxes.count();
    expect(allCount).toBeGreaterThanOrEqual(filteredCount);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("110[CC] Validate that the user can select any Created By person by clicking on checkbox/text for any value after opening Created By column filter", async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu and select first option via checkbox
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Click checkbox to select
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Assert the checkbox is now checked
    await expect(firstCheckbox).toBeChecked({ timeout: 3000 });

    // Step 4: Click again to deselect and verify it's unchecked
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await expect(firstCheckbox).not.toBeChecked({ timeout: 3000 });

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("111[CC] Validate that the user is able to see filled value at Created By column (icon has to be colored + after clicking on that icon the user should be able to see selected values)", async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = createdByColHeader.locator("button").first();
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter icon is "colored"/active.
    // Created By has no toolbar button — active state is shown via a filter chip
    // with text like "Created By: email@example.com".
    const createdByChip = page
      .locator('[role="button"]')
      .filter({ hasText: /^created by:/i })
      .first();
    await expect(createdByChip).toBeVisible({ timeout: 5000 });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 5: Click the filter icon again to re-open and verify selected value is still shown
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);
    await expect(firstCheckbox).toBeChecked({ timeout: 3000 });

    // Cleanup
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("112[CC] Validate that Created By: [CreatedByPersonEmail] text appears at Filters: section after selecting any Created By Person Email", async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Scope to the visible filter menu and get the first option's text (email)
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the person email/name from the li ancestor of the checkbox
    const personEmail = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert "Created By: [email]" chip is visible in the Filters section
    if (personEmail) {
      await expect(
        page.getByText(new RegExp(`created by[:\\s]+${personEmail}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: any "Created By:" chip appeared
      const createdByChip = page
        .locator('[role="button"]')
        .filter({ hasText: /^created by:/i })
        .first();
      await expect(createdByChip).toBeVisible({ timeout: 5000 });
    }

    // Cleanup
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('113[CC] Validate that "CLEAR" btn appears if the user selects any CreatedByPersonEmail from Created By column filter', async ({
    page,
  }) => {
    // Step 1: Open the Created By column filter
    const createdByColHeader = page
      .locator("th")
      .filter({ hasText: /^created by$/i })
      .first();
    await createdByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await createdByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 2: Assert CLEAR button is disabled (visible but not interactive) before selecting anything
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).toBeDisabled({ timeout: 3000 });

    // Step 3: Scope to the visible filter menu and select first option via checkbox
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert CLEAR button is now enabled
    await expect(clearBtn).not.toBeDisabled({ timeout: 5000 });

    // Cleanup: click CLEAR and close
    await clearBtn.click();
    await page.keyboard.press("Escape");
  });
});

test.describe("Rule Table — A/B Test column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  // Helper: open the A/B Test column filter and return the filter menu locator
  // The A/B Test filter has a single option "Show A/B test" — no SELECT ALL button.
  // The menu container is scoped by the presence of the "Show A/B test" label text.
  async function openABTestFilter(page: Page) {
    const abTestColHeader = page
      .locator("th")
      .filter({ hasText: /^a\/b test$/i })
      .first();
    await abTestColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = abTestColHeader.locator("button").first();
    await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    // The filter dropdown is a [role="menu"] containing the "Show A/B test" item
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByText(/show a\/b test/i) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });
    return { filterMenu, filterIconBtn, abTestColHeader };
  }

  test("114[CC] Validate that the user is able to open/close A/B Test column filter", async ({
    page,
  }) => {
    // Step 1: Click the A/B Test column filter icon — panel opens
    const { filterMenu } = await openABTestFilter(page);

    // Step 2: Assert the filter panel is open — "Show A/B test" option is visible
    const showABTestText = filterMenu.getByText(/show a\/b test/i).first();
    await expect(showABTestText).toBeVisible({ timeout: 5000 });

    // Step 3: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter panel is no longer visible
    await expect(filterMenu).not.toBeVisible({ timeout: 5000 });
  });

  test("115[CC] Validate that the user can select Show A/B Test value by clicking on checkbox/text after opening A/B Test column filter", async ({
    page,
  }) => {
    // Step 1: Open the A/B Test column filter
    const { filterMenu } = await openABTestFilter(page);

    // Step 2: Find the "Show A/B test" checkbox
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Step 3: Click checkbox to select
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the checkbox is now checked
    await expect(showABTestCheckbox).toBeChecked({ timeout: 3000 });

    // Step 5: Click again to deselect and verify it's unchecked
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await expect(showABTestCheckbox).not.toBeChecked({ timeout: 3000 });

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("116[CC] Validate that the user is able to see filled value for A/B Test column (icon has to be colored + after clicking on that icon the user should be able to see selected value)", async ({
    page,
  }) => {
    // Step 1: Open the A/B Test column filter
    const { filterMenu, filterIconBtn } = await openABTestFilter(page);

    // Step 2: Find and check "Show A/B test" checkbox
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter is active — an "A/B Test" chip appears in the Filters section
    // The A/B Test chip shows just the column name without a colon+value (boolean filter)
    const abTestChip = page
      .locator('[role="button"]')
      .filter({ hasText: /a\/b test/i })
      .first();
    await expect(abTestChip).toBeVisible({ timeout: 5000 });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 5: Click the filter icon again to re-open and verify selected value is still shown
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);
    await expect(showABTestCheckbox).toBeChecked({ timeout: 3000 });

    // Cleanup: close and clear the chip
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test("117[CC] Validate that A/B Test editable chip appears at Filters: section after selecting A/B Test column filter", async ({
    page,
  }) => {
    // Step 1: Open the A/B Test column filter
    const { filterMenu, abTestColHeader } = await openABTestFilter(page);

    // Step 2: Find and check "Show A/B test" checkbox
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert an "A/B Test" chip is visible in the Filters section
    // The A/B Test chip shows just the column name (no colon+value — it's a boolean filter)
    const abTestChip = page
      .locator('[role="button"]')
      .filter({ hasText: /a\/b test/i })
      .first();
    await expect(abTestChip).toBeVisible({ timeout: 5000 });

    // Cleanup: clear via toolbar CLEAR button
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('118[CC] Validate that "CLEAR" btn appears if the user selects A/B Test column filter', async ({
    page,
  }) => {
    // Step 1: Assert CLEAR button is NOT visible before any filter is selected
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the A/B Test column filter and check "Show A/B test"
    const { filterMenu } = await openABTestFilter(page);
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the dropdown — the CLEAR button should now appear in the Filters toolbar
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert CLEAR button is now visible in the toolbar
    await expect(clearBtn).toBeVisible({ timeout: 5000 });

    // Cleanup
    await clearBtn.click();
  });
});
