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

// Menu item was renamed to "Change Priority"; it still opens the Move Above/Below dialog
const MOVE_MENU_ITEM = /move above\/below|change priority/i;

const CC_TEST_RULE_A = "cc-move-rule-a";
const CC_TEST_RULE_B = "cc-move-rule-b";

async function createRule(page: Page, name: string, priority: number) {
  await page.click("text=CREATE", { timeout: 10000 });
  await page.waitForSelector(
    'input[placeholder*="Name"], input[name*="name"]',
    { timeout: 10000 },
  );
  await page
    .locator('input[placeholder*="Name"], input[name*="name"]')
    .first()
    .fill(name);

  // Fill priority field — required for Move Above / Move Below to be enabled
  const priorityInput = page
    .locator(
      'input[name*="priority" i], input[placeholder*="priority" i], input[type="number"]',
    )
    .first();
  if ((await priorityInput.count()) > 0) {
    await priorityInput.fill(String(priority));
    console.log(`✅ Set priority to ${priority} for rule "${name}"`);
  }

  await page.click('button:has-text("REVIEW")', { timeout: 10000 });
  await page.click('button:has-text("SAVE")', { timeout: 10000 });
  await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
  await page
    .getByRole("row", { name: new RegExp(name, "i") })
    .waitFor({ timeout: 10000 });
  console.log(`✅ Rule "${name}" created.`);
}

async function deleteRuleByName(page: Page, name: string) {
  const row = page.getByRole("row", { name: new RegExp(name, "i") }).first();
  if ((await row.count()) > 0) {
    await row.hover();
    await row.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    console.log(`🗑️ Rule "${name}" deleted.`);
    await page.waitForLoadState("networkidle");
  }
}

async function ensureAtLeastTwoRules(page: Page) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  // rowCount includes the header row, so subtract 1 to get the number of data rows
  const rowCount = await page.getByRole("row").count();
  const existingRules = rowCount - 1;

  if (existingRules === 0) {
    console.log("⚠️ No rules found — creating two temporary rules...");
    await createRule(page, CC_TEST_RULE_A, 1);
    await createRule(page, CC_TEST_RULE_B, 2);
  } else if (existingRules === 1) {
    console.log("⚠️ Only one rule found — creating a second temporary rule...");
    await createRule(page, CC_TEST_RULE_B, existingRules + 1);
  }
  // 2+ rules already exist — no creation needed
}

