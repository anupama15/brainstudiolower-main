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

const CC_TEST_RULE = "cc-copyable-rule";

async function ensureAtLeastOneRule(page: Page) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  const rowCount = await page.getByRole("row").count();

  if (rowCount <= 1) {
    console.log("⚠️ No rules found — creating a temporary rule...");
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

/**
 * Opens the "..." context menu for the first data row.
 */
async function openFirstRowMenu(page: Page) {
  const row = page.getByRole("row").nth(1);
  await row.hover();
  await row.locator("button").last().click();
  await page.waitForTimeout(300);
}

/**
 * Sets the "Copyable to other areas" checkbox to the desired state,
 * then ensures the menu is closed before returning.
 */
async function setCopyableState(page: Page, desiredState: boolean) {
  await openFirstRowMenu(page);

  const menuItem = page
    .getByRole("menuitem")
    .filter({ hasText: /copyable to other areas/i });
  const checkbox = menuItem.locator('input[type="checkbox"]');
  const isChecked = await checkbox.isChecked();

  if (isChecked !== desiredState) {
    await menuItem.click();
    await page.waitForTimeout(500);
  }

  // Ensure menu is closed (click may or may not close it)
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
}

test.describe("Rule Copyable to Other Areas", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await ensureAtLeastOneRule(page);
  });

  test("18[CC] Validate that the user can see checkbox Copyable to other areas after clicking on '...'", async ({
    page,
  }) => {
    await openFirstRowMenu(page);

    const menuItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    await expect(menuItem).toBeVisible({ timeout: 10000 });

    const checkbox = menuItem.locator('input[type="checkbox"]');
    await expect(checkbox).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });

  test("19[CC] Validate that the user can turn ON Copyable to other areas checkbox", async ({
    page,
  }) => {
    // Ensure checkbox starts OFF
    await setCopyableState(page, false);

    // Open menu and verify it is currently unchecked
    await openFirstRowMenu(page);
    const menuItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    const checkbox = menuItem.locator('input[type="checkbox"]');
    await expect(checkbox).not.toBeChecked({ timeout: 5000 });

    // Click to turn ON
    await menuItem.click();
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");

    // Re-open and verify checkbox is now ON
    await openFirstRowMenu(page);
    await expect(
      page
        .getByRole("menuitem")
        .filter({ hasText: /copyable to other areas/i })
        .locator('input[type="checkbox"]'),
    ).toBeChecked({ timeout: 5000 });
    await page.keyboard.press("Escape");

    // Cleanup: turn OFF
    await setCopyableState(page, false);
  });

  test("20 [CC] Validate that the user can turn OFF Copyable to other areas checkbox", async ({
    page,
  }) => {
    // Ensure checkbox starts ON
    await setCopyableState(page, true);

    // Open menu and verify it is currently checked
    await openFirstRowMenu(page);
    const menuItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    const checkbox = menuItem.locator('input[type="checkbox"]');
    await expect(checkbox).toBeChecked({ timeout: 5000 });

    // Click to turn OFF
    await menuItem.click();
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");

    // Re-open and verify checkbox is now OFF
    await openFirstRowMenu(page);
    await expect(
      page
        .getByRole("menuitem")
        .filter({ hasText: /copyable to other areas/i })
        .locator('input[type="checkbox"]'),
    ).not.toBeChecked({ timeout: 5000 });
    await page.keyboard.press("Escape");
  });

  test("21Validate that the user is able to see Copy to Area btn if Copyable to other areas checkbox is turned ON", async ({
    page,
  }) => {
    // Ensure copyable is ON
    await setCopyableState(page, true);

    // Open menu and verify "Copy to Area" is present
    await openFirstRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");

    // Cleanup: turn OFF
    await setCopyableState(page, false);
  });

  test("22Validate that the user is NOT able to see Copy to Area btn if Copyable to other areas checkbox is turned OFF", async ({
    page,
  }) => {
    // Ensure copyable is OFF
    await setCopyableState(page, false);

    // Open menu and verify "Copy to Area" is NOT present
    await openFirstRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeHidden({ timeout: 5000 });
    await page.keyboard.press("Escape");
  });
});
