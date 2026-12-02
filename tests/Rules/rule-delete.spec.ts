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

  // Unconditionally dismiss any open popover (invisible MuiBackdrop still intercepts pointer events)
  await page.keyboard.press("Escape");
  await page
    .locator("#option-menu")
    .waitFor({ state: "detached", timeout: 3000 })
    .catch(() => {});
  await page.waitForTimeout(200);

  const currentAreaText = await areaDropdown.textContent().catch(() => "");
  if (!currentAreaText?.toLowerCase().includes(area.toLowerCase())) {
    await areaDropdown.click();

    // Use :visible to avoid picking up hidden search inputs from other menus
    const searchInput = page.locator('input[placeholder="Search"]:visible');
    await searchInput
      .waitFor({ state: "visible", timeout: 5000 })
      .catch(async () => {
        await page.keyboard.press("Escape");
        await page
          .locator("#option-menu")
          .waitFor({ state: "detached", timeout: 2000 })
          .catch(() => {});
        await areaDropdown.click();
        await page.waitForTimeout(300);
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

const CC_DELETE_RULE = `cc-delete-rule-${Date.now()}`;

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

async function ensureAtLeastOneRule(page: Page): Promise<string> {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  const firstDataRow = page.getByRole("row").nth(1);
  const rowCount = await page.getByRole("row").count();

  if (rowCount <= 1) {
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
      .fill(CC_DELETE_RULE);
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
    await page
      .getByRole("row", { name: new RegExp(CC_DELETE_RULE, "i") })
      .waitFor({ timeout: 10000 });
    console.log(`✅ Temporary rule "${CC_DELETE_RULE}" created.`);
  }

  return (await firstDataRow.textContent()) ?? "";
}

test.describe("Rule Deletion", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test('37[CC] Validate that the user is able to see Delete btn after clicking on "..."', async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Hover the first data row to reveal the "..." button and click it
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 3: Assert the Delete menu item is visible in the context menu
    const deleteMenuItem = page.getByRole("menuitem", { name: /delete/i });
    await expect(deleteMenuItem).toBeVisible({ timeout: 5000 });

    // Close menu without acting
    await page.keyboard.press("Escape");
  });

  test("38[CC] Validate that the Delete Rule pop-up window appears after clicking on Delete btn", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Hover the first data row and open the "..." context menu
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 3: Click the Delete menu item
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // Step 4: Assert the Delete confirmation pop-up/dialog is visible
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close dialog without acting
    await page.keyboard.press("Escape");
  });

  test("39[CC] Validate that the Delete rule pop-up window has correct content", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists and capture its name
    await ensureAtLeastOneRule(page);

    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });
    const ruleName = ((await anyRuleRow.textContent()) ?? "").trim();

    // Step 2: Hover the row and open the "..." context menu
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 3: Click the Delete menu item
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // Step 4: Assert the dialog is visible
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Step 5: Assert "Are you sure you want to delete [ruleName]?" text is visible
    await expect(
      page.getByText(new RegExp(`are you sure you want to delete`, "i")),
    ).toBeVisible({ timeout: 5000 });

    // Step 6: Assert CANCEL button is visible inside the dialog
    await expect(dialog.getByRole("button", { name: /cancel/i })).toBeVisible({
      timeout: 5000,
    });

    // Step 7: Assert DELETE button is visible inside the dialog
    await expect(dialog.getByRole("button", { name: /delete/i })).toBeVisible({
      timeout: 5000,
    });

    // Close dialog without acting
    await page.keyboard.press("Escape");
  });

  test("40[CC] Validate that the user is able to click on CANCEL btn and the Delete pop-up window will be closed", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Hover the first data row and open the "..." context menu
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 3: Click the Delete menu item
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // Step 4: Assert the dialog is visible
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Step 5: Click the CANCEL button
    await dialog.getByRole("button", { name: /cancel/i }).click();

    // Step 6: Assert the dialog is no longer visible
    await expect(dialog).not.toBeVisible({ timeout: 5000 });

    // Step 7: Assert the rule row is still present (rule was not deleted)
    await expect(anyRuleRow).toBeVisible({ timeout: 5000 });
  });

  test("41[CC] Validate that the user is able to click on DELETE btn and the rule will be deleted", async ({
    page,
  }) => {
    // Step 1: Ensure the target rule exists
    await ensureRuleExists(page, CC_DELETE_RULE);

    // Step 2: Search for the rule by name so it's visible regardless of pagination
    const searchInput = page.locator('input[placeholder*="Search" i]').first();
    await searchInput.waitFor({ state: "visible", timeout: 10000 });
    await searchInput.fill(CC_DELETE_RULE);
    await page.waitForTimeout(500);

    // Step 3: Hover the target rule row and open the "..." context menu
    const ruleRow = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_RULE })
      .first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    await ruleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = ruleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click the Delete menu item
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // Step 5: Confirm deletion by clicking the DELETE button in the dialog
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog.getByRole("button", { name: /delete/i }).click();

    // Step 6: Assert the rule text is no longer visible
    await expect(page.getByText(CC_DELETE_RULE).first()).toHaveCount(0, {
      timeout: 10000,
    });
  });

  test('42[CC] Validate that the user is able to see Task "Remove rule [ruleName]" completed! text after successful deletion', async ({
    page,
  }) => {
    // Step 1: Ensure the target rule exists
    await ensureRuleExists(page, CC_DELETE_RULE);

    // Step 2: Search for the rule so it's visible regardless of pagination
    const searchInput = page.locator('input[placeholder*="Search" i]').first();
    await searchInput.waitFor({ state: "visible", timeout: 10000 });
    await searchInput.fill(CC_DELETE_RULE);
    await page.waitForTimeout(500);

    // Step 3: Hover the target rule row and open the "..." context menu
    const ruleRow = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_RULE })
      .first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    await ruleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = ruleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click the Delete menu item
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // Step 5: Confirm deletion by clicking the DELETE button in the dialog
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog.getByRole("button", { name: /delete/i }).click();

    // Step 6: Assert the success toast message is visible
    await expect(
      page.getByText(
        new RegExp(`Task "Remove rule ${CC_DELETE_RULE}" completed!`, "i"),
      ),
    ).toBeVisible({ timeout: 10000 });
  });
});