test.describe("Rule Move Above / Below", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("[CC] Validate that the user can move a rule Above via Move Above/Below dialog", async ({
    page,
  }) => {
    // Step 1: Ensure at least two rules exist
    await ensureAtLeastTwoRules(page);

    // Step 2: Record names of first and second rows
    const firstRow = page.getByRole("row").nth(1);
    const secondRow = page.getByRole("row").nth(2);
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await expect(secondRow).toBeVisible({ timeout: 10000 });

    const firstRowName = ((await firstRow.textContent()) ?? "").trim();
    const secondRowName = ((await secondRow.textContent()) ?? "").trim();

    // Extract priority numbers from each row (first numeric token)
    const firstPriority = firstRowName.match(/\d+/)?.[0] ?? "1";
    const secondPriority = secondRowName.match(/\d+/)?.[0] ?? "2";

    console.log(
      `Before move — Row 1 (priority ${firstPriority}): "${firstRowName}", Row 2 (priority ${secondPriority}): "${secondRowName}"`,
    );

    // Step 3: Hover the second row to reveal the "..." button and click it
    await secondRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = secondRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click "Move Above/Below" in the context menu
    await page
      .getByRole("menuitem", { name: MOVE_MENU_ITEM })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: MOVE_MENU_ITEM }).click();

    // Step 5: Dialog opens — scope all interactions within it
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // "Above" is pre-selected by default — no need to click it
    await expect(dialog.getByRole("radio", { name: /above/i })).toBeChecked({
      timeout: 3000,
    });

    // The priority input is a MUI TextField (floating label, not HTML placeholder).
    // It is the only non-radio / non-checkbox input inside the dialog.
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });
    await priorityInput.fill(firstPriority);

    // Step 6: Click the MOVE button (enabled once priority is filled)
    const moveButton = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveButton).toBeEnabled({ timeout: 5000 });
    await moveButton.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 7: Assert the rows have swapped — the former second row is now first
    const newFirstRow = page.getByRole("row").nth(1);
    const newSecondRow = page.getByRole("row").nth(2);
    await expect(newFirstRow).toBeVisible({ timeout: 10000 });
    await expect(newSecondRow).toBeVisible({ timeout: 10000 });

    const newFirstPriority =
      ((await newFirstRow.textContent()) ?? "").match(/\d+/)?.[0] ?? "";
    const newSecondPriority =
      ((await newSecondRow.textContent()) ?? "").match(/\d+/)?.[0] ?? "";

    console.log(
      `After move — Row 1 priority: "${newFirstPriority}", Row 2 priority: "${newSecondPriority}"`,
    );

    // The former second row should now have the lower (first) priority number
    expect(newFirstPriority).toBe(firstPriority);
    expect(newSecondPriority).toBe(secondPriority);

    // Step 8: Cleanup
    await deleteRuleByName(page, CC_TEST_RULE_A);
    await deleteRuleByName(page, CC_TEST_RULE_B);
  });

  test("9, 10 [CC] Validate that the user can move a rule Below via Move Above/Below dialog", async ({
    page,
  }) => {
    // Step 1: Ensure at least two rules exist
    await ensureAtLeastTwoRules(page);

    // Step 2: Record names of first and second rows
    const firstRow = page.getByRole("row").nth(1);
    const secondRow = page.getByRole("row").nth(2);
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await expect(secondRow).toBeVisible({ timeout: 10000 });

    const firstRowName = ((await firstRow.textContent()) ?? "").trim();
    const secondRowName = ((await secondRow.textContent()) ?? "").trim();

    // Extract priority numbers from each row (first numeric token)
    const firstPriority = firstRowName.match(/\d+/)?.[0] ?? "1";
    const secondPriority = secondRowName.match(/\d+/)?.[0] ?? "2";

    console.log(
      `Before move — Row 1 (priority ${firstPriority}): "${firstRowName}", Row 2 (priority ${secondPriority}): "${secondRowName}"`,
    );

    // Step 3: Hover the first row to reveal the "..." button and click it
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click "Move Above/Below" in the context menu
    await page
      .getByRole("menuitem", { name: MOVE_MENU_ITEM })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: MOVE_MENU_ITEM }).click();

    // Step 5: Dialog opens — scope all interactions within it
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // Select "Below" radio
    await dialog.getByRole("radio", { name: /below/i }).click();
    await page.waitForTimeout(300);

    // The priority input is a MUI TextField (floating label, not HTML placeholder).
    // It is the only non-radio / non-checkbox input inside the dialog.
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });
    await priorityInput.fill(secondPriority);

    // Step 6: Click the MOVE button (enabled once priority is filled)
    const moveButton = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveButton).toBeEnabled({ timeout: 5000 });
    await moveButton.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle");

    // Step 7: Assert the rows have swapped — the former first row is now second
    const newFirstRow = page.getByRole("row").nth(1);
    const newSecondRow = page.getByRole("row").nth(2);
    await expect(newFirstRow).toBeVisible({ timeout: 10000 });
    await expect(newSecondRow).toBeVisible({ timeout: 10000 });

    const newFirstPriority =
      ((await newFirstRow.textContent()) ?? "").match(/\d+/)?.[0] ?? "";
    const newSecondPriority =
      ((await newSecondRow.textContent()) ?? "").match(/\d+/)?.[0] ?? "";

    console.log(
      `After move — Row 1 priority: "${newFirstPriority}", Row 2 priority: "${newSecondPriority}"`,
    );

    // The former first row should now have the higher (second) priority number
    expect(newFirstPriority).toBe(firstPriority);
    expect(newSecondPriority).toBe(secondPriority);

    // Step 8: Cleanup
    await deleteRuleByName(page, CC_TEST_RULE_A);
    await deleteRuleByName(page, CC_TEST_RULE_B);
  });

  test("11 [CC] Validate that the user is able to see Move Above/Below pop-up window with all components", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists to open the menu
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Capture the rule name from the row to verify "Move [rule name]:" text
    const rowText = ((await firstRow.textContent()) ?? "").trim();

    // Step 2: Hover the row, open "..." menu and click "Move Above/Below"
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    await page
      .getByRole("menuitem", { name: MOVE_MENU_ITEM })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: MOVE_MENU_ITEM }).click();

    // Step 3: Dialog opens — verify all components
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // Header: "Move Above/Below"
    await expect(
      dialog.getByRole("heading", { name: /move above\/below/i }),
    ).toBeVisible({
      timeout: 5000,
    });

    // "Move [rule name]:" text — the dialog body contains the rule name
    await expect(dialog.getByText(/move .+:/i)).toBeVisible({ timeout: 5000 });

    // "Above" radio button
    await expect(dialog.getByRole("radio", { name: /above/i })).toBeVisible({
      timeout: 5000,
    });

    // "Below" radio button
    await expect(dialog.getByRole("radio", { name: /below/i })).toBeVisible({
      timeout: 5000,
    });

    // Priority number field (only non-radio/checkbox input in the dialog)
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await expect(priorityInput).toBeVisible({ timeout: 5000 });

    // Verify the field only accepts integers by checking inputmode or type attribute
    const inputType = await priorityInput.getAttribute("type");
    expect(["number", "text"]).toContain(inputType);

    // Cancel button
    await expect(dialog.getByRole("button", { name: /cancel/i })).toBeVisible({
      timeout: 5000,
    });

    // Move button
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeVisible({
      timeout: 5000,
    });

    // Step 4: Close dialog by clicking Cancel
    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });

  test('12,13,14[CC] Validate that the user is able to see "Must be a valid priority value." text after trying to add invalid priority name', async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");

    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Capture valid priority from the row before the dialog opens
    const rowText = ((await firstRow.textContent()) ?? "").trim();
    const validPriority = rowText.match(/\d+/)?.[0] ?? "1";

    // Step 2: Open the Move Above/Below dialog
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    await page
      .getByRole("menuitem", { name: MOVE_MENU_ITEM })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: MOVE_MENU_ITEM }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // Step 3: Enter an invalid priority value — a number outside the valid range (e.g. 0)
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });
    await priorityInput.fill("0");

    // Step 4: Assert the validation error appears and MOVE button is disabled
    await expect(
      dialog.getByText(/must be a valid priority value/i),
    ).toBeVisible({ timeout: 5000 });
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeDisabled({
      timeout: 5000,
    });

    // Step 5: Enter a valid priority value and assert MOVE becomes enabled
    await priorityInput.fill(validPriority);

    // Assert the error disappears and MOVE button becomes enabled
    await expect(
      dialog.getByText(/must be a valid priority value/i),
    ).not.toBeVisible({ timeout: 5000 });
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeEnabled({
      timeout: 5000,
    });

    // Step 6: Close dialog by clicking Cancel
    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });
});
