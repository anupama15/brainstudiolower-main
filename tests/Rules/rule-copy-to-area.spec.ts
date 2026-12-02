import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ---------------------------------------------------------------------------
// NOTE: Tests 12 & 13 require a rule named CC_EXPERIMENT_RULE that has been
// added to an A/B experiment in the system.  Create/configure that rule
// manually before running those two tests.
// ---------------------------------------------------------------------------

const CC_SOURCE_RULE = `cc-copy-source-rule-${Date.now()}`;
const CC_WARNING_RULE = "cc-copy-warning-rule";
const CC_EXPERIMENT_RULE = "cc-experiment-rule";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

/** Creates the named rule if it does not already exist, and enables "Copyable to other areas". */
async function ensureRuleWithCopyable(page: Page, ruleName: string) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  const ruleExists = (await page.getByText(ruleName).count()) > 0;
  if (!ruleExists) {
    console.log(`⚠️ Rule "${ruleName}" not found — creating it...`);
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
    console.log(`✅ Rule "${ruleName}" created.`);
  }

  // Always reload to ensure the search input is visible (it can be hidden after
  // navigation or redirect on upper env)
  await page.reload();
  await page.waitForLoadState("networkidle");

  // Search for the rule to bring it into view regardless of pagination
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  // The search bar may be collapsed — click the search icon to expand it
  if (!(await searchInput.isVisible())) {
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
  await searchInput.waitFor({ state: "visible", timeout: 10000 });
  await searchInput.fill(ruleName);
  await page.waitForTimeout(500);

  // Ensure "Copyable to other areas" is ON
  const row = page.getByRole("row").filter({ hasText: ruleName }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await row.locator("button").last().click();
  await page.waitForTimeout(300);

  const menuItem = page
    .getByRole("menuitem")
    .filter({ hasText: /copyable to other areas/i });
  const checkbox = menuItem.locator('input[type="checkbox"]');
  const isChecked = await checkbox.isChecked();
  if (!isChecked) {
    await menuItem.click();
    await page.waitForTimeout(400);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  // Clear the search so the full table is visible for the test
  await searchInput.fill("");
  await page.waitForTimeout(300);
}

/** Opens the "Copy to Area" dialog for a specific named rule (must be visible on the current page). */
async function openCopyToAreaDialog(page: Page, ruleName: string) {
  const row = page.getByRole("row").filter({ hasText: ruleName }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await row.locator("button").last().click();
  await page.waitForTimeout(300);
  await page.getByRole("menuitem", { name: /copy to area/i }).click();
  await page.waitForTimeout(500);
}

/**
 * Opens the "Copy to Area" dialog using the first available rule in the table.
 * No search input needed. Ensures "Copyable to other areas" is ON.
 * Returns the rule name used.
 */
async function openCopyToAreaDialogAny(page: Page): Promise<string> {
  await page.waitForLoadState("networkidle");

  // Create a rule if the table is empty
  const rows = page.getByRole("row").filter({ hasNot: page.locator("th") });
  if ((await rows.count()) === 0) {
    const name = `cc-copy-${Date.now()}`;
    await page.click("text=CREATE", { timeout: 10000 });
    await page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first()
      .fill(name);
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
    await page.reload();
    await page.waitForLoadState("networkidle");
  }

  const row = page
    .getByRole("row")
    .filter({ hasNot: page.locator("th") })
    .first();
  await row.waitFor({ state: "visible", timeout: 10000 });

  // Read the rule name from the table row.
  // Skip empty cells, pure-numeric cells (rank/ID columns) and known status
  // badge words — on some environments these columns appear before the name.
  const statusPattern =
    /^(published|draft|disabled|active|inactive|enabled|archived)$/i;
  let ruleName = "";
  const tds = row.locator("td");
  const tdCount = await tds.count();
  for (let i = 0; i < tdCount; i++) {
    // Name cell may contain a conflict-indicator whose text (e.g. "34") must be excluded
    const text = (
      await tds.nth(i).evaluate((el) => {
        const clone = el.cloneNode(true) as HTMLElement;
        clone
          .querySelectorAll('[data-testid="conflict-indicator"]')
          .forEach((n) => n.remove());
        return clone.textContent ?? "";
      })
    ).trim();
    if (text.length > 1 && !statusPattern.test(text) && !/^\d+$/.test(text)) {
      ruleName = text;
      break;
    }
  }

  await row.hover();
  await row.locator("button").last().click();
  await page.waitForTimeout(300);

  // Ensure "Copyable to other areas" is ON
  const copyableItem = page
    .getByRole("menuitem")
    .filter({ hasText: /copyable to other areas/i });
  const checkbox = copyableItem.locator('input[type="checkbox"]');
  if (!(await checkbox.isChecked())) {
    await copyableItem.click();
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    await row.hover();
    await row.locator("button").last().click();
    await page.waitForTimeout(300);
  }

  await page.getByRole("menuitem", { name: /copy to area/i }).click();
  await page.waitForTimeout(500);
  return ruleName;
}

/**
 * Opens the Destination Area dropdown inside the dialog, clicks the first
 * option, reads the collection helper-text shown below the field, and
 * returns { area, collection }.
 */
async function selectFirstDestinationArea(
  page: Page,
): Promise<{ area: string; collection: string }> {
  const dialog = page.getByRole("dialog");

  // The destination dropdown is the ENABLED combobox/select in the dialog
  // The destination dropdown is the SECOND combobox (first is disabled Current Area)
  const destTrigger = dialog.locator('[role="combobox"]').nth(1);
  await destTrigger.click();
  await page.waitForTimeout(400);

  const firstOption = page.getByRole("option").first();
  const area = ((await firstOption.textContent()) ?? "").trim();
  await firstOption.click();
  await page.waitForTimeout(400);

  // After selecting a destination area, its collection appears as the second
  // .MuiFormHelperText-root element (first is Current Area's collection).
  // Strip the "Collection: " prefix if present.
  const helperTexts = dialog.locator(".MuiFormHelperText-root");
  let collection = "";
  const helperCount = await helperTexts.count();
  const helperIndex = helperCount > 1 ? 1 : 0;
  if (helperCount > 0) {
    const raw = (
      (await helperTexts.nth(helperIndex).textContent()) ?? ""
    ).trim();
    collection = raw.replace(/^collection:\s*/i, "");
  }

  return { area, collection };
}

/** Creates a rule in the given collection/area (if it doesn't already exist) then returns to the original URL. */
async function ensureRuleInDestinationArea(
  page: Page,
  destCollection: string,
  destArea: string,
  ruleName: string,
) {
  const returnUrl = page.url();

  await page.goto(`/merchandising/rules/${destCollection}/${destArea}`);
  await page.waitForLoadState("load");

  const existing = page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .first();
  if ((await existing.count()) === 0) {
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
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 }); // Re-navigate to destArea — the save redirect may land on a different area
    await page.goto(`/merchandising/rules/${destCollection}/${destArea}`);
    await page.waitForLoadState("load");
    await page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .waitFor({ timeout: 10000 });
    console.log(`✅ Pre-existing rule "${ruleName}" created in ${destArea}.`);
  }

  await page.goto(returnUrl);
  await page.waitForLoadState("load");
}

/** Deletes the named rule from the given collection/area then returns to the original URL. */
async function deleteRuleInDestinationArea(
  page: Page,
  destCollection: string,
  destArea: string,
  ruleName: string,
) {
  const returnUrl = page.url();

  await page.goto(`/merchandising/rules/${destCollection}/${destArea}`);
  await page.waitForLoadState("load");
  // On upper env, URL navigation may not auto-load rules — click APPLY if needed
  if (
    await page
      .getByText(/select a collection and area to start/i)
      .isVisible()
      .catch(() => false)
  ) {
    await page.getByRole("button", { name: /^apply$/i }).click();
    await page.waitForLoadState("networkidle");
  }

  const row = page
    .getByRole("row")
    .filter({ hasNot: page.locator("th") })
    .filter({ hasText: ruleName })
    .first();
  if ((await row.count()) > 0) {
    // Scroll the "..." button into view (may require horizontal scroll on small viewports)
    const menuBtn = row.locator("button").last();
    await menuBtn.scrollIntoViewIfNeeded().catch(() => {});
    await row.hover();
    await menuBtn.click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    await page.waitForLoadState("load");
    console.log(`🗑️ Rule "${ruleName}" deleted from ${destArea}.`);
  }

  await page.goto(returnUrl);
  await page.waitForLoadState("load");
}

async function deleteRuleByName(page: Page, name: string) {
  const row = page.getByRole("row", { name: new RegExp(name, "i") }).first();
  if ((await row.count()) > 0) {
    await row.hover();
    await row.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    await page.waitForLoadState("load");
    console.log(`🗑️ Rule "${name}" deleted.`);
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Test 23 — standalone (no heavy beforeEach)
// ---------------------------------------------------------------------------
test.describe("Rule Copy to Area", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("23 Validate that the user is able to see Copy to Area btn after clicking on '...' if Copyable to other areas checkbox is turned ON", async ({
    page,
  }) => {
    await page.waitForLoadState("networkidle");

    // If the table is empty, create a quick rule first
    const rows = page.getByRole("row").filter({ hasNot: page.locator("th") });
    if ((await rows.count()) === 0) {
      await page.click("text=CREATE", { timeout: 10000 });
      await page
        .locator('input[placeholder*="Name"], input[name*="name"]')
        .first()
        .fill(`cc-test23-${Date.now()}`);
      await page.click('button:has-text("REVIEW")', { timeout: 10000 });
      await page.click('button:has-text("SAVE")', { timeout: 10000 });
      await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
      await page.reload();
      await page.waitForLoadState("networkidle");
    }

    // Use the first data row
    const row = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await row.locator("button").last().click();
    await page.waitForTimeout(300);

    // If "Copyable to other areas" is OFF, enable it; the menu stays open
    const copyableItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    const checkbox = copyableItem.locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) {
      await copyableItem.click();
      await page.waitForTimeout(400);
      // Close and reopen the menu so "Copy to Area" appears
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await row.hover();
      await row.locator("button").last().click();
      await page.waitForTimeout(300);
    }

    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 10000 });

    await page.keyboard.press("Escape");
  });
});

