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

const CC_TEST_RULE = "cc-test-rule";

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
      .fill(CC_TEST_RULE);
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
    await page
      .getByRole("row", { name: new RegExp(CC_TEST_RULE, "i") })
      .waitFor({ timeout: 10000 });
    console.log(`✅ Temporary rule "${CC_TEST_RULE}" created.`);
  }

  return (await firstDataRow.textContent()) ?? "";
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function deleteRuleByName(page: Page, name: string) {
  const row = page
    .getByRole("row", { name: new RegExp(escapeRegExp(name), "i") })
    .first();
  if ((await row.count()) > 0) {
    await row.hover();
    await row.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    // Leaving before the toast can abort the delete
    await page
      .getByText(/Task "Remove rules?.*" completed!/i)
      .first()
      .waitFor({ state: "visible", timeout: 15000 });
    console.log(`🗑️ Rule "${name}" deleted.`);
  }
}

test.describe("Rule Duplication", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test('5,6,7[CC] Validate that the user can duplicate Rule via clicking on "..." -> Duplicate', async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Get the first data row and record its name
    const anyRuleRow = page.getByRole("row").nth(1);
    await expect(anyRuleRow).toBeVisible({ timeout: 10000 });
    const originalName = ((await anyRuleRow.textContent()) ?? "").trim();

    // Step 3: Hover the row to reveal the "..." button and click it
    await anyRuleRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = anyRuleRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click "Duplicate" in the context menu
    await page.getByRole("menuitem", { name: /duplicate/i }).waitFor({
      state: "visible",
      timeout: 5000,
    });
    await page.getByRole("menuitem", { name: /duplicate/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 5: Assert the rule editor opened with the name pre-filled as <originalName>_COPY[n]
    const nameInput = page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first();
    await nameInput.waitFor({ state: "visible", timeout: 10000 });
    await expect(nameInput).toHaveValue(new RegExp(`_COPY\\d*$`, "i"), {
      timeout: 5000,
    });
    // Capture the actual generated copy name for later assertions
    const generatedName = await nameInput.inputValue();
    // Make the name unique (leftover copies cause "Create rule" failed) and keep it within the 80-char max
    const suffix = generatedName.match(/_COPY\d*$/i)![0];
    const uniquePart = `-${Date.now() % 100000}`;
    const expectedCopyName =
      generatedName
        .slice(0, -suffix.length)
        .slice(0, 80 - suffix.length - uniquePart.length) +
      uniquePart +
      suffix;
    await nameInput.fill(expectedCopyName);

    // Step 6: Click REVIEW (legacy form) or Publish (New Rule UI)
    await page
      .getByRole("button", { name: /^(review|publish)$/i })
      .first()
      .click({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Step 7: Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Step 8: Assert confirmation message
    await expect(page.getByText('Task "Create rule" completed!')).toBeVisible({
      timeout: 10000,
    });

    // Step 9: Assert back on the rules list
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });

    // Step 10: Assert the duplicated rule with _COPY name is visible in the table
    await expect(
      page.getByRole("row", {
        name: new RegExp(escapeRegExp(expectedCopyName), "i"),
      }),
    ).toBeVisible({ timeout: 10000 });

    // Step 11: Cleanup — delete the duplicated _COPY rule and any temporary rule
    await deleteRuleByName(page, expectedCopyName);
    await deleteRuleByName(page, CC_TEST_RULE);
  });
});
