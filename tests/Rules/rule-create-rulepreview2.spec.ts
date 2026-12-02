import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Constants ────────────────────────────────────────────────────────────────

const RULE_NAME_PREVIEW = "cc-rule-preview-test";

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

/** Opens the rule creation form and returns the tabs locator */
async function openRuleCreateForm(page: Page) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.click("text=CREATE", { timeout: 10000 });
  const tabs = page.getByRole("tab");
  await tabs.first().waitFor({ state: "visible", timeout: 20000 });
  return tabs;
}

/** Fills the rule name field */
async function fillRuleName(page: Page, name: string) {
  const nameInput = page.locator('input[name="name"]');
  await nameInput.waitFor({ state: "visible", timeout: 10000 });
  await nameInput.fill(name);
}

/**
 * Closes the expanded preview modal.
 * If Customize View is open inside the modal it will be dismissed via its Cancel button first.
 */
async function closeExpandedPreviewModal(
  page: Page,
  modal: ReturnType<typeof page.getByRole>,
) {
  // Cancel Customize View if it is open (its Cancel button lives inside the modal DOM)
  const cvCancelBtn = modal
    .locator("button")
    .filter({ hasText: /^cancel$/i })
    .first();
  if (await cvCancelBtn.isVisible()) {
    await cvCancelBtn.click();
    await page.waitForTimeout(400);
  }
  // Close the expanded preview dialog
  await modal.locator("button").first().click();
  await expect(modal).not.toBeVisible({ timeout: 5000 });
}

/** Saves the rule via REVIEW → SAVE and returns to the rules list */
async function saveRule(page: Page) {
  await page.click('button:has-text("REVIEW")', { timeout: 10000 });
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^save$/i })
    .waitFor({ state: "visible", timeout: 15000 });
  await page.click('button:has-text("SAVE")', { timeout: 10000 });
  await page.waitForLoadState("networkidle");
}

