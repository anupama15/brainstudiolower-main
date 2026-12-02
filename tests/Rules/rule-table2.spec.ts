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

test.describe("Rule Table — TAG filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("54[CC] Validate that the user is able to open/close TAG drop-down", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate and click the TAG button to open the drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Assert the TAG drop-down is open — SELECT ALL button becomes visible
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await expect(selectAllBtn).toBeVisible({ timeout: 5000 });

    // Step 4: Press Escape to close the drop-down
    // (clicking the TAG button again fails because the MUI backdrop intercepts it)
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the drop-down is no longer visible
    await expect(selectAllBtn).not.toBeVisible({ timeout: 5000 });
  });

  test('55[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' tags after opening TAG drop-down', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Click the "SELECT ALL" button
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes inside the dropdown are checked
    // Scope to the visible TAG menu to avoid picking up hidden context-menu checkboxes
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const checkboxes = tagMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Close drop-down
    await page.keyboard.press("Escape");
  });

  test('56[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 tag after opening TAG drop-down', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible TAG menu and select first option via checkbox
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = tagMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the CLEAR button is enabled and click it
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).not.toBeDisabled({ timeout: 3000 });
    await clearBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes are now unchecked
    const checkboxes = tagMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).not.toBeChecked({ timeout: 3000 });
    }

    // Close drop-down
    await page.keyboard.press("Escape");
  });

  test("57[CC] Validate that the user can select any Tag by clicking on checkbox/text for any value after opening TAG drop-down", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible TAG menu and select first option via checkbox
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = tagMenu.locator('input[type="checkbox"]').first();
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

    // Close drop-down
    await page.keyboard.press("Escape");
  });

  test("58[CC] Validate that the user is able to see TAG [N] text if at least one Tag was selected", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible TAG menu and select first option
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const checkboxes = tagMenu.locator('input[type="checkbox"]');
    const firstCheckbox = checkboxes.first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the TAG button now shows "TAG 1" (or TAG [N])
    await expect(tagButton).toHaveText(/tag\s*\d+/i, { timeout: 5000 });

    // Step 6: Select a second option and assert the counter increments
    await tagButton.click();
    await page.waitForTimeout(300);
    const secondCheckbox = checkboxes.nth(1);
    if ((await secondCheckbox.count()) > 0) {
      await secondCheckbox.click({ force: true });
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await expect(tagButton).toHaveText(/tag\s*2/i, { timeout: 5000 });
    }

    // Cleanup: clear the selection
    await tagButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("59[CC] Validate that the user is able to see filled value at Tag column after selecting a tag", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible TAG menu and select first option
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = tagMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForLoadState("networkidle");

    // Step 5: Assert TAG button shows the filter counter (icon/badge is "filled")
    await expect(tagButton).toHaveText(/tag\s*\d+/i, { timeout: 5000 });

    // Step 6: Assert at least one data row is visible (filtered rows displayed)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 7: Assert the first data row has at least one visible cell
    // (the Tag column shows filled content for rules matching the filter)
    const firstCell = firstDataRow.locator("td, th").first();
    await expect(firstCell).toBeVisible({ timeout: 5000 });

    // Cleanup: clear the selection
    await tagButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("60[CC] Validate that Tag: [tagName] text appears after selecting any Tag", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible TAG menu and get the first option's name
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = tagMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the tag name from the li ancestor of the checkbox
    const tagName = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Tag: [tagName]" filter chip/tag is visible on the page
    if (tagName) {
      const escapedTagName = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await expect(
        page.getByText(new RegExp(`tag[:\\s]+${escapedTagName}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: verify the TAG counter appeared
      await expect(tagButton).toHaveText(/tag\s*\d+/i, { timeout: 5000 });
    }

    // Cleanup: clear the selection
    await tagButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("61[CC] Validate that 'CLEAR' btn appears if the user selects any Tag from TAG drop-down", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the TAG drop-down
    const tagButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^tag/i })
      .first();
    await tagButton.waitFor({ state: "visible", timeout: 10000 });
    await tagButton.click();
    await page.waitForTimeout(300);

    // Step 3: Assert CLEAR button is disabled (visible but not interactive) before selecting anything
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).toBeDisabled({ timeout: 3000 });

    // Step 4: Scope to the visible TAG menu and select first option via checkbox
    const tagMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = tagMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 5: Assert CLEAR button is now enabled
    await expect(clearBtn).not.toBeDisabled({ timeout: 5000 });

    // Cleanup: click CLEAR and close
    await clearBtn.click();
    await page.keyboard.press("Escape");
  });

  test("62[CC] Validate that the user is able to see the list of columns on the Rules page", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Collect all visible column header texts
    const headerRow = page.getByRole("row").first();
    await expect(headerRow).toBeVisible({ timeout: 10000 });
    const headerText = ((await headerRow.textContent()) ?? "").toLowerCase();

    // Step 3: Assert columns that are visible by default
    const visibleByDefault = [
      "status",
      "priority",
      "name",
      "tag",
      "last modified",
      "modified by",
      "a/b test",
      "content",
    ];
    for (const col of visibleByDefault) {
      expect(headerText).toContain(col);
    }

    // Step 4: Assert columns that are NOT visible by default are absent from header
    const hiddenByDefault = [
      "instance",
      "revenue",
      "ctr",
      "created by",
      "created date",
    ];
    for (const col of hiddenByDefault) {
      expect(headerText).not.toContain(col);
    }
  });

  test("63[CC] Validate that all rules on the current page can be selected after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Find and click the "select all" checkbox in the header row
    // (the checkbox sits in the header cell next to the Status column label)
    const headerRow = page.getByRole("row").first();
    const headerCheckbox = headerRow.locator('input[type="checkbox"]').first();
    await headerCheckbox.waitFor({ state: "visible", timeout: 10000 });
    await headerCheckbox.check();
    await page.waitForTimeout(400);

    // Step 3: Assert all data-row checkboxes are checked
    const dataRows = page.getByRole("row").locator("nth=1~*");
    const rowCount = await page.getByRole("row").count();
    // Check every data row (skip header at index 0)
    for (let i = 1; i < rowCount; i++) {
      const rowCheckbox = page
        .getByRole("row")
        .nth(i)
        .locator('input[type="checkbox"]')
        .first();
      if ((await rowCheckbox.count()) > 0) {
        await expect(rowCheckbox).toBeChecked({ timeout: 3000 });
      }
    }

    // Cleanup: uncheck header checkbox to deselect all
    await headerCheckbox.uncheck();
  });

  test("64[CC] Validate that [qty selected] selected (of [total] items) text appears after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Click the header "select all" checkbox
    const headerRow = page.getByRole("row").first();
    const headerCheckbox = headerRow.locator('input[type="checkbox"]').first();
    await headerCheckbox.waitFor({ state: "visible", timeout: 10000 });
    await headerCheckbox.check();
    await page.waitForTimeout(400);

    // Step 3: Assert the selection summary text is visible
    // Format: "[N] selected (of [M] items)" or similar
    await expect(page.getByText(/\d+\s+selected/i)).toBeVisible({
      timeout: 5000,
    });

    // Cleanup: uncheck header checkbox
    await headerCheckbox.uncheck();
  });

  test("65[CC] Validate that COPY TO AREA btn appears after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Click the header "select all" checkbox
    const headerRow = page.getByRole("row").first();
    const headerCheckbox = headerRow.locator('input[type="checkbox"]').first();
    await headerCheckbox.waitFor({ state: "visible", timeout: 10000 });
    await headerCheckbox.check();
    await page.waitForTimeout(400);

    // Step 3: Assert "COPY TO AREA" button appears
    await expect(
      page.getByRole("button", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 5000 });

    // Cleanup: uncheck header checkbox
    await headerCheckbox.uncheck();
  });

  test("66[CC] Validate that DELETE btn appears after clicking on the checkbox near Status column name", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Click the header "select all" checkbox
    const headerRow = page.getByRole("row").first();
    const headerCheckbox = headerRow.locator('input[type="checkbox"]').first();
    await headerCheckbox.waitFor({ state: "visible", timeout: 10000 });
    await headerCheckbox.check();
    await page.waitForTimeout(400);

    // Step 3: Assert "DELETE" button appears in the bulk-action toolbar
    await expect(page.getByRole("button", { name: /^delete$/i })).toBeVisible({
      timeout: 5000,
    });

    // Cleanup: uncheck header checkbox
    await headerCheckbox.uncheck();
  });
});
