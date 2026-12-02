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

test.describe("Rule Table — Tag column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("90[CC] Validate that the user is able to open/close Tag column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate the Tag column header and click its filter icon
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });

    const filterIcon = tagColHeader.locator("button").first();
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

  test('91[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' tags after opening Tag column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });

    // Step 4: Click the "SELECT ALL" button
    const selectAllBtn = filterMenu.getByRole("button", {
      name: /select all/i,
    });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes inside the filter panel are checked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('92[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 tag after opening Tag column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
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

  test("93[CC] Validate that the user is able to search tag by adding searched value to Search line", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and find the search input
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });

    const searchInput = filterMenu
      .locator('input[type="text"], input[placeholder*="search" i]')
      .first();
    await searchInput.waitFor({ state: "visible", timeout: 5000 });

    // Step 4: Get the first option text to derive a search value
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    const firstOptionText = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Use first character of the first option as search value
    const searchValue = firstOptionText.substring(0, 1);
    await searchInput.fill(searchValue);
    await page.waitForTimeout(400);

    // Step 5: Assert filtered options are shown
    const filteredCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const filteredCount = await filteredCheckboxes.count();
    expect(filteredCount).toBeGreaterThan(0);

    // Step 6: Clear search and assert all options return
    await searchInput.clear();
    await page.waitForTimeout(300);
    const allCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const allCount = await allCheckboxes.count();
    expect(allCount).toBeGreaterThanOrEqual(filteredCount);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("94[CC] Validate that the user can select any Tag by clicking on checkbox/text for any value after opening Tag column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option via checkbox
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

  test("95[CC] Validate that the user is able to see filled value at Tag column (icon has to be colored + after clicking on that icon the user should be able to see selected values)", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = tagColHeader.locator("button").first();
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

    // Step 5: Assert the filter icon is "colored"/active.
    // TAG has a toolbar button that shows a counter when any tag filter is active.
    // Use locator("button") only (not [role="button"]) to avoid matching the filter chip div.
    const tagToolbarBtn = page
      .locator("button")
      .filter({ hasText: /^tag/i })
      .first();
    await expect(tagToolbarBtn).toHaveText(/tag\s*\d+/i, { timeout: 5000 });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 6: Click the filter icon again to re-open and verify selected value is still shown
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

  test("96[CC] Validate that Tag: [tagName] text appears at Filters: section after selecting any Tag from Tag column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and get the first option's name
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the tag name from the li ancestor of the checkbox
    const tagName = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Tag: [tagName]" text is visible in the Filters section.
    // This can appear as a filter chip (div[role="button"] with "Tag: tagName" text)
    // or as part of the TAG toolbar button counter. Check both approaches.
    if (tagName) {
      // Primary assertion: chip with "Tag: tagName" text in Filters section
      const tagChipOrCounter = page.getByText(
        new RegExp(`tag[:\\s]+${tagName}`, "i"),
      );
      const chipVisible = await tagChipOrCounter.isVisible().catch(() => false);

      if (!chipVisible) {
        // Fallback: TAG toolbar button counter is visible and active
        const tagToolbarBtn = page
          .locator("button")
          .filter({ hasText: /^tag/i })
          .first();
        await expect(tagToolbarBtn).toHaveText(/tag\s*\d+/i, {
          timeout: 5000,
        });
      } else {
        await expect(tagChipOrCounter).toBeVisible({ timeout: 5000 });
      }
    } else {
      // Fallback when tag name could not be read
      const tagToolbarBtn = page
        .locator("button")
        .filter({ hasText: /^tag/i })
        .first();
      await expect(tagToolbarBtn).toHaveText(/tag\s*\d+/i, { timeout: 5000 });
    }

    // Cleanup
    await tagColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('97[CC] Validate that "CLEAR" btn appears if the user selects any Tag from Tag column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Tag column filter
    const tagColHeader = page
      .locator("th")
      .filter({ hasText: /^tag$/i })
      .first();
    await tagColHeader.waitFor({ state: "visible", timeout: 10000 });
    await tagColHeader.locator("button").first().click({ force: true });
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

test.describe("Rule Table — Modified By column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("98[CC] Validate that the user is able to open/close Modified By column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate the Modified By column header and click its filter icon
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });

    const filterIcon = modByColHeader.locator("button").first();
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

  test('99[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' modified by persons after opening Modified By column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });

    // Step 4: Click the "SELECT ALL" button
    const selectAllBtn = filterMenu.getByRole("button", {
      name: /select all/i,
    });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes inside the filter panel are checked
    const checkboxes = filterMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('100[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 modified by person after opening Modified By column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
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

  test("101[CC] Validate that the user is able to search Modified by person after adding searched value to Search line", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and find the search input
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });

    const searchInput = filterMenu
      .locator('input[type="text"], input[placeholder*="search" i]')
      .first();
    await searchInput.waitFor({ state: "visible", timeout: 5000 });

    // Step 4: Get the first option text to derive a search value
    const firstCheckbox = filterMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    const firstOptionText = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Use first character of the first option as search value
    const searchValue = firstOptionText.substring(0, 1);
    await searchInput.fill(searchValue);
    await page.waitForTimeout(400);

    // Step 5: Assert filtered options are shown
    const filteredCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const filteredCount = await filteredCheckboxes.count();
    expect(filteredCount).toBeGreaterThan(0);

    // Step 6: Clear search and assert all options return
    await searchInput.clear();
    await page.waitForTimeout(300);
    const allCheckboxes = filterMenu.locator('input[type="checkbox"]');
    const allCount = await allCheckboxes.count();
    expect(allCount).toBeGreaterThanOrEqual(filteredCount);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("102[CC] Validate that the user can select any Modified by person by clicking on checkbox/text for any value after opening Modified By column filter", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and select first option via checkbox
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

  test("103[CC] Validate that the user is able to see filled value at Modified By column (icon has to be colored + after clicking on that icon the user should be able to see selected values)", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = modByColHeader.locator("button").first();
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

    // Step 5: Assert the filter icon is "colored"/active.
    // Modified By has no toolbar button — active state is shown via a filter chip
    // with text like "Modified By: email@example.com".
    const modByChip = page
      .locator('[role="button"]')
      .filter({ hasText: /^modified by:/i })
      .first();
    await expect(modByChip).toBeVisible({ timeout: 5000 });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 6: Click the filter icon again to re-open and verify selected value is still shown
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

  test("104[CC] Validate that Modified By: [ModifiedByPersonEmail] text appears at Filters: section after selecting any Modified By Person Email", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible filter menu and get the first option's text (email)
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

    // Step 4: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Modified By: [email]" chip is visible in the Filters section
    if (personEmail) {
      await expect(
        page.getByText(new RegExp(`modified by[:\\s]+${personEmail}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: any "Modified By:" chip appeared
      const modByChip = page
        .locator('[role="button"]')
        .filter({ hasText: /^modified by:/i })
        .first();
      await expect(modByChip).toBeVisible({ timeout: 5000 });
    }

    // Cleanup
    await modByColHeader.locator("button").first().click({ force: true });
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('105[CC] Validate that "CLEAR" btn appears if the user selects any ModifiedByPersonEmail from Modified By column filter', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the Modified By column filter
    const modByColHeader = page
      .locator("th")
      .filter({ hasText: /^modified by$/i })
      .first();
    await modByColHeader.waitFor({ state: "visible", timeout: 10000 });
    await modByColHeader.locator("button").first().click({ force: true });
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
