import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");

  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();

  await areaDropdown
    .waitFor({ state: "visible", timeout: 15000 })
    .catch(() => {});
  const currentAreaText = await areaDropdown.textContent().catch(() => "");
  if (!currentAreaText?.toLowerCase().includes(area.toLowerCase())) {
    await areaDropdown.click();

    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput
      .waitFor({ state: "visible", timeout: 5000 })
      .catch(async () => {
        await areaDropdown.click();
      });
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

const CC_TEST_RULE = "cc-test-rule";

async function ensureAtLeastOneRule(page: Page): Promise<string> {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  // Check if any data row exists (nth(1) skips the header)
  const firstDataRow = page.getByRole("row").nth(1);
  const rowCount = await page.getByRole("row").count();

  // If only the header row exists (count === 1) or the first data row contains no rule name, create one
  const hasRules = rowCount > 1;
  if (!hasRules) {
    console.log(
      "⚠️ No rules found — creating a temporary rule for CC tests...",
    );
    await page.click("text=CREATE", { timeout: 10000 });
    await page.waitForSelector(
      'input[placeholder*="Name"], input[name*="name"]',
      { timeout: 10000 },
    );
    await page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first()
      .fill(CC_TEST_RULE);
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
    await page
      .getByRole("row", { name: new RegExp(CC_TEST_RULE, "i") })
      .waitFor({ timeout: 10000 });
    console.log(`✅ Temporary rule "${CC_TEST_RULE}" created.`);
  }

  const nameText = await firstDataRow.textContent();
  return nameText ?? "";
}

async function cleanupCCTestRule(page: Page) {
  const ccRow = page
    .getByRole("row", { name: new RegExp(CC_TEST_RULE, "i") })
    .first();
  if ((await ccRow.count()) > 0) {
    await ccRow.hover();
    await ccRow.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    console.log(`🗑️ Temporary rule "${CC_TEST_RULE}" deleted.`);
  }
}

test.describe("Rule Editing", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("should edit a rule name", async ({ page }) => {
    // Step 1: Wait for the Rules heading to be visible
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Cleanup: use search filter to find and delete ALL leftover editrule / editrule-updated
    // rows across all pages (the rule may live on page 2+ when many rules exist)
    const searchFilter = page.locator('input[placeholder*="Search" i]').first();
    for (const nameToDelete of ["editrule-updated", "editrule"]) {
      if ((await searchFilter.count()) > 0) {
        await searchFilter.fill(nameToDelete);
        // Wait for the search to settle — on upper env the filter is a network
        // call, so networkidle is more reliable than a fixed timeout.
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(500);
      }
      for (let attempt = 0; attempt < 5; attempt++) {
        const freshRow = page
          .getByRole("row", { name: new RegExp(nameToDelete, "i") })
          .first();
        // Check visibility (not just DOM presence) — filtered-out rows may
        // remain in the DOM but be hidden via CSS.
        const rowVisible = await freshRow.isVisible().catch(() => false);
        if (!rowVisible) break;
        await freshRow.scrollIntoViewIfNeeded();
        await freshRow.hover();
        await page.waitForTimeout(500);
        const actionBtn = freshRow.locator("button").last();
        await actionBtn.waitFor({ state: "visible", timeout: 5000 });
        await actionBtn.click();
        await page
          .getByRole("menuitem", { name: /delete/i })
          .waitFor({ state: "visible", timeout: 5000 });
        await page.getByRole("menuitem", { name: /delete/i }).click();
        const dialog = page.getByRole("dialog");
        await dialog.waitFor({ state: "visible", timeout: 5000 });
        await dialog.getByRole("button", { name: /delete/i }).click();
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(500);
      }
    }
    if ((await searchFilter.count()) > 0) {
      await searchFilter.clear();
      await page.waitForLoadState("networkidle").catch(() => {});
    }

    // Step 2: Create a fresh "editrule"
    await page.click("text=CREATE", { timeout: 10000 });

    await page.waitForSelector(
      'input[placeholder*="Name"], input[name*="name"]',
      { timeout: 10000 },
    );
    await page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first()
      .fill("editrule");

    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await page
      .getByRole("row", { name: /editrule/i })
      .first()
      .waitFor({ timeout: 20000 });

    // Step 3: Click the rule row to open the right-side detail panel
    const ruleRow = page.getByRole("row", { name: /editrule/i }).first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    await ruleRow.click();

    // Step 4: Wait for the right-side modal / detail panel and click "Edit Rule"
    const editRuleBtn = page.getByRole("button", { name: /edit rule/i });
    await editRuleBtn.waitFor({ state: "visible", timeout: 10000 });
    await editRuleBtn.click();

    // Step 5: Wait for the edit form to appear
    await page.waitForSelector(
      'input[placeholder*="Name"], input[name*="name"]',
      { timeout: 10000 },
    );

    // Step 6: Update the rule name
    const nameInput = page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first();
    await nameInput.clear();
    await nameInput.fill("editrule-updated");

    // Step 7: Click REVIEW and SAVE
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });

    // Step 8: Verify the updated rule appears in the list
    await page.waitForLoadState("networkidle");
    // Wait for the rules-list search filter to become visible (confirms we're back on the list page)
    const verifyFilter = page.locator('input[placeholder*="Search" i]').first();
    await verifyFilter.waitFor({ state: "visible", timeout: 15000 });
    await verifyFilter.fill("editrule-updated");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("row", { name: /editrule-updated/i }),
    ).toBeVisible({ timeout: 10000 });

    // Step 9: Cleanup — delete the updated rule
    const updatedRuleRow = page
      .getByRole("row", { name: /editrule-updated/i })
      .first();
    await updatedRuleRow.hover();
    await page.waitForTimeout(200);
    const actionButton = updatedRuleRow.locator("button").last();
    await actionButton.waitFor({ state: "visible", timeout: 5000 });
    await actionButton.click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const deleteDialog = page.getByRole("dialog");
    await deleteDialog.waitFor({ state: "visible", timeout: 5000 });
    await deleteDialog.getByRole("button", { name: /delete/i }).click();

    // Step 10: Verify the rule is no longer visible
    await expect(
      page.getByRole("row", { name: /editrule-updated/i }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test("1[CC] Validate that the user can open existing Rule by clicking on it (the whole line has to be clickable) and go through all the tabs", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists in the table
    await ensureAtLeastOneRule(page);

    // Step 2: Find the first data row
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });

    // Step 3: Note the first row is present before opening it
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });

    // Step 4: Click the entire row to open the right-side detail panel
    await anyRuleRow.hover();
    await anyRuleRow.click();
    await page.waitForTimeout(500);

    // Step 5: Click "EDIT RULE" in the detail panel to open the full editor
    const editRuleBtn = page.getByRole("button", { name: /edit rule/i });
    await editRuleBtn.waitFor({ state: "visible", timeout: 10000 });
    await editRuleBtn.click();
    await page.waitForLoadState("networkidle");

    // Step 6: Find all tabs and click through each one
    const tabs = page.getByRole("tab");
    // Wait for at least one tab to be visible before counting
    await tabs.first().waitFor({ state: "visible", timeout: 20000 });
    const tabCount = await tabs.count();
    expect(tabCount).toBeGreaterThan(0);

    for (let i = 0; i < tabCount; i++) {
      const tab = tabs.nth(i);
      const tabName = await tab.textContent();
      await tab.click();
      await page.waitForLoadState("networkidle");
      await expect(tab).toHaveAttribute("aria-selected", "true", {
        timeout: 5000,
      });
      console.log(`✅ Tab clicked and active: ${tabName?.trim()}`);
    }

    // Step 7: Click CANCEL to exit without making any changes
    await page.getByRole("button", { name: /cancel/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 8: Assert we are back on the rules list
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });

    // Step 9: Assert the rule we opened is still visible in the table
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 10: Cleanup temporary rule if it was created for this test
    await cleanupCCTestRule(page);
  });

  test('2[CC] Validate that the user can JUST open existing Rule by clicking on "..." -> "Edit" btn and close Rule without changes and without any confirmation modal window', async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists in the table
    await ensureAtLeastOneRule(page);

    // Step 2: Find the first data row
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });

    // Step 3: Record the rule name before opening it
    const ruleName = await anyRuleRow.textContent();

    // Step 4: Hover the row to reveal the "..." (three dots) action button, then click it
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 5: Wait for the context menu to open and click "Edit"
    await page.getByRole("menuitem", { name: /edit/i }).waitFor({
      state: "visible",
      timeout: 5000,
    });
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 6: Verify the rule editor opened
    await expect(page).not.toHaveURL(/\/rules$/, { timeout: 10000 });
    await page.getByRole("button", { name: /cancel/i }).waitFor({
      state: "visible",
      timeout: 10000,
    });

    // Step 7: Click Cancel without making any changes
    await page.getByRole("button", { name: /cancel/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 8: Assert no confirmation modal appeared — we should be back on the rules list immediately
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Step 9: Assert the rule we opened is still visible in the table
    // Use toHaveText (retries internally) to handle tag column re-rendering delay on page return
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });
    await expect(firstDataRow).toHaveText(ruleName!, { timeout: 10000 });

    // Step 10: Cleanup temporary rule if it was created for this test
    await cleanupCCTestRule(page);
  });

  test("3[CC] Validate that the user can open existing Rule, edit Rule and close Rule without changes and WITH confirmation modal window", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists in the table
    await ensureAtLeastOneRule(page);

    // Step 2: Find the first data row
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });

    // Step 3: Click the row to open the right-side detail panel, then click EDIT RULE
    await anyRuleRow.hover();
    await anyRuleRow.click();
    await page.waitForTimeout(500);
    const editRuleBtn = page.getByRole("button", { name: /edit rule/i });
    await editRuleBtn.waitFor({ state: "visible", timeout: 10000 });
    await editRuleBtn.click();
    await page.waitForLoadState("networkidle");

    // Step 4: Wait for the name input to be visible and make a change
    const nameInput = page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first();
    await nameInput.waitFor({ state: "visible", timeout: 10000 });
    await nameInput.fill("temp-edited-name");

    // Step 5: Click Cancel — a confirmation modal should appear because we made a change
    await page.getByRole("button", { name: /cancel/i }).click();

    // Step 6: Assert the confirmation modal is visible and contains expected text
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 10000 });
    await expect(modal).toContainText("You have made some changes");
    await expect(modal).toContainText(
      "Do you want to discard all the changes you have made?",
    );
    await expect(modal).toContainText("This cannot be reversed.");

    // Step 7: Click "Discard Changes" in the modal
    await page.getByRole("button", { name: /discard/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 8: Assert we are back on the rules list
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });

    // Step 9: Assert the original rule is still in the table
    const firstDataRow = page.getByRole("row").nth(1);
    await expect(firstDataRow).toBeVisible({ timeout: 10000 });

    // Step 10: Cleanup temporary rule if it was created for this test
    await cleanupCCTestRule(page);
  });

  test("4[CC] Validate that the user can open Rule, edit Rule and save Rule with changes and WITH confirmation message", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists in the table
    await ensureAtLeastOneRule(page);

    // Step 2: Find the first data row and record its original name
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });

    // Step 3: Click the row to open the right-side detail panel, then click EDIT RULE
    await anyRuleRow.hover();
    await anyRuleRow.click();
    await page.waitForTimeout(500);
    const editRuleBtn = page.getByRole("button", { name: /edit rule/i });
    await editRuleBtn.waitFor({ state: "visible", timeout: 10000 });
    await editRuleBtn.click();
    await page.waitForLoadState("networkidle");

    // Step 4: Wait for the name input and change only the last character
    const nameInput = page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first();
    await nameInput.waitFor({ state: "visible", timeout: 10000 });
    const currentName = await nameInput.inputValue();
    const updatedName =
      currentName.slice(0, -1) + (currentName.slice(-1) === "x" ? "y" : "x");
    await nameInput.clear();
    await nameInput.fill(updatedName);

    // Step 5: Click REVIEW to proceed to the review/save screen
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 6: Click SAVE to confirm the changes
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 7: Assert the confirmation message 'Task "Update rule" completed!' is visible
    await expect(page.getByText('Task "Update rule" completed!')).toBeVisible({
      timeout: 10000,
    });

    // Step 8: Assert we are back on the rules list
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });

    // Step 9: Assert the updated rule name is visible in the table
    await expect(
      page.getByRole("row", { name: new RegExp(updatedName, "i") }),
    ).toBeVisible({ timeout: 10000 });
  });
});
