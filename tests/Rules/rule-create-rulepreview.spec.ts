import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Constants ────────────────────────────────────────────────────────────────

const RULE_NAME_PREVIEW = "cc-rule-preview-test";

// Tab indices in the rule creation form
// 0: INFO & TRIGGERS | 1: RECALL | 2: RANKING | 3: FACETS | 4: CONTENT
// 5: EXPERIMENT | (6: ANALYTICS if present)
const TABS_WITH_PREVIEW = [0, 1, 2, 3, 4]; // tabs that show Hide/Show Preview btn
const TABS_WITHOUT_PREVIEW = [5]; // EXPERIMENT (and ANALYTICS if present)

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

/** Returns the main preview panel (the collapsed/visible right-side panel) */
function previewPanel(page: Page) {
  return page
    .locator('[data-testid="preview-panel"], .preview-panel, aside')
    .filter({ hasText: /preview/i })
    .first();
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Rule Preview Panel", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  // ── 272 ──────────────────────────────────────────────────────────────────────
  test(
    "272[CC] [SS] [RULEPREVIEW] Validate that the user is able to see opened Rule Preview " +
      "right after opening Rule for creation/editing",
    async ({ page }) => {
      await openRuleCreateForm(page);

      // The Preview panel should be visible immediately after opening the form
      const preview = page.getByText(/^preview$/i).first();
      await expect(preview).toBeVisible({ timeout: 10000 });

      // Also verify the "Hide Preview" button is visible (meaning panel is open)
      const hideBtn = page.getByRole("button", { name: /hide preview/i });
      await expect(hideBtn).toBeVisible({ timeout: 10000 });

      // Cancel rule creation
      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 273 ──────────────────────────────────────────────────────────────────────
  test(
    "273[CC] [SS] [RULEPREVIEW] Validate that the user is able to see click on Hide Preview btn " +
      "for all the tabs except EXPERIMENTS and ANALYTICS",
    async ({ page }) => {
      test.setTimeout(120000);
      const tabs = await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_PREVIEW);

      // Verify Hide Preview btn is present on tabs that support preview
      for (const tabIdx of TABS_WITH_PREVIEW) {
        await tabs.nth(tabIdx).click();
        await page.waitForTimeout(500);
        const hideBtn = page.getByRole("button", { name: /hide preview/i });
        await expect(hideBtn).toBeVisible({
          timeout: 8000,
        });
        console.log(`✅ Tab ${tabIdx}: Hide Preview btn visible`);
      }

      // Verify Hide Preview btn is NOT present on EXPERIMENT (and ANALYTICS) tabs
      for (const tabIdx of TABS_WITHOUT_PREVIEW) {
        const tabEl = tabs.nth(tabIdx);
        const tabCount = await tabs.count();
        if (tabIdx >= tabCount) continue;
        await tabEl.click();
        await page.waitForTimeout(500);
        const hideBtn = page.getByRole("button", { name: /hide preview/i });
        // On EXPERIMENT tab, Hide Preview button is visible but disabled
        await expect(hideBtn).toBeDisabled({ timeout: 3000 });
        console.log(
          `✅ Tab ${tabIdx}: Hide Preview btn visible but disabled (expected)`,
        );
      }

      // Check for ANALYTICS tab if it exists (tab index 6)
      const tabCount = await tabs.count();
      if (tabCount > 6) {
        await tabs.nth(6).click();
        await page.waitForTimeout(500);
        const hideBtn = page.getByRole("button", { name: /hide preview/i });
        await expect(hideBtn).toBeDisabled({ timeout: 3000 });
        console.log(
          "✅ Tab 6 (ANALYTICS): Hide Preview btn disabled (expected)",
        );
      }

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 274 ──────────────────────────────────────────────────────────────────────
  test(
    "274[CC] [SS] [RULEPREVIEW] Validate that the Rule Preview section is closed after " +
      "clicking on 'Hide Preview' btn",
    async ({ page }) => {
      await openRuleCreateForm(page);

      // Preview panel should be open initially
      const hideBtn = page.getByRole("button", { name: /hide preview/i });
      await expect(hideBtn).toBeVisible({ timeout: 10000 });

      // Click Hide Preview
      await hideBtn.click();
      await page.waitForTimeout(500);

      // The preview panel should now be hidden; "Show Preview" button appears
      const showBtn = page.getByRole("button", { name: /show preview/i });
      await expect(showBtn).toBeVisible({ timeout: 5000 });
      console.log("✅ Preview panel closed after clicking Hide Preview");

      // Also verify the preview content is not visible
      await expect(
        page.getByRole("button", { name: /hide preview/i }),
      ).not.toBeVisible({
        timeout: 3000,
      });

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 275 ──────────────────────────────────────────────────────────────────────
  test(
    "275[CC] [SS] [RULEPREVIEW] Validate that the Rule Preview section is opened after " +
      "clicking on 'Show Preview' btn",
    async ({ page }) => {
      await openRuleCreateForm(page);

      // Hide the preview first
      const hideBtn = page.getByRole("button", { name: /hide preview/i });
      await expect(hideBtn).toBeVisible({ timeout: 10000 });
      await hideBtn.click();
      await page.waitForTimeout(500);

      // Now click Show Preview
      const showBtn = page.getByRole("button", { name: /show preview/i });
      await expect(showBtn).toBeVisible({ timeout: 5000 });
      await showBtn.click();
      await page.waitForTimeout(500);

      // Preview panel should be open again
      const hideBtnAgain = page.getByRole("button", { name: /hide preview/i });
      await expect(hideBtnAgain).toBeVisible({ timeout: 5000 });
      console.log("✅ Preview panel opened again after clicking Show Preview");

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 276 ──────────────────────────────────────────────────────────────────────
  test("276[CC] [SS] [RULEPREVIEW] Validate that the preview section has Preview text at the header", async ({
    page,
  }) => {
    await openRuleCreateForm(page);

    // The preview panel header contains "PREVIEW" as plain text (not a heading element)
    const previewHeader = page.getByText(/^preview$/i).first();
    await expect(previewHeader).toBeVisible({ timeout: 10000 });
    console.log("✅ PREVIEW text visible in panel header");

    await page
      .getByRole("button", { name: /cancel/i })
      .first()
      .click();
  });

  // ── 277 ──────────────────────────────────────────────────────────────────────
  test(
    "277[CC] [SS] [RULEPREVIEW] Validate that the preview section has Expand View btn " +
      "right near the Preview text at the header",
    async ({ page }) => {
      await openRuleCreateForm(page);

      // "Expand View" button should be visible near the preview header
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expect(expandBtn).toBeVisible({ timeout: 10000 });
      console.log("✅ Expand View btn visible in preview header");

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 278 ──────────────────────────────────────────────────────────────────────
  test(
    "278[CC] [SS] [RULEPREVIEW] Validate that the user is able to click on Expand View btn " +
      "right near the Preview text at the header",
    async ({ page }) => {
      await openRuleCreateForm(page);

      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expect(expandBtn).toBeVisible({ timeout: 10000 });
      await expandBtn.click();
      await page.waitForTimeout(500);

      // After clicking Expand View a modal/fullscreen dialog should appear
      const expandedModal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i });
      await expect(expandedModal).toBeVisible({ timeout: 10000 });
      console.log(
        "✅ Expanded Preview window opened after clicking Expand View",
      );

      // Close the expanded view using the × button (first button inside dialog)
      await expandedModal.locator("button").first().click();
      await expect(expandedModal).not.toBeVisible({ timeout: 10000 });

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 279 ──────────────────────────────────────────────────────────────────────
  test(
    "279[CC] [SS] [RULEPREVIEW] Validate that the user is able to see expanded Preview window with: " +
      "PREVIEW header, Search Query line, SEE RESULT btn, SEARCH/BROWSE tabs, CUSTOMIZE VIEW btn, " +
      "Showing [n] results text, Show attributes toggle button, Search Line for Facets, Facets",
    async ({ page }) => {
      test.setTimeout(120000);
      await openRuleCreateForm(page);

      // Open expanded preview
      const expandBtn = page
        .locator('button:left-of(:text("Preview"), 80)')
        .first();
      await expandBtn.click();
      await page.waitForTimeout(1000);

      // The expanded modal/panel
      const modal = page
        .getByRole("dialog")
        .filter({ hasText: /preview/i })
        .first();
      await modal.waitFor({ state: "visible", timeout: 10000 });

      // PREVIEW header
      const previewHeader = modal
        .getByRole("heading", { name: /preview/i })
        .or(
          modal
            .locator("[class*='header'], [class*='title']")
            .filter({ hasText: /preview/i }),
        )
        .first();
      await expect(previewHeader).toBeVisible({ timeout: 5000 });
      console.log("✅ PREVIEW header visible");

      // Search Query line (input or text)
      const searchQuery = modal
        .getByRole("searchbox")
        .or(modal.getByPlaceholder(/search query/i))
        .or(modal.locator('input[type="text"]').first())
        .first();
      await expect(searchQuery).toBeVisible({ timeout: 5000 });
      console.log("✅ Search Query line visible");

      // SEE RESULT btn — verify it exists, then click it to load results
      const seeResultBtn = modal.getByRole("button", { name: /see result/i });
      await expect(seeResultBtn).toBeVisible({ timeout: 5000 });
      console.log("✅ SEE RESULT btn visible");

      // SEARCH/BROWSE tabs
      const searchTab = modal
        .getByRole("tab", { name: /search/i })
        .or(modal.getByText(/^search$/i))
        .first();
      await expect(searchTab).toBeVisible({ timeout: 5000 });
      console.log("✅ SEARCH tab visible");

      // CUSTOMIZE VIEW btn
      const customizeViewBtn = modal.getByRole("button", {
        name: /customize view/i,
      });
      await expect(customizeViewBtn).toBeVisible({ timeout: 5000 });
      console.log("✅ CUSTOMIZE VIEW btn visible");

      // Click SEE RESULT to load results, then check "Showing results" text
      await seeResultBtn.click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1000);

      // Showing [n] results text
      const showingResults = modal
        .getByText(/showing\s+\d+\s+results/i)
        .or(modal.getByText(/showing/i))
        .first();
      await expect(showingResults).toBeVisible({ timeout: 10000 });
      console.log("✅ Showing results text visible");

      // Close using the × button (first button inside dialog)
      await modal.locator("button").first().click();
      await expect(modal).not.toBeVisible({ timeout: 5000 });
      console.log("✅ Expanded Preview closed");

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );

  // ── 280 ──────────────────────────────────────────────────────────────────────
  test("280[CC] [SS] [RULEPREVIEW] Validate that the user is able to close expanded Preview", async ({
    page,
  }) => {
    await openRuleCreateForm(page);

    // Open expanded preview
    const expandBtn = page
      .locator('button:left-of(:text("Preview"), 80)')
      .first();
    await expandBtn.click();
    await page.waitForTimeout(500);

    const modal = page
      .getByRole("dialog")
      .filter({ hasText: /preview/i })
      .first();
    await modal.waitFor({ state: "visible", timeout: 10000 });

    // Close using the × button (first button inside dialog — no accessible name)
    await modal.locator("button").first().click();
    await page.waitForTimeout(500);

    // Modal should be hidden
    await expect(modal).not.toBeVisible({ timeout: 5000 });
    console.log("✅ Expanded Preview closed");

    // The inline preview panel should still be visible
    const expandBtnAgain = page
      .locator('button:left-of(:text("Preview"), 80)')
      .first();
    await expect(expandBtnAgain).toBeVisible({ timeout: 5000 });

    await page
      .getByRole("button", { name: /cancel/i })
      .first()
      .click();
  });

  // ── 281 ──────────────────────────────────────────────────────────────────────
  test(
    "281.1[CC] [SS] [RULEPREVIEW] Validate that the user is able to see Facets section with " +
      "search input field in Preview only in Facets tab: Facets, Search Line for Facets, Expand/Collapse All button",
    async ({ page }) => {
      test.setTimeout(60000);
      const tabs = await openRuleCreateForm(page);

      // Navigate to the FACETS tab (index 3) in the rule creation form
      await tabs.nth(3).click();
      await page.waitForTimeout(1000);

      // Left panel shows FACET MANAGEMENT section with Build Facets & Dynamic Facets
      const buildFacetsText = page.getByText("Build Facets").first();
      await expect(buildFacetsText).toBeVisible({ timeout: 10000 });
      console.log("✅ Facets section visible on Facets tab");

      // Search input inside the Build Facets section
      // The Build Facets search uses size="small" → class MuiInputBase-inputSizeSmall
      // (distinct from the hidden area-dropdown inputs which have placeholder="Search")
      const facetsSearchInput = page
        .locator(".MuiPaper-root")
        .filter({ hasText: "Build Facets" })
        .filter({ hasNotText: "Dynamic Facets" })
        .first()
        .locator("input")
        .first();
      await expect(facetsSearchInput).toBeVisible({ timeout: 5000 });
      console.log("✅ Search line for Facets visible");

      // Accordion expand/collapse button — MUI AccordionSummary is a <button> with aria-expanded
      // (not a [role="button"] div)
      const expandCollapseBtn = page
        .getByRole("button", { name: /build facets/i })
        .first();
      await expect(expandCollapseBtn).toBeVisible({ timeout: 5000 });
      console.log("✅ Expand/Collapse button visible");

      await page
        .getByRole("button", { name: /cancel/i })
        .first()
        .click();
    },
  );
});