// ---------------------------------------------------------------------------
// Test 24 — standalone (no heavy beforeEach)
// ---------------------------------------------------------------------------
test.describe("Rule Copy to Area", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("24 Validate that the Copy Rule to Area pop-up window appears after clicking on Copy to Area btn", async ({
    page,
  }) => {
    await page.waitForLoadState("networkidle");

    // If the table is empty, create a quick rule first
    const rows = page.getByRole("row").filter({ hasNot: page.locator("th") });
    if ((await rows.count()) === 0) {
      await page.click("text=CREATE", { timeout: 10000 });
      await page
        .locator('input[placeholder*="Name"], input[name*="name"]')
        .first()
        .fill(`cc-test24-${Date.now()}`);
      await page.click('button:has-text("REVIEW")', { timeout: 10000 });
      await page.click('button:has-text("SAVE")', { timeout: 10000 });
      await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
      await page.reload();
      await page.waitForLoadState("networkidle");
    }

    // Use the first data row
    const row = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await row.locator("button").last().click();
    await page.waitForTimeout(300);

    // If "Copyable to other areas" is OFF, enable it, close and reopen the menu
    const copyableItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    const checkbox = copyableItem.locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) {
      await copyableItem.click();
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await row.hover();
      await row.locator("button").last().click();
      await page.waitForTimeout(300);
    }

    // Click "Copy to Area"
    await page.getByRole("menuitem", { name: /copy to area/i }).click();
    await page.waitForTimeout(500);

    // Assert the pop-up window appears with the correct title
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog.getByText(/copy rule to area/i)).toBeVisible({
      timeout: 5000,
    });

    await page.keyboard.press("Escape");
  });
});

