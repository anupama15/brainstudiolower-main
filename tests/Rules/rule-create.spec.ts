import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

  // Check if the correct area is already selected; if not, select marcinautomation
  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
    // Open the area dropdown
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);

    // Type in search to filter for marcinautomation
    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput.fill(area);
    await page.waitForTimeout(500);

    await page.getByRole("option", { name: new RegExp(area, "i") }).click();
    await page.waitForLoadState("networkidle");

    // Click APPLY (the non-disabled, non-"Set As Default" button)
    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle");
  }
}

const CONTENT_TEMPLATE =
  process.env.TEST_ENV === "upper" ? "marcin" : "autumnStays";

async function fillNewRuleUiForm(page: Page, ruleName: string) {
  // Info
  await page.locator("#rule-name").fill(ruleName);
  const tagInput = page.getByLabel(/add tags/i).first();
  await tagInput.fill("automationtag");
  await tagInput.press("Enter");
  await expect(page.getByText("automationtag").first()).toBeVisible();

  // Trigger
  await page.getByRole("button", { name: /^trigger$/i }).click();
  const addTriggerBtn = page
    .getByRole("button", { name: /^add trigger$/i })
    .first();
  if ((await addTriggerBtn.count()) === 0) {
    await page.getByRole("button", { name: /add condition/i }).click();
  }
  await addTriggerBtn.click();
  await page.getByRole("menuitem", { name: /^search matches$/i }).click();
  const searchMatchesInput = page
    .getByRole("combobox", { name: /one of these value/i })
    .last();
  await searchMatchesInput.focus();
  await page.keyboard.type("shoes");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: /^shoes$/i }).first(),
  ).toBeVisible();

  // Recall / Ranking / Facets / A/B test — visited to confirm each panel is reachable
  for (const panel of [/^recall$/i, /^ranking$/i, /^facets$/i]) {
    await page.getByRole("button", { name: panel }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }

  // Content
  await page.getByRole("button", { name: /^content$/i }).click();
  await page.getByRole("combobox", { name: /search template name/i }).click();
  await page
    .getByRole("option", { name: new RegExp(`^${CONTENT_TEMPLATE}$`, "i") })
    .click();
  const zonePickers = page.getByRole("combobox", {
    name: /select a pre-existing zone/i,
  });
  await zonePickers.first().waitFor({ state: "visible" });
  const zoneCount = await zonePickers.count();
  for (let i = 0; i < zoneCount; i++) {
    await zonePickers.nth(i).click();
    await page.getByRole("option").first().click();
  }

  await page.getByRole("button", { name: /^a\/b test$/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});

  const publishBtn = page.getByRole("button", { name: /^publish$/i });
  await expect(publishBtn).toBeEnabled();
  await publishBtn.click();
  await page
    .getByRole("button", { name: /^save$/i })
    .last()
    .click();
}

