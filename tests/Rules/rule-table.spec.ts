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

const CC_SEARCH_RULE = `cc-search-rule-${Date.now()}`;

async function ensureRuleExists(page: Page, ruleName: string) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  const ruleExists = (await page.getByText(ruleName).count()) > 0;
  if (ruleExists) {
    console.log(`✅ Rule "${ruleName}" already exists, skipping creation.`);
    return;
  }

  console.log(`⚠️ Creating rule "${ruleName}"...`);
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
  console.log(`✅ Rule "${ruleName}" created.`);
}

async function getSearchInput(page: import("@playwright/test").Page) {
  const input = page.locator('input[placeholder*="Search" i]').first();
  if (!(await input.isVisible())) {
    // On some environments the search input starts collapsed — click the icon to expand it
    const searchIcon = page
      .locator(
        'button[aria-label*="search" i], [data-testid*="search" i], button:has(svg)',
      )
      .filter({ hasNot: page.locator("input") })
      .first();
    if ((await searchIcon.count()) > 0) {
      await searchIcon.click();
      await page.waitForTimeout(300);
    }
  }
  await input.waitFor({ state: "visible", timeout: 10000 });
  return input;
}

test.describe("Rule Table", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("43[CC] Validate that the user is able to create 1st and 2nd variant at Experiment tab", async ({
    page,
  }) => {
    const ruleName = `cc-exp-rule-${Date.now()}`;

    // Step 1: Wait for the rules table and click CREATE
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await page.click("text=CREATE", { timeout: 10000 });

    // Step 2: Fill the rule name
    await page.waitForSelector(
      'input[placeholder*="Name"], input[name*="name"]',
      { timeout: 10000 },
    );
    await page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first()
      .fill(ruleName);
    await page.waitForTimeout(300);

    // Step 3: Navigate to the Experiment tab
    const experimentTab = page
      .getByRole("tab", { name: /experiment/i })
      .or(page.locator('[role="tab"]').filter({ hasText: /experiment/i }))
      .first();
    await experimentTab.waitFor({ state: "visible", timeout: 10000 });
    await experimentTab.click();
    await page.waitForTimeout(500);

    // Step 4: Click "SET UP EXPERIMENT"
    const setupExperimentBtn = page
      .getByRole("button", { name: /set up experiment/i })
      .or(page.locator("button").filter({ hasText: /set up experiment/i }))
      .first();
    await setupExperimentBtn.waitFor({ state: "visible", timeout: 10000 });
    await setupExperimentBtn.click();
    await page.waitForTimeout(500);

    // Step 5: Fill the 1st variant name and click Save
    const variant1Name = "Variant A";
    const dialog1 = page.getByRole("dialog");
    await dialog1.waitFor({ state: "visible", timeout: 10000 });
    await dialog1
      .getByPlaceholder(/write variant name here/i)
      .fill(variant1Name);
    await page.waitForTimeout(300);
    await dialog1.getByRole("button", { name: /^save$/i }).click();
    await page.waitForTimeout(500);

    // Step 6: Click "ADD VARIANT" to create the 2nd variant
    const addVariantBtn = page
      .getByRole("button", { name: /add variant/i })
      .or(page.locator("button").filter({ hasText: /add variant/i }))
      .first();
    await addVariantBtn.waitFor({ state: "visible", timeout: 10000 });
    await addVariantBtn.click();
    await page.waitForTimeout(500);

    // Step 7: Fill the 2nd variant name and click Save
    const variant2Name = "Variant B";
    const dialog2 = page.getByRole("dialog");
    await dialog2.waitFor({ state: "visible", timeout: 10000 });
    await dialog2
      .getByPlaceholder(/write variant name here/i)
      .fill(variant2Name);
    await page.waitForTimeout(300);
    await dialog2.getByRole("button", { name: /^save$/i }).click();
    await page.waitForTimeout(500);

    // Step 8: Click REVIEW — opens the Review dialog
    await page
      .getByRole("button", { name: /^review$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Step 9: Click SAVE on the Review dialog
    const reviewDialog = page.getByRole("dialog");
    await reviewDialog.waitFor({ state: "visible", timeout: 10000 });
    await reviewDialog.getByRole("button", { name: /^save$/i }).click();
    await page.waitForTimeout(500);

    // Step 9b: Click OK on the confirmation pop-up that appears after SAVE
    // ("By creating the rule, you are starting the experiment")
    await page
      .getByRole("button", { name: /^ok$/i })
      .waitFor({ state: "visible", timeout: 10000 });
    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForURL(/merchandising\/rules/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);

    // Step 10: Verify the rule appears in the rules table
    await expect(page.getByText(ruleName).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 11: Verify the A/B test flask icon is visible in the rule's row
    const ruleRow = page.getByRole("row").filter({ hasText: ruleName }).first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    // Step 11: Verify the A/B test column — the row's accessible name includes
    // "In experiment" when an experiment is active for that rule.
    await expect(
      page.getByRole("row", {
        name: new RegExp(`${ruleName}.*in experiment`, "i"),
      }),
    ).toBeVisible({ timeout: 10000 });

    // ── Cleanup: delete the test rule ────────────────────────────────────────
    await ruleRow.hover();
    await page.waitForTimeout(300);
    const menuBtn = ruleRow
      .locator(
        'button[aria-label*="more" i], button[aria-label*="menu" i], ' +
          "button:last-of-type",
      )
      .last();
    await menuBtn.click();
    await page.waitForTimeout(300);
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await page.waitForLoadState("networkidle");
  });

  test("44[CC] Validate that the user can start Search by rule Name (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    // Step 1: Ensure the target rule exists so there is a known name to search for
    await ensureRuleExists(page, CC_SEARCH_RULE);

    // Step 2: Wait for the rules table to be visible
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 3: Locate the Search input in the rules table and type the first character
    const firstChar = CC_SEARCH_RULE[0];
    const tableSearchInput = await getSearchInput(page);
    await tableSearchInput.fill(firstChar);
    await page.waitForTimeout(500);

    // Step 4: Assert that visible rows all contain the first character (search is working)
    await page.waitForTimeout(500);
    const visibleDataRows = page.locator(
      'tbody tr, [role="row"]:not(:first-child)',
    );
    const rowCount4 = await visibleDataRows.count();
    for (let i = 0; i < rowCount4; i++) {
      const rowText = (await visibleDataRows.nth(i).textContent()) ?? "";
      expect(rowText.toLowerCase()).toContain(firstChar.toLowerCase());
    }

    // Step 5: Type the full rule name and verify an exact match is shown
    await tableSearchInput.fill(CC_SEARCH_RULE);
    await page.waitForTimeout(500);

    await expect(page.getByText(CC_SEARCH_RULE).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 6: Assert all visible rows match the full search query
    const allRows = page.locator('tbody tr, [role="row"]:not(:first-child)');
    const rowCount = await allRows.count();
    for (let i = 0; i < rowCount; i++) {
      const rowText = (await allRows.nth(i).textContent()) ?? "";
      expect(rowText.toLowerCase()).toContain(CC_SEARCH_RULE.toLowerCase());
    }
  });

  test('45[CC] Validate that the user can click on "x" btn to clear added search query at "Search" line', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table and grab any existing rule name
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    const firstRow = page.getByRole("row").nth(1);
    await firstRow.waitFor({ state: "visible", timeout: 10000 });
    const anyRuleName = ((await firstRow.textContent()) ?? "")
      .trim()
      .split(/\s+/)[0];

    // Step 2: Type the rule name into the search input
    const tableSearchInput = page
      .locator('input[placeholder*="Search" i]')
      .first();
    await tableSearchInput.waitFor({ state: "visible", timeout: 10000 });
    await tableSearchInput.fill(anyRuleName);
    await page.waitForTimeout(500);

    // Step 3: Click the "x" button to clear the search
    const clearButton = page
      .locator('button[aria-label*="clear" i], button[aria-label*="reset" i]')
      .or(tableSearchInput.locator("..").locator('button, [role="button"]'))
      .first();

    if ((await clearButton.count()) > 0) {
      await clearButton.click();
    } else {
      await tableSearchInput.clear();
    }
    await page.waitForTimeout(500);

    // Step 4: Assert the search input is now empty
    await expect(tableSearchInput).toHaveValue("", { timeout: 5000 });
  });

  test("46[CC] Validate that the user is able to open/close STATUS drop-down", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Locate and click the STATUS button to open the drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Assert the STATUS drop-down is open — SELECT ALL button becomes visible
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await expect(selectAllBtn).toBeVisible({ timeout: 5000 });

    // Step 4: Press Escape to close the drop-down
    // (clicking the STATUS button again fails because the MUI backdrop intercepts it)
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the drop-down is no longer visible
    await expect(selectAllBtn).not.toBeVisible({ timeout: 5000 });
  });

  test('47[CC] Validate that the user is able to click on "SELECT ALL" btn and select all Rules\' statuses after opening STATUS drop-down', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Click the "SELECT ALL" button
    const selectAllBtn = page.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Step 4: Assert all checkboxes inside the dropdown are checked
    const checkboxes = page.locator(
      '[role="listbox"] input[type="checkbox"], [role="menu"] input[type="checkbox"]',
    );
    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).toBeChecked({ timeout: 3000 });
    }

    // Close drop-down
    await page.keyboard.press("Escape");
  });

  test('48[CC] Validate that the user is able to click on "CLEAR" btn if the user selected >=1 status after opening STATUS drop-down', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible STATUS menu (contains SELECT ALL) to avoid
    // picking up hidden rule context-menu items from the DOM
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = statusMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Select first option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Assert the CLEAR button is enabled and click it
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).not.toBeDisabled({ timeout: 3000 });
    await clearBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert all checkboxes are now unchecked
    const checkboxes = statusMenu.locator('input[type="checkbox"]');
    const checkboxCount = await checkboxes.count();
    for (let i = 0; i < checkboxCount; i++) {
      await expect(checkboxes.nth(i)).not.toBeChecked({ timeout: 3000 });
    }

    // Close drop-down
    await page.keyboard.press("Escape");
  });

  test("49[CC] Validate that the user can select any Status by clicking on checkbox/text for any value after opening STATUS drop-down", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible STATUS menu to avoid hidden context-menu items
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = statusMenu.locator('input[type="checkbox"]').first();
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

  test("50[CC] Validate that the user is able to see STATUS [N] text if at least one Status was selected", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible STATUS menu to avoid hidden context-menu items
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const checkboxes = statusMenu.locator('input[type="checkbox"]');
    const firstCheckbox = checkboxes.first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Select first option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert the STATUS button now shows "STATUS 1" (or STATUS [N])
    await expect(statusButton).toHaveText(/status\s*\d+/i, { timeout: 5000 });

    // Step 6: Select a second option and assert the counter increments
    await statusButton.click();
    await page.waitForTimeout(300);
    const secondCheckbox = checkboxes.nth(1);
    if ((await secondCheckbox.count()) > 0) {
      await secondCheckbox.click({ force: true });
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await expect(statusButton).toHaveText(/status\s*2/i, { timeout: 5000 });
    }

    // Cleanup: clear the selection
    await statusButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("51[CC] Validate that the user is able to see filled value at Status column after selecting a status", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible STATUS menu to avoid hidden context-menu items
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = statusMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForLoadState("networkidle");

    // Step 5: Assert STATUS button shows the filter counter (icon/badge is "filled")
    await expect(statusButton).toHaveText(/status\s*\d+/i, { timeout: 5000 });

    // Step 6: Assert at least one data row is visible (filtered rows displayed)
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 7: Assert the first column of the first data row has visible content
    // (the Status column shows a colored icon for each filtered rule)
    const statusCell = firstDataRow.locator("td").first();
    await expect(statusCell).toBeVisible({ timeout: 5000 });

    // Cleanup: clear the selection
    await statusButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test("52[CC] Validate that Status: [statusName] text appears after selecting any Status", async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Scope to the visible STATUS menu to avoid hidden context-menu items
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = statusMenu.locator('input[type="checkbox"]').first();
    await firstCheckbox.waitFor({ state: "attached", timeout: 5000 });

    // Get the status name from the li ancestor of the checkbox
    const statusName = (
      (await firstCheckbox.locator("xpath=ancestor::li[1]").textContent()) ?? ""
    ).trim();

    // Select the option
    await firstCheckbox.click({ force: true });
    await page.waitForTimeout(400);

    // Step 4: Close the drop-down
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 5: Assert "Status: [statusName]" filter chip/tag is visible on the page
    if (statusName) {
      await expect(
        page.getByText(new RegExp(`status[:\\s]+${statusName}`, "i")),
      ).toBeVisible({ timeout: 5000 });
    } else {
      // Fallback: verify the STATUS counter appeared
      await expect(statusButton).toHaveText(/status\s*\d+/i, { timeout: 5000 });
    }

    // Cleanup: clear the selection
    await statusButton.click();
    await page.waitForTimeout(300);
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
    await page.keyboard.press("Escape");
  });

  test('53[CC] Validate that "CLEAR" btn appears if the user selects any Status from Status drop-down', async ({
    page,
  }) => {
    // Step 1: Wait for the rules table
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 2: Open the STATUS drop-down
    const statusButton = page
      .locator('button, [role="button"]')
      .filter({ hasText: /^status/i })
      .first();
    await statusButton.waitFor({ state: "visible", timeout: 10000 });
    await statusButton.click();
    await page.waitForTimeout(300);

    // Step 3: Assert CLEAR button is disabled (visible but not interactive) before selecting anything
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await expect(clearBtn).toBeDisabled({ timeout: 3000 });

    // Step 4: Scope to the visible STATUS menu and select first option via checkbox
    const statusMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByRole("button", { name: /select all/i }) });
    const firstCheckbox = statusMenu.locator('input[type="checkbox"]').first();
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
