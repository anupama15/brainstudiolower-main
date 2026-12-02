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

test.describe("Rule Table — Content column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  // Helper: open the Content column filter and return key locators.
  // The Content filter is a single-option boolean filter (e.g. "Show content") — no SELECT ALL button.
  // The menu container is scoped by the presence of the option label text.
  async function openContentFilter(page: Page) {
    const contentColHeader = page
      .locator("th")
      .filter({ hasText: /^content$/i })
      .first();
    await contentColHeader.waitFor({ state: "visible", timeout: 10000 });
    const filterIconBtn = contentColHeader.locator("button").first();
    await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    // The filter dropdown is a [role="menu"] containing the "Show content" item
    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByText(/show content/i) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });
    return { filterMenu, filterIconBtn, contentColHeader };
  }

  test("119[CC] Validate that the user is able to open/close Content column filter", async ({
    page,
  }) => {
    // Step 1: Click the Content column filter icon — panel opens
    const { filterMenu } = await openContentFilter(page);

    // Step 2: Assert the filter panel is open — "Show content" option is visible
    const showContentText = filterMenu.getByText(/show content/i).first();
    await expect(showContentText).toBeVisible({ timeout: 5000 });

    // Step 3: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter panel is no longer visible
    await expect(filterMenu).not.toBeVisible({ timeout: 5000 });
  });

  test("120[CC] Validate that the user can select Show content value by clicking on checkbox/text after opening Content column filter", async ({
    page,
  }) => {
    // Step 1: Open the Content column filter
    const { filterMenu } = await openContentFilter(page);

    // Step 2: Find the "Show content" checkbox
    const showContentCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showContentCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Step 3: Click checkbox to select
    await showContentCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the checkbox is now checked
    await expect(showContentCheckbox).toBeChecked({ timeout: 3000 });

    // Step 5: Click again to deselect and verify it's unchecked
    await showContentCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await expect(showContentCheckbox).not.toBeChecked({ timeout: 3000 });

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("121[CC] Validate that the user is able to see filled value for Content column (icon has to be colored + after clicking on that icon the user should be able to see selected value)", async ({
    page,
  }) => {
    // Step 1: Open the Content column filter
    const { filterMenu, filterIconBtn } = await openContentFilter(page);

    // Step 2: Find and check "Show content" checkbox
    const showContentCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showContentCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showContentCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter is active — a "Content" chip appears in the Filters section
    // The Content chip shows just the column name (boolean filter — no colon+value)
    const contentChip = page
      .locator('[role="button"]')
      .filter({ hasText: /^content$/i })
      .first();
    await expect(contentChip).toBeVisible({ timeout: 5000 });

    // Also assert that at least one data row is visible (filtered results shown)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 5: Click the filter icon again to re-open and verify selected value is still shown
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);
    await expect(showContentCheckbox).toBeChecked({ timeout: 3000 });

    // Cleanup: close and clear the chip
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test("122[CC] Validate that Content editable chip appears at Filters: section after selecting Content column filter", async ({
    page,
  }) => {
    // Step 1: Open the Content column filter
    const { filterMenu } = await openContentFilter(page);

    // Step 2: Find and check "Show content" checkbox
    const showContentCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showContentCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showContentCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 3: Close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert a "Content" chip is visible in the Filters section
    // The Content chip shows just the column name (no colon+value — boolean filter)
    const contentChip = page
      .locator('[role="button"]')
      .filter({ hasText: /^content$/i })
      .first();
    await expect(contentChip).toBeVisible({ timeout: 5000 });

    // Cleanup: clear via toolbar CLEAR button
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('123[CC] Validate that "CLEAR" btn appears if the user selects Content column filter', async ({
    page,
  }) => {
    // Step 1: Assert CLEAR button is NOT visible before any filter is selected
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the Content column filter and check "Show content"
    const { filterMenu } = await openContentFilter(page);
    const showContentCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showContentCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await showContentCheckbox.click({ force: true });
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