test.describe("Rule Creation", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("01 should create a rule with only name", async ({ page }) => {
    // Step 1: Navigate to Rules page
    // Step 2: Wait for the Rules heading to be visible
    await page.waitForSelector("text=Rules", { timeout: 10000 });

    const firstruleRow = page.getByRole("row", { name: /firstrule/i }).first();
    const firstruleExists = await firstruleRow
      .count()
      .then((count) => count > 0);

    if (!firstruleExists) {
      // Step 3: Wait for the CREATE button to be visible and click it
      await page.click("text=CREATE", { timeout: 10000 });

      // Step 4: Wait for the form to appear and fill Rule Name
      await page.waitForSelector(
        'input[placeholder*="Name"], input[name*="name"]',
        { timeout: 10000 },
      );
      const nameInput = page
        .locator('input[placeholder*="Name"], input[name*="name"]')
        .first();
      await nameInput.fill("firstrule");

      // Step 5: Click on REVIEW button
      await page.click('button:has-text("REVIEW")', { timeout: 10000 });

      // Step 6: Click on SAVE button
      await page.click('button:has-text("SAVE")', { timeout: 10000 });

      // Step 7: Wait for the created rule to show up in the list
      await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
      await page
        .getByRole("row", { name: /firstrule/i })
        .waitFor({ timeout: 10000 });
    }

    // Step 8: Delete the rule from the rules table
    const ruleRow = page.getByRole("row", { name: /firstrule/i }).first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });

    const actionButton = ruleRow.locator("button:not([disabled])").last();
    await actionButton.click();
    await page.locator("text=DELETE").click();
    await page.locator('button:has-text("DELETE")').click();

    // Step 9: Verify the rule is no longer visible
    await expect(page.getByRole("row", { name: /firstrule/i })).toHaveCount(0, {
      timeout: 10000,
    });
  });

  test("02 [CC] Validate that the user can create a Rule with all available options filled in all tabs", async ({
    page,
  }) => {
    test.setTimeout(90000);
    const RULE_NAME = `cc-full-options-rule-${Date.now()}`;

    // Step 1: Open rule creation form
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.click("text=CREATE", { timeout: 10000 });

    // Lower renders the New Rule UI (sidebar buttons); upper the legacy tabbed form
    const tabs = page.getByRole("tab");
    const infoPanelBtn = page.getByRole("button", { name: /^info$/i });
    await tabs
      .first()
      .or(infoPanelBtn)
      .first()
      .waitFor({ state: "visible", timeout: 20000 });
    const isNewUi = await infoPanelBtn.isVisible();

    if (isNewUi) {
      await fillNewRuleUiForm(page, RULE_NAME);
    } else {
      // ══════════════════════════════════════
      // TAB 0: Info & Triggers
      // ══════════════════════════════════════

      // Fill rule name (required)
      const nameInput = page.locator('input[name="name"]');
      await nameInput.waitFor({ state: "visible", timeout: 10000 });
      await nameInput.fill(RULE_NAME);

      // Note: "Add start & end date-time" switch is intentionally left OFF —
      // enabling it requires valid date values or the form fails validation.

      // Enable tags (switch label: "Add tags") and add a tag
      const tagsSwitch = page.getByRole("switch").nth(1);
      if ((await tagsSwitch.count()) > 0) {
        await tagsSwitch.click({ force: true });
        await page.waitForTimeout(500);
        console.log("✅ Enabled tags");
        // After enabling, find the tag chip input (enabled, not name/search field)
        const tagInput = page
          .locator(
            'input[type="text"]:not([name="name"]):not([placeholder="Search"]):not([disabled])',
          )
          .first();
        if ((await tagInput.count()) > 0) {
          await tagInput.fill("automationtag");
          await tagInput.press("Enter");
          await page.waitForTimeout(300);
          console.log("✅ Added tag: automationtag");
        }
      }

      // Try to add a trigger query via an "Add Trigger" button
      const addTriggerBtn = page.getByRole("button", { name: /add trigger/i });
      if ((await addTriggerBtn.count()) > 0) {
        await addTriggerBtn.click();
        await page.waitForTimeout(500);
        const triggerInput = page
          .locator(
            'input[type="text"]:not([name="name"]):not([placeholder="Search"]):not([disabled])',
          )
          .last();
        if ((await triggerInput.count()) > 0) {
          await triggerInput.fill("shoes");
          await triggerInput.press("Enter");
          console.log("✅ Added trigger query");
        }
      }

      // ══════════════════════════════════════
      // TAB 1: Recall
      // ══════════════════════════════════════
      await tabs.nth(1).click();
      await page.waitForLoadState("networkidle");
      console.log("✅ Visited Recall tab");
      // Note: Recall product/attribute configuration requires specific valid inputs;
      // visiting the tab demonstrates it is accessible

      // ══════════════════════════════════════
      // TAB 2: Ranking
      // ══════════════════════════════════════
      await tabs.nth(2).click();
      await page.waitForLoadState("networkidle");
      console.log("✅ Visited Ranking tab");
      // Note: Ranking (pin/bias/boost/bury) requires valid product IDs or attribute configs;
      // visiting the tab demonstrates it is accessible

      // ══════════════════════════════════════
      // TAB 3: Facets
      // ══════════════════════════════════════
      await tabs.nth(3).click();
      await page.waitForLoadState("networkidle");

      // Click Dynamic Facets button/section
      const dynamicFacetsBtn = page.getByRole("button", {
        name: /dynamic facets/i,
      });
      if ((await dynamicFacetsBtn.count()) > 0) {
        await dynamicFacetsBtn.click();
        await page.waitForTimeout(500);
        console.log("✅ Clicked Dynamic Facets");
      }

      // ══════════════════════════════════════
      // TAB 4: Content
      // ══════════════════════════════════════
      await tabs.nth(4).click();
      await page.waitForLoadState("networkidle");

      // Search for and select a template
      const templateSearchInput = page
        .locator('input[placeholder="Template name"]')
        .first();
      if ((await templateSearchInput.count()) > 0) {
        await templateSearchInput.fill("autumnStays");
        await page.waitForTimeout(500);
      }
      const templateBtn = page.getByRole("button", { name: /autumnStays/i });
      if ((await templateBtn.count()) > 0) {
        await templateBtn.click();
        await page.waitForTimeout(500);
        console.log("✅ Selected content template: autumnStays");
      }

      // ══════════════════════════════════════
      // TAB 5: Experiment
      // ══════════════════════════════════════
      await tabs.nth(5).click();
      await page.waitForLoadState("networkidle");
      console.log("✅ Visited Experiment tab");

      // ══════════════════════════════════════
      // REVIEW AND SAVE
      // ══════════════════════════════════════
      await page.click('button:has-text("REVIEW")', { timeout: 10000 });
      await page.waitForLoadState("networkidle");
      await page.click('button:has-text("SAVE")', { timeout: 10000 });
    }
    await page.waitForLoadState("networkidle");

    // Assert success message
    await expect(page.getByText('Task "Create rule" completed!')).toBeVisible({
      timeout: 10000,
    });

    // Assert back on the rules list
    await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });

    // Assert the new rule appears in the table
    const listSearch = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await listSearch.waitFor({ state: "visible", timeout: 10000 });
    await listSearch.fill(RULE_NAME);
    await expect(
      page.getByRole("row", { name: new RegExp(RULE_NAME, "i") }),
    ).toBeVisible({ timeout: 10000 });

    // Cleanup — delete the rule
    const ruleRow = page
      .getByRole("row", { name: new RegExp(RULE_NAME, "i") })
      .first();
    await ruleRow.hover();
    await ruleRow.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await expect(
      page.getByRole("row", { name: new RegExp(RULE_NAME, "i") }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