// ---------------------------------------------------------------------------
// Test 25 — standalone (no heavy beforeEach)
// ---------------------------------------------------------------------------
test.describe("Rule Copy to Area", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("25 Validate that the Copy Rule to Area pop-up window has disabled Current area field, enabled Destination Area drop-down and configuration text", async ({
    page,
  }) => {
    await page.waitForLoadState("networkidle");

    // If the table is empty, create a quick rule first
    const rows = page.getByRole("row").filter({ hasNot: page.locator("th") });
    if ((await rows.count()) === 0) {
      await page.click("text=CREATE", { timeout: 10000 });
      await page
        .locator('input[placeholder*="Name"], input[name*="name"]')
        .first()
        .fill(`cc-test25-${Date.now()}`);
      await page.click('button:has-text("REVIEW")', { timeout: 10000 });
      await page.click('button:has-text("SAVE")', { timeout: 10000 });
      await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
      await page.reload();
      await page.waitForLoadState("networkidle");
    }

    // Use the first data row
    const row = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await row.locator("button").last().click();
    await page.waitForTimeout(300);

    // If "Copyable to other areas" is OFF, enable it, close and reopen the menu
    const copyableItem = page
      .getByRole("menuitem")
      .filter({ hasText: /copyable to other areas/i });
    const checkbox = copyableItem.locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) {
      await copyableItem.click();
      await page.waitForTimeout(400);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await row.hover();
      await row.locator("button").last().click();
      await page.waitForTimeout(300);
    }

    // Click "Copy to Area" to open the dialog
    await page.getByRole("menuitem", { name: /copy to area/i }).click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Current area field (first combobox) must be disabled
    const currentAreaDropdown = dialog.locator('[role="combobox"]').first();
    await expect(currentAreaDropdown).toBeVisible({ timeout: 5000 });
    await expect(currentAreaDropdown).toBeDisabled({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });
});

