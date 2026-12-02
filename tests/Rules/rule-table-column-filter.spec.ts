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

test.describe("Rule Table — STATUS column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("67[CC] Validate that the user is able to open/close STATUS column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate the Status column header and click its filter icon
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });

    const filterIcon = statusColHeader.locator("button").first();
    await filterIcon.waitFor({ state: "visible", timeout: 10000 });
    await filterIcon.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert the filter panel is open — SELECT ALL button becomes visible
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await expect(selectAllBtn).toBeVisible({ timeout: 5000 });

    // Step 4: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the filter panel is no longer visible
    await expect(selectAllBtn).not.toBeVisible({ timeout: 5000 });
  });

  test('68[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' statuses after opening STATUS column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Click the "SELECT ALL" button
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes inside the filter panel are checked
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('69[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 status after opening STATUS column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Select first option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert CLEAR button is enabled and click it
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).not.toBeDisabled({ timeout: 3000 });
    await clearBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes are now unchecked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).not.toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("70[CC] Validate that the user can select any Status by clicking on checkbox/text for any value after opening STATUS column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Click checkbox to select
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the checkbox is now checked
    await expect(firstCheckbox).toBeChecked({ timeout: 3000 });

    // Step 5: Click again to deselect and verify it's unchecked
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await expect(firstCheckbox).not.toBeChecked({ timeout: 3000 });

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("71[CC] Validate that the user is able to see filled value at Status column after selecting a status (icon colored + clicking shows selected values)", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = statusColHeader.locator("button").first();
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the filter icon is "colored"/active — the STATUS toolbar button should
    // now show a counter (e.g. "STATUS 1") indicating the column filter is applied
    const statusToolbarBtn = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await expect(statusToolbarBtn).toHaveText(/status\s*\d+/i, {
      timeout: 5000,
    });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 6: Click the filter icon again to re-open and verify selected values are still shown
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

  test("72[CC] Validate that Status: [statusName] text appears at Filters: section after selecting any Status from STATUS column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the status name from the li ancestor of the checkbox
    const statusName = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Status: [statusName]" filter chip/tag is visible in the Filters section
    if (statusName) {
      await expect(
        page.getByText(new RegExp(`status[:\\s]+${statusName}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: verify the STATUS counter appeared on the toolbar button
      const statusToolbarBtn = page
        .locator('button, [role="button"]')
        .filter({ hasText: /^status/i })
        .first();
      await expect(statusToolbarBtn).toHaveText(/status\s*\d+/i, {
        timeout: 5000,
      });
    }

    // Cleanup
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('73[CC] Validate that "CLEAR" btn appears if the user selects any Status from STATUS column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS column filter
    const statusColHeader = page
      .locator("th")
      .filter({ hasText: /^status$/i })
      .first();
    await statusColHeader.waitFor({ state: "visible", timeout: 10000 });
    await statusColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert CLEAR button is disabled (visible but not interactive) before selecting anything
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).toBeDisabled({ timeout: 3000 });

    // Step 4: Scope to the visible filter menu and select first option via checkbox
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 5: Assert CLEAR button is now enabled
    await expect(clearBtn).not.toBeDisabled({ timeout: 5000 });

    // Cleanup: click CLEAR and close
    await clearBtn.click();
    await page.keyboard.press("Escape");
  });
});

test.describe("Rule Table — Priority column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("74[CC] Validate that the user is able to open/close Priority column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate the Priority column header and click its filter icon
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });

    const filterIcon = priorityColHeader.locator("button").first();
    await filterIcon.waitFor({ state: "visible", timeout: 10000 });
    await filterIcon.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert the filter panel is open — SELECT ALL button becomes visible
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await expect(selectAllBtn).toBeVisible({ timeout: 5000 });

    // Step 4: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the filter panel is no longer visible
    await expect(selectAllBtn).not.toBeVisible({ timeout: 5000 });
  });

  test('75[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' priorities after opening Priority column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Click the "SELECT ALL" button
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes inside the filter panel are checked
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('76[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 priority after opening Priority column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Select first option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert CLEAR button is enabled and click it
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).not.toBeDisabled({ timeout: 3000 });
    await clearBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes are now unchecked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).not.toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("77[CC] Validate that the user is able to search priority by adding searched value to Search line", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and find the search input
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });

    const searchInput = filterMenu
      .locator(
        'input[type="text"], input[placeholder*="search" i], input[placeholder*="Search" i]',
      )
      .first();
    await searchInput.waitFor({ state: "visible", timeout: 5000 });

    // Step 4: Get all visible checkbox labels before searching
    const allOptions = filterMenu.locator('[role="menuitem"], li');
    const totalBefore = await allOptions.count();

    // Step 5: Type a value into the search input
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const firstCheckbox = checkboxes.first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    const firstOptionText = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Extract a partial value to search for (first 1-2 characters of the option)
    const searchValue = firstOptionText.substring(0, 1);
    await searchInput.fill(searchValue);
    await page.waitForTimeout(400);

    // Step 6: Assert that the visible options are filtered by the search value
    const filteredCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const filteredCount = await filteredCheckboxes.count();
    expect(filteredCount).toBeGreaterThan(0);

    // Each visible option should contain the search value
    for (let i = 0; i < filteredCount; i++) {
      const optionText = (
        (await filteredCheckboxes
          .nth(i)
          .locator("xpath=ancestor::li[1]")
          .textContent()) ?? ""
      )
        .trim()
        .toLowerCase();
      expect(optionText).toContain(searchValue.toLowerCase());
    }

    // Cleanup
    await searchInput.clear();
    await page.keyboard.press("Escape");
  });

  test("78[CC] Validate that the user can select any Priority by clicking on checkbox/text for any value after opening Priority column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Click checkbox to select
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the checkbox is now checked
    await expect(firstCheckbox).toBeChecked({ timeout: 3000 });

    // Step 5: Click again to deselect and verify it's unchecked
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await expect(firstCheckbox).not.toBeChecked({ timeout: 3000 });

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("79[CC] Validate that the user is able to see filled value at Priority column after selecting a priority (icon colored + clicking shows selected values)", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = priorityColHeader.locator("button").first();
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the filter is active — a "Priority: [value]" chip appears in the Filters section
    // and at least one data row is visible (filtered results shown)
    await expect(
      page
        .locator('[role="button"]')
        .filter({ hasText: /^priority:/i })
        .first(),
    ).toBeVisible({ timeout: 5000 });
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 6: Click the filter icon again to re-open and verify selected values are still shown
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

  test("80[CC] Validate that Priority: [priorityNumber] text appears at Filters: section after selecting any Priority from Priority column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the priority value from the li ancestor of the checkbox
    const priorityName = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Priority: [priorityNumber]" filter chip/tag is visible in the Filters section
    if (priorityName) {
      await expect(
        page.getByText(new RegExp(`priority[:\\s]+${priorityName}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: verify the Priority counter appeared on the toolbar button
      const priorityToolbarBtn = page
        .locator('button, [role="button"]')
        .filter({ hasText: /^priority/i })
        .first();
      await expect(priorityToolbarBtn).toHaveText(/priority\s*\d+/i, {
        timeout: 5000,
      });
    }

    // Cleanup
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('81[CC] Validate that "CLEAR" btn appears if the user selects any Priority from Priority column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Priority column filter
    const priorityColHeader = page
      .locator("th")
      .filter({ hasText: /^priority$/i })
      .first();
    await priorityColHeader.waitFor({ state: "visible", timeout: 10000 });
    await priorityColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert CLEAR button is disabled (visible but not interactive) before selecting anything
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).toBeDisabled({ timeout: 3000 });

    // Step 4: Scope to the visible filter menu and select first option via checkbox
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 5: Assert CLEAR button is now enabled
    await expect(clearBtn).not.toBeDisabled({ timeout: 5000 });

    // Cleanup: click CLEAR and close
    await clearBtn.click();
    await page.keyboard.press("Escape");
  });
});