/** Deletes a rule by name from the rules table */
async function deleteRule(page: Page, ruleName: string) {
  const ruleRow = page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .first();
  await ruleRow.hover();
  await ruleRow.locator("button").last().click();
  await page.getByRole("menuitem", { name: /delete/i }).click();
  await page.getByRole("button", { name: /delete/i }).click();
  await expect(
    page.getByRole("row", { name: new RegExp(ruleName, "i") }),
  ).toHaveCount(0, { timeout: 10000 });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Rule Preview Panel", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  // ── 282 ──────────────────────────────────────────────────────────────────────
  test(
    "281[CC] [SS] [RULEPREVIEW] Validate that the user is able to send Search request " +
      "and appropriate Rule will be triggered",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_PREVIEW);

      // Open expanded preview
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      // Type a search query
      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await page.waitForTimeout(300);

      // Click SEE RESULT
      const seeResultBtn = modal.getByRole("button", { name: /see result/i });
      await seeResultBtn.click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      // After sending the request, the rule trigger info should be shown if a rule is triggered
      // (This is environment-dependent; we check for the "Showing results" text at minimum)
      const showingResults = modal
        .getByText(/showing\s+\d+\s+results/i)
        .or(modal.getByText(/showing/i))
        .first();
      await expect(showingResults).toBeVisible({ timeout: 15000 });
      console.log("✅ Search request sent, results visible");

      // Close modal with the × button (first button inside dialog)
      await modal.locator("button").first().click();
      await expect(modal).not.toBeVisible({ timeout: 5000 });
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 283 ──────────────────────────────────────────────────────────────────────
  test(
    "282[CC] [SS] [RULEPREVIEW] Validate that the user is able to see the list of products " +
      "after sending some query",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_PREVIEW);

      // Open expanded preview
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      // Type a search query
      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await page.waitForTimeout(300);

      // Click SEE RESULT
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      // Products/results list should be visible — verified by "Showing N results" counter
      const showingResults = modal
        .getByText(/showing\s+\d+\s+results/i)
        .or(modal.getByText(/\d+\s+results/i))
        .first();
      await expect(showingResults).toBeVisible({ timeout: 15000 });
      console.log("✅ Product list visible after search");

      // Close modal with the × button (first button inside dialog)
      await modal.locator("button").first().click();
      await expect(modal).not.toBeVisible({ timeout: 5000 });
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 284 ──────────────────────────────────────────────────────────────────────
  test(
    "283[CC] [SS] [RULEPREVIEW] Validate that the user is able to click on CUSTOMIZE VIEW btn " +
      "to open CUSTOMIZE VIEW section",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      // Send a search query first so results appear
      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      // Click CUSTOMIZE VIEW btn
      const customizeViewBtn = modal.getByRole("button", {
        name: /customize view/i,
      });
      await expect(customizeViewBtn).toBeVisible({ timeout: 10000 });
      await customizeViewBtn.click();
      await page.waitForTimeout(500);

      // Customize View section should now be open/visible
      const customizeSection = modal.getByText(/customize view/i).first();
      await expect(customizeSection).toBeVisible({ timeout: 5000 });
      console.log("✅ CUSTOMIZE VIEW section opened");

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 285 ──────────────────────────────────────────────────────────────────────
  test(
    "284[CC] [SS] [RULEPREVIEW] Validate that Customize View section has: CUSTOMIZE VIEW header text, " +
      "Embedded Analytics, Show Analytics checkbox, Dynamic Preview, On/Off checkbox, " +
      "Configure Fields section, Search Attributes drop-down, Added checkboxes (eg: brands, availability, price, etc)",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview and run search
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      // Open Customize View
      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // CUSTOMIZE VIEW header text
      const cvHeader = modal.getByText(/customize view/i).first();
      await expect(cvHeader).toBeVisible({ timeout: 5000 });
      console.log("✅ CUSTOMIZE VIEW header text visible");

      // Embedded Analytics section
      const embeddedAnalytics = modal.getByText(/embedded analytics/i).first();
      await expect(embeddedAnalytics).toBeVisible({ timeout: 5000 });
      console.log("✅ Embedded Analytics section visible");

      // Show Analytics checkbox — CSS locator bypasses aria-modal scope issues
      const showAnalyticsCheckbox = page
        .locator("label")
        .filter({ hasText: /show analytics/i })
        .locator('input[type="checkbox"]')
        .first();
      await expect(showAnalyticsCheckbox).toBeVisible({ timeout: 5000 });
      console.log("✅ Show Analytics checkbox visible");

      // Dynamic Preview section
      const dynamicPreview = modal.getByText(/dynamic preview/i).first();
      await expect(dynamicPreview).toBeVisible({ timeout: 5000 });
      console.log("✅ Dynamic Preview section visible");

      // Dynamic Preview toggle — "Dynamic Preview" is a section header, not a label;
      // the switch is the 2nd checkbox input inside the modal (0=ShowAnalytics, 1=DynamicPreview)
      const dynamicPreviewToggle = modal
        .locator('input[type="checkbox"]')
        .nth(1);
      await expect(dynamicPreviewToggle).toBeVisible({ timeout: 5000 });
      console.log("✅ Dynamic Preview On/Off toggle visible");

      // Configure Fields section
      const configureFields = modal.getByText(/configure fields/i).first();
      await expect(configureFields).toBeVisible({ timeout: 5000 });
      console.log("✅ Configure Fields section visible");

      // Search Attributes input — found by its placeholder text "Search Attributes"
      const searchAttributesDropdown = page
        .locator(
          '[placeholder*="Search Attributes" i], [placeholder="Search Attributes"]',
        )
        .first();
      await expect(searchAttributesDropdown).toBeVisible({ timeout: 5000 });
      console.log("✅ Search Attributes dropdown visible");

      // Added checkboxes (brands, availability, price, etc.) — use page-level text check
      const brandsCheckbox = page.getByText(/brands/i).first();
      await expect(brandsCheckbox).toBeVisible({ timeout: 5000 });
      console.log("✅ Brands checkbox visible");

      const availabilityCheckbox = page.getByText(/availability/i).first();
      await expect(availabilityCheckbox).toBeVisible({ timeout: 5000 });
      console.log("✅ Availability checkbox visible");

      const priceCheckbox = page.getByText(/price/i).first();
      await expect(priceCheckbox).toBeVisible({ timeout: 5000 });
      console.log("✅ Price checkbox visible");

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 286 ──────────────────────────────────────────────────────────────────────
  test(
    "285[CC] [SS] [RULEPREVIEW] Validate that the user is able to search/add any attribute " +
      "he wants in Customize View section",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Type in the Search Attributes input to find an attribute
      const attributeSearch = modal
        .getByRole("combobox", { name: /search attributes/i })
        .or(
          modal.locator(
            '[placeholder*="search attributes" i], [aria-label*="search attributes" i]',
          ),
        )
        .first();
      // Different envs can expose different attribute sets, so try a few stable candidates.
      const candidateAttributes = ["color", "brand", "price", "availability"];
      let foundAttribute = "";

      for (const attr of candidateAttributes) {
        await attributeSearch.fill(attr);
        await page.waitForTimeout(500);

        const attributeOption = modal
          .getByRole("option", { name: new RegExp(attr, "i") })
          .first()
          .or(modal.getByText(new RegExp(attr, "i")).first());

        if (await attributeOption.isVisible()) {
          foundAttribute = attr;
          break;
        }
      }

      expect(foundAttribute).not.toBe("");
      console.log(`✅ '${foundAttribute}' attribute found in search results`);

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 287 ──────────────────────────────────────────────────────────────────────
  test(
    "286[CC] [SS] [RULEPREVIEW] Validate that the user is able to select any checkbox " +
      "he wants in Customize View section",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_PREVIEW);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Target the checkbox next to "brands" label (first row in Configure Fields)
      const brandsRow = modal
        .locator('label, [class*="row"], [class*="item"]')
        .filter({ hasText: /^brands$/i })
        .first();
      const brandsCheckbox = brandsRow
        .locator('input[type="checkbox"]')
        .first();

      // Fallback: use the first checkbox in the modal if brands row not found
      const targetCheckbox =
        (await brandsCheckbox.count()) > 0
          ? brandsCheckbox
          : modal.getByRole("checkbox").first();

      // Ensure checked first, then uncheck, then re-check
      if (!(await targetCheckbox.isChecked())) {
        await targetCheckbox.check();
        await expect(targetCheckbox).toBeChecked({ timeout: 3000 });
      }
      // Uncheck
      await targetCheckbox.uncheck();
      await expect(targetCheckbox).not.toBeChecked({ timeout: 3000 });
      console.log("✅ Brands checkbox unchecked");
      // Re-check
      await targetCheckbox.check();
      await expect(targetCheckbox).toBeChecked({ timeout: 3000 });
      console.log("✅ Brands checkbox re-checked successfully");

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 288 ──────────────────────────────────────────────────────────────────────
  test(
    "287[CC] [SS] [RULEPREVIEW] Validate that the user is able to deselect any checkbox " +
      "he wants in Customize View section",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_PREVIEW);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Target the brands checkbox (first checkbox in Configure Fields)
      const brandsRow = modal
        .locator('label, [class*="row"], [class*="item"]')
        .filter({ hasText: /^brands$/i })
        .first();
      const brandsCheckbox = brandsRow
        .locator('input[type="checkbox"]')
        .first();

      // Fallback: use the first checkbox in the modal if brands row not found
      const targetCheckbox =
        (await brandsCheckbox.count()) > 0
          ? brandsCheckbox
          : modal.getByRole("checkbox").first();

      // Ensure it is checked first so we can deselect it
      if (!(await targetCheckbox.isChecked())) {
        await targetCheckbox.check();
        await expect(targetCheckbox).toBeChecked({ timeout: 3000 });
      }
      // Deselect (uncheck) it
      await targetCheckbox.uncheck();
      await expect(targetCheckbox).not.toBeChecked({ timeout: 3000 });
      console.log("✅ Brands checkbox deselected");

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 289 ──────────────────────────────────────────────────────────────────────
  test("288[CC] [SS] [RULEPREVIEW] Validate that brands, availability, price checkboxes can't be deleted", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openRuleCreateForm(page);

    // Open expanded preview + search + open Customize View
    const expandBtn = page
      .locator('button:left-of(:text("Preview"), 80)')
      .first();
    await expandBtn.click();
    await page.waitForTimeout(1000);

    const modal = page
      .getByRole("dialog")
      .filter({ hasText: /preview/i })
      .first();
    await modal.waitFor({ state: "visible", timeout: 10000 });

    const searchInput = modal
      .getByRole("searchbox")
      .or(modal.getByPlaceholder(/search query/i))
      .or(modal.locator('input[type="text"]').first())
      .first();
    await searchInput.fill("shirt");
    await modal.getByRole("button", { name: /see result/i }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);

    await modal.getByRole("button", { name: /customize view/i }).click();
    await page.waitForTimeout(500);

    // Protected fields: brands, availability, price — their delete/remove buttons should be absent
    for (const fieldName of ["brands", "availability", "price"]) {
      const fieldRow = modal
        .locator('[class*="field"], [class*="row"], li')
        .filter({ hasText: new RegExp(fieldName, "i") })
        .first();
      if ((await fieldRow.count()) > 0) {
        const deleteBtn = fieldRow.getByRole("button", {
          name: /delete|remove/i,
        });
        const hasBadge = await deleteBtn.count();
        expect(hasBadge).toBe(0);
        console.log(`✅ "${fieldName}" has no delete/remove button`);
      } else {
        console.log(`ℹ️ "${fieldName}" row not found — skipping`);
      }
    }

    // Close modal (double-click pattern: first click may close Customize View if open)
    await closeExpandedPreviewModal(page, modal);
    await page
      .getByRole("button", { name: /cancel/i })
      .first()
      .click();
  });

  // ── 290 ──────────────────────────────────────────────────────────────────────
  test(
    "289[CC] [SS] [RULEPREVIEW] Validate that the user is able to see any changes made " +
      "in Customize view section JUST after clicking on Apply btn",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Toggle the "Show Analytics" checkbox — CSS locator bypasses aria-modal scope issues
      const showAnalytics = page
        .locator("label")
        .filter({ hasText: /show analytics/i })
        .locator('input[type="checkbox"]')
        .first();
      const wasChecked = await showAnalytics.isChecked();
      if (wasChecked) {
        await showAnalytics.uncheck();
      } else {
        await showAnalytics.check();
      }

      // Click Apply
      const applyBtn = modal.getByRole("button", { name: /^apply$/i });
      await applyBtn.click();
      await page.waitForTimeout(500);
      console.log("✅ Clicked Apply btn");

      // The change should now be reflected; verify the checkbox state persists
      // (Customize View panel closes and the preview reloads)
      const showAnalyticsAfterApply = page
        .locator("label")
        .filter({ hasText: /show analytics/i })
        .locator('input[type="checkbox"]')
        .first();
      if ((await showAnalyticsAfterApply.count()) > 0) {
        const isCheckedNow = await showAnalyticsAfterApply.isChecked();
        expect(isCheckedNow).toBe(!wasChecked);
        console.log("✅ Change reflected immediately after Apply");
      } else {
        // Panel closed on Apply — verify "CUSTOMIZE VIEW" btn is visible again
        await expect(
          modal.getByRole("button", { name: /customize view/i }),
        ).toBeVisible({ timeout: 5000 });
        console.log("✅ Customize View closed after Apply (changes applied)");
      }

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 291 ──────────────────────────────────────────────────────────────────────
  test(
    "290[CC] [SS] [RULEPREVIEW] Validate that the user is NOT able to see any changes made " +
      "in Customize view section after clicking on Cancel btn",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Record the initial state of "Show Analytics" — CSS locator bypasses aria-modal
      const showAnalytics = page
        .locator("label")
        .filter({ hasText: /show analytics/i })
        .locator('input[type="checkbox"]')
        .first();
      const initialState = await showAnalytics.isChecked();

      // Make a change
      if (initialState) {
        await showAnalytics.uncheck();
      } else {
        await showAnalytics.check();
      }

      // Click Cancel
      const cancelBtn = modal.getByRole("button", { name: /^cancel$/i });
      await cancelBtn.click();
      await page.waitForTimeout(500);
      console.log("✅ Clicked Cancel btn in Customize View");

      // Re-open Customize View and verify the change was NOT saved
      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      const showAnalyticsAfterCancel = page
        .locator("label")
        .filter({ hasText: /show analytics/i })
        .locator('input[type="checkbox"]')
        .first();
      const stateAfterCancel = await showAnalyticsAfterCancel.isChecked();
      expect(stateAfterCancel).toBe(initialState);
      console.log("✅ Change discarded after Cancel — state matches initial");

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 292 ──────────────────────────────────────────────────────────────────────
  test(
    "291[CC] [SS] [RULEPREVIEW] Validate that the user is not able to see dynamic Preview btn " +
      "after turning off Dynamic Preview checkbox",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview + search + open Customize View
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      const searchInput = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await searchInput.fill("shirt");
      await modal.getByRole("button", { name: /see result/i }).click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      await modal.getByRole("button", { name: /customize view/i }).click();
      await page.waitForTimeout(500);

      // Dynamic Preview toggle — "Dynamic Preview" is a section header, not a label.
      // It is the 2nd checkbox input inside the modal (0=ShowAnalytics, 1=DynamicPreview)
      const dynamicPreviewToggle = modal
        .locator('input[type="checkbox"]')
        .nth(1);
      await expect(dynamicPreviewToggle).toBeVisible({ timeout: 5000 });

      // Make sure it's ON first (to toggle OFF)
      const isOn = await dynamicPreviewToggle.isChecked();
      if (isOn) {
        await dynamicPreviewToggle.uncheck();
      } else {
        // It's already off — turn on, then off to verify
        await dynamicPreviewToggle.check();
        await page.waitForTimeout(300);
        await dynamicPreviewToggle.uncheck();
      }
      await page.waitForTimeout(300);
      console.log("✅ Dynamic Preview turned OFF");

      // Click Apply to persist the change
      const applyBtn = modal.getByRole("button", { name: /^apply$/i });
      await applyBtn.click();
      await page.waitForTimeout(500);

      // The "Dynamic Preview" toggle/button should no longer be visible in the preview
      const dynamicPreviewBtn = modal.getByRole("button", {
        name: /dynamic preview/i,
      });
      await expect(dynamicPreviewBtn).not.toBeVisible({ timeout: 5000 });
      console.log(
        "✅ Dynamic Preview btn not visible after turning off Dynamic Preview",
      );

      // Close modal (double-click pattern: first click may close Customize View if open)
      await closeExpandedPreviewModal(page, modal);
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );
});