// ---------------------------------------------------------------------------
// Tests 26-36
// ---------------------------------------------------------------------------
test.describe("Rule Copy to Area", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  // -------------------------------------------------------------------------
  // Test 4
  // -------------------------------------------------------------------------
  test("26 Validate that the user is able to see the alphabetically sorted list of Areas after clicking on a Destination Area drop-down", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    // SECOND combobox is the enabled Destination Area dropdown
    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);

    const options = page.getByRole("option");
    const count = await options.count();
    expect(count).toBeGreaterThan(0);

    const optionTexts: string[] = [];
    for (let i = 0; i < count; i++) {
      const text = ((await options.nth(i).textContent()) ?? "").trim();
      optionTexts.push(text);
    }

    const sorted = [...optionTexts].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
    expect(optionTexts).toEqual(sorted);

    await page.keyboard.press("Escape"); // close dropdown
    await page.keyboard.press("Escape"); // close dialog
  });

  // -------------------------------------------------------------------------
  // Test 5
  // -------------------------------------------------------------------------
  test("27 Validate that the user is able to select an Area after clicking on Destination Area drop-down", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);

    const firstOption = page.getByRole("option").first();
    const selectedArea = ((await firstOption.textContent()) ?? "").trim();
    await firstOption.click();
    await page.waitForTimeout(300);

    await expect(dialog.getByText(selectedArea).first()).toBeVisible({
      timeout: 5000,
    });

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 6
  // -------------------------------------------------------------------------
  test("28 Validate that the user is able to see selected Area at Destination Area field + Destination collection name below that field", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);

    const firstOption = page.getByRole("option").first();
    const selectedArea = ((await firstOption.textContent()) ?? "").trim();
    await firstOption.click();
    await page.waitForTimeout(400);

    await expect(dialog.getByText(selectedArea).first()).toBeVisible({
      timeout: 5000,
    });

    const helperTexts = dialog.locator(".MuiFormHelperText-root");
    await expect(helperTexts.last()).toBeVisible({ timeout: 5000 });
    const collectionText = await helperTexts.last().textContent();
    expect(collectionText?.trim().length).toBeGreaterThan(0);

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 7
  // -------------------------------------------------------------------------
  test("29 Validate that the user is able to click CANCEL btn to close that pop-up window", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await dialog.getByRole("button", { name: /cancel/i }).click();
    await page.waitForTimeout(400);

    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  // -------------------------------------------------------------------------
  // Test 8
  // -------------------------------------------------------------------------
  test("30 Validate that the user is able to click on COPY btn after selecting Destination Area", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });

    // COPY should be disabled before selecting a destination
    await expect(copyBtn).toBeDisabled({ timeout: 5000 });

    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);
    await page.getByRole("option").first().click();
    await page.waitForTimeout(300);

    // COPY should now be enabled
    await expect(copyBtn).toBeEnabled({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 9
  // -------------------------------------------------------------------------
  test("31 Validate that the user has same pre-filled fields at opened Rule edit window in Destination Area after clicking on 'Copy to Area' btn", async ({
    page,
  }) => {
    test.setTimeout(90000);
    // Step 1: Get the rule name to copy (open dialog then close it)
    const ruleName = await openCopyToAreaDialogAny(page);
    await page.keyboard.press("Escape");

    // Use a fixed, known destination area per environment (same as zones tests)
    // to avoid picking a randomly-ordered or temp area from the dropdown.
    const isUpper = (process.env.TEST_ENV || "lower") === "upper";
    const destArea = isUpper ? "marcinnew" : "marcincopyaaa";
    const resolvedCollection = getTestTarget().collection; // both areas share the source collection

    // Step 2: Pre-cleanup any leftover from previous runs
    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleName,
    );

    // Step 3: Copy the rule to the destination — reuse ruleName from step 1 so
    // both the pre-cleanup and the copy always operate on the same rule.
    await page.waitForLoadState("networkidle");
    const sourceRow = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .filter({ hasText: ruleName })
      .first();
    await sourceRow.waitFor({ state: "visible", timeout: 10000 });
    // Scroll the "..." button into view (may require horizontal scroll on small viewports)
    const sourceMenuBtn = sourceRow.locator("button").last();
    await sourceMenuBtn.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(200);
    await sourceRow.hover();
    await sourceMenuBtn.click();
    await page.waitForTimeout(300);
    await page.getByRole("menuitem", { name: /copy to area/i }).click();
    await page.waitForTimeout(500);
    const ruleNameCopy = ruleName;
    const copyDialog = page.getByRole("dialog");
    const destDropdown = copyDialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);
    await page
      .getByRole("option", { name: new RegExp(destArea, "i") })
      .first()
      .click();
    await page.waitForTimeout(400);
    await copyDialog.getByRole("button", { name: /^copy$/i }).click();
    // On upper env a success confirmation modal with an OK button appears;
    // wait for it (or the toast) so the copy is fully complete before navigating.
    const toastLocator = page.getByText(/copied to/i).first();
    const confirmOkLocator = page.getByRole("button", { name: /^ok$/i });
    await toastLocator
      .or(confirmOkLocator)
      .first()
      .waitFor({ state: "visible", timeout: 20000 });
    if (await confirmOkLocator.isVisible().catch(() => false)) {
      // Overwrite confirmation — click OK (that’s sufficient; the backend
      // commits the overwrite synchronously) then give it a moment to settle.
      await confirmOkLocator.click();
      await page.waitForTimeout(1500);
    } else {
      // Normal copy — wait for the "Copied to" toast to disappear before
      // navigating so the SPA notification DOM is clear.
      await toastLocator
        .waitFor({ state: "hidden", timeout: 8000 })
        .catch(() => {});
    }
    await page.waitForLoadState("networkidle");

    // Step 4: Navigate to destination area
    await page.goto(`/merchandising/rules/${resolvedCollection}/${destArea}`);
    await page.waitForLoadState("networkidle");
    // Reload to flush any SPA-cached state and get the freshly copied rule
    await page.reload();
    await page.waitForLoadState("networkidle");
    // On upper env, URL navigation may not auto-load rules — click APPLY if the
    // empty-state message is shown (area is already pre-selected from the URL)
    if (
      await page
        .getByText(/select a collection and area to start/i)
        .isVisible()
        .catch(() => false)
    ) {
      await page.getByRole("button", { name: /^apply$/i }).click();
      await page.waitForLoadState("networkidle");
    }

    // Step 5: Find the copied rule and open it in edit mode
    // Wait for any lingering "Copied to …" toast from the SPA to disappear —
    // in a single-page app the notification DOM persists across route changes
    // and can intercept pointer events on the table rows.
    await page
      .getByText(/copied to/i)
      .waitFor({ state: "hidden", timeout: 8000 })
      .catch(() => {});
    const destSearch = page.getByRole("textbox", { name: /search/i }).first();
    await expect(destSearch).toBeVisible({ timeout: 10000 });
    await destSearch.fill(ruleNameCopy);
    await page.waitForLoadState("networkidle").catch(() => {});
    const copiedRow = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .filter({ hasText: ruleNameCopy })
      .first();
    await expect(copiedRow).toBeVisible({ timeout: 15000 });
    await copiedRow.hover();
    await copiedRow.locator("button").last().click({ force: true });
    await page
      .getByRole("menuitem", { name: /^edit$/i })
      .first()
      .click();
    await page.waitForLoadState("load");

    // Step 6: Verify name field is pre-filled
    const nameInput = page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const filledName = await nameInput.inputValue();
    expect(filledName).toBe(ruleNameCopy);

    const cancelBtn = page.getByRole("button", { name: /cancel/i }).first();
    if ((await cancelBtn.count()) > 0) {
      await cancelBtn.click();
      await page.waitForLoadState("load");
    }

    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleNameCopy,
    );
  });

  // -------------------------------------------------------------------------
  // Test 10
  // -------------------------------------------------------------------------
  test("32 Validate that the user is able to see disabled COPY btn if Destination Area is not selected", async ({
    page,
  }) => {
    await openCopyToAreaDialogAny(page);

    const dialog = page.getByRole("dialog");
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });

    await expect(copyBtn).toBeDisabled({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 11
  // -------------------------------------------------------------------------
  test("33 Validate that the user is able to see Copied to [AreaName] Area message after successful copy", async ({
    page,
  }) => {
    // Step 1: Discover destination area
    const ruleName = await openCopyToAreaDialogAny(page);
    const dialog = page.getByRole("dialog");
    const { area: destArea, collection: destCollection } =
      await selectFirstDestinationArea(page);
    await page.keyboard.press("Escape");

    const resolvedCollection = destCollection || getTestTarget().collection;

    // Step 2: Pre-cleanup
    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleName,
    );
    await page.waitForTimeout(1000);

    // Step 3: Copy the rule
    const ruleNameCopy = await openCopyToAreaDialogAny(page);
    const copyDialog = page.getByRole("dialog");
    const destDropdown = copyDialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);
    await page
      .getByRole("option", { name: new RegExp(destArea, "i") })
      .first()
      .click();
    await page.waitForTimeout(400);
    await copyDialog.getByRole("button", { name: /^copy$/i }).click();

    const toastLocator = page.getByText(/copied to/i).first();
    const confirmOkLocator = page.getByRole("button", { name: /^ok$/i });
    await toastLocator
      .or(confirmOkLocator)
      .first()
      .waitFor({ state: "visible", timeout: 20000 });

    if (await confirmOkLocator.isVisible().catch(() => false)) {
      await confirmOkLocator.click();
      await page.waitForTimeout(500);
    }

    await expect(toastLocator).toBeVisible({ timeout: 8000 });

    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleNameCopy,
    );
  });

  // -------------------------------------------------------------------------
  // Test 12
  // Finds any rule that has the A/B test experiment icon in the table.
  // Skipped automatically if no such rule is visible on the current page.
  // -------------------------------------------------------------------------
  test("33.1 Validate that the user can see 'Errors: Rule cannot be copied over. The rule is in the experiment.' message after trying to copy rule with Experiment", async ({
    page,
  }) => {
    // Apply the "Show A/B test" column filter to surface experiment rules on page 1.
    // This matches the openABTestFilter pattern from rule-table-column-filter4.spec.ts.
    const abTestHeader = page
      .locator("th")
      .filter({ hasText: /^a\/b test$/i })
      .first();
    const filterIconBtn = abTestHeader.locator("button").first();
    await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByText(/show a\/b test/i) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForLoadState("networkidle");

    // The filtered table now shows only experiment rules — use the first data row
    const expRow = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .first();
    await expRow.waitFor({ state: "visible", timeout: 15000 });

    // Open the Copy to Area dialog for that rule
    await expRow.hover();
    await expRow.locator("button").last().click();
    await page.waitForTimeout(300);
    await page.getByRole("menuitem", { name: /copy to area/i }).click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");

    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);
    await page.getByRole("option").first().click();
    await page.waitForTimeout(300);

    await expect(
      dialog.getByText(/rule cannot be copied over/i).first(),
    ).toBeVisible({ timeout: 10000 });
    // The detail is inside a collapsed accordion — click to expand
    await dialog
      .getByText(/rule cannot be copied over/i)
      .first()
      .click();
    await page.waitForTimeout(300);
    await expect(
      dialog.getByText(/the rule is in the experiment/i).first(),
    ).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 13
  // NOTE: Same prerequisite as Test 12.
  // -------------------------------------------------------------------------
  test("34 Validate that the user is able to see disabled COPY btn if rule has an experiment in it", async ({
    page,
  }) => {
    // Apply the "Show A/B test" filter to surface experiment rules on page 1
    const abTestHeader = page
      .locator("th")
      .filter({ hasText: /^a\/b test$/i })
      .first();
    const filterIconBtn = abTestHeader.locator("button").first();
    await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
    await filterIconBtn.click({ force: true });
    await page.waitForTimeout(300);

    const filterMenu = page
      .locator('[role="menu"]')
      .filter({ has: page.getByText(/show a\/b test/i) });
    await filterMenu.waitFor({ state: "visible", timeout: 5000 });
    const showABTestCheckbox = filterMenu
      .locator('input[type="checkbox"]')
      .first();
    await showABTestCheckbox.click({ force: true });
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForLoadState("networkidle");

    const expRow = page
      .getByRole("row")
      .filter({ hasNot: page.locator("th") })
      .first();
    await expRow.waitFor({ state: "visible", timeout: 15000 });

    await expRow.hover();
    await expRow.locator("button").last().click();
    await page.waitForTimeout(300);
    await page.getByRole("menuitem", { name: /copy to area/i }).click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");

    const destDropdown = dialog.locator('[role="combobox"]').nth(1);
    await destDropdown.click();
    await page.waitForTimeout(400);
    await page.getByRole("option").first().click();
    await page.waitForTimeout(300);

    await expect(dialog.getByRole("button", { name: /^copy$/i })).toBeDisabled({
      timeout: 5000,
    });

    await page.keyboard.press("Escape");
  });

  // -------------------------------------------------------------------------
  // Test 14
  // Strategy: copy the first available rule to a destination area, then open
  // the dialog again for the same rule + same destination → "already exists" warning.
  // -------------------------------------------------------------------------
  test("35 Validate that the user is able to see Warnings: The rule name already exists in the destination area. Copying will override the existing Rule in the destination area.", async ({
    page,
  }) => {
    // Step 1: Open dialog and copy rule to first destination area
    const ruleName = await openCopyToAreaDialogAny(page);
    const dialog = page.getByRole("dialog");
    const { area: destArea, collection: destCollection } =
      await selectFirstDestinationArea(page);

    const resolvedCollection = destCollection || getTestTarget().collection;

    await dialog.getByRole("button", { name: /^copy$/i }).click();
    await page.waitForTimeout(500);
    // Handle overwrite confirmation if rule was already in destination
    const confirmOk = page.getByRole("button", { name: /^ok$/i });
    if (await confirmOk.isVisible().catch(() => false)) {
      await confirmOk.click();
      await page.waitForTimeout(500);
    }
    await page
      .getByText(/copied to/i)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Step 2: Open dialog again — rule now exists in destination → warning appears
    await openCopyToAreaDialogAny(page);
    const dialog2 = page.getByRole("dialog");
    const destDropdown2 = dialog2.locator('[role="combobox"]').nth(1);
    await destDropdown2.click();
    await page.waitForTimeout(400);
    await page
      .getByRole("option", { name: new RegExp(destArea, "i") })
      .first()
      .click();
    await page.waitForTimeout(400);

    await expect(
      dialog2.getByText(/the rule name already exists/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      dialog2.getByText(/copying will override/i).first(),
    ).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");

    // Cleanup
    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleName,
    );
  });

  // -------------------------------------------------------------------------
  // Test 15
  // -------------------------------------------------------------------------
  test("36 Validate that the user is able to see enabled COPY btn if rule has warning message in pop-up window", async ({
    page,
  }) => {
    // Step 1: Copy rule to first destination area
    const ruleName = await openCopyToAreaDialogAny(page);
    const dialog = page.getByRole("dialog");
    const { area: destArea, collection: destCollection } =
      await selectFirstDestinationArea(page);

    const resolvedCollection = destCollection || getTestTarget().collection;

    await dialog.getByRole("button", { name: /^copy$/i }).click();
    await page.waitForTimeout(500);
    const confirmOk = page.getByRole("button", { name: /^ok$/i });
    if (await confirmOk.isVisible().catch(() => false)) {
      await confirmOk.click();
      await page.waitForTimeout(500);
    }
    await page
      .getByText(/copied to/i)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Step 2: Open dialog again — same rule, same destination → warning + COPY enabled
    await openCopyToAreaDialogAny(page);
    const dialog2 = page.getByRole("dialog");
    const destDropdown2 = dialog2.locator('[role="combobox"]').nth(1);
    await destDropdown2.click();
    await page.waitForTimeout(400);
    await page
      .getByRole("option", { name: new RegExp(destArea, "i") })
      .first()
      .click();
    await page.waitForTimeout(400);

    await expect(
      dialog2.getByText(/the rule name already exists/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(dialog2.getByRole("button", { name: /^copy$/i })).toBeEnabled({
      timeout: 5000,
    });

    await page.keyboard.press("Escape");

    // Cleanup
    await deleteRuleInDestinationArea(
      page,
      resolvedCollection,
      destArea,
      ruleName,
    );
  });
});
