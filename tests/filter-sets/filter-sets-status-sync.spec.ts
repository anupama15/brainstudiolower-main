import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

async function goToProductRecommendations(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Data rows of the Product Recommendations ARIA grid (not a <table>). */
function prGridRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Opens a PR's edit form via its "..." menu → Edit (PR list must be open). */
async function openPRForEdit(page: Page, prName: string): Promise<void> {
  const row = prGridRows(page).filter({ hasText: prName }).first();
  await expect(row).toBeVisible({ timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /edit/i }).click();
  await page.waitForURL(/[?&]id=\d+/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
}

/** Creates a filter set with a raw filter. Returns the name used. */
async function createFilterSet(page: Page, name: string): Promise<void> {
  await goToFilterSets(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Switch to raw filter mode (pattern from existing filter-sets-edit.spec.ts)
  await page.getByText(/create raw filter/i).click();
  await page.waitForTimeout(600);

  // Enter a raw filter expression
  await page
    .locator('input[name="rawFilter"]')
    .fill('brand = "automation-test"');

  // Fill name
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(300);

  // Click the Create button and wait for navigation back to list
  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Deletes a filter set by searching for it in the table. Best-effort. */
async function deleteFilterSetByName(page: Page, name: string): Promise<void> {
  try {
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(name);
    await page.waitForTimeout(1500);
    const row = page
      .getByRole("row")
      .filter({ has: page.getByRole("gridcell") })
      .filter({ hasText: name })
      .first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dialog
        .getByRole("button", { name: /^delete( anyway)?$/i })
        .first()
        .click();
    }
    await page.waitForTimeout(1500);
  } catch {
    // best-effort
  }
}

/** Deletes a product recommendation by name from the PR list. Best-effort. */
async function deleteProductRecommendationByName(
  page: Page,
  name: string,
): Promise<void> {
  try {
    await goToProductRecommendations(page);
    const row = prGridRows(page).filter({ hasText: name }).first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dialog
        .getByRole("button", { name: /^delete$/i })
        .first()
        .click();
    }
    await page.waitForTimeout(1500);
  } catch {
    // best-effort
  }
}

/**
 * Creates a NEW Product Recommendation owned by the test by duplicating an
 * existing one (reuses a model the backend accepts; creating from scratch is
 * unreliable) and assigns `filterSetName` to it. Returns the new PR's name.
 */
async function duplicatePRWithFilterSet(
  page: Page,
  filterSetName: string,
): Promise<string> {
  const prName = `autorec${randAlpha(8)}`;

  await page.getByRole("button", { name: "Merchandising" }).click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Product Recommendations" }).click();
  await page.waitForLoadState("networkidle").catch(() => {});

  const source = prGridRows(page).first();
  await expect(source).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1000);
  const sourceEventType = (
    await source.getByRole("gridcell").nth(4).innerText()
  ).trim();
  await source.hover();
  await page.waitForTimeout(300);
  await source.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /^duplicate$/i }).click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  await page.getByRole("textbox").first().fill(prName);
  await page.waitForTimeout(300);

  const filterSetCombo = page.getByRole("combobox", { name: /filter set/i });
  await filterSetCombo.click();
  await page.waitForTimeout(400);
  await filterSetCombo.fill(filterSetName);
  await page.waitForTimeout(1000);
  await page
    .getByRole("option", { name: new RegExp(filterSetName, "i") })
    .first()
    .click();
  await page.waitForTimeout(400);

  // App bug: Duplicate appends "_COPY" to eventType too, which the API rejects — re-pick the real one.
  await page.getByRole("combobox", { name: /event type/i }).click();
  await page
    .getByRole("option", { name: sourceEventType, exact: true })
    .click();
  await page.waitForTimeout(400);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return prName;
}

/**
 * Navigates to the Filter Sets page via sidebar button clicks.
 *
 * Per the recorded steps on UPPER, the correct navigation is through
 * the sidebar "Merchandising" → "Filter Sets" buttons (React Router
 * client-side routing). This triggers a proper data reload so the
 * real-time status update is reflected without a page.reload().
 */
async function navigateToFilterSetViaSidebar(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Merchandising" }).click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Filter Sets" }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .waitFor({ state: "visible", timeout: 30000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/** Returns the status chip text for the named filter set row in the table. */
async function getFilterSetStatus(
  page: Page,
  filterSetName: string,
): Promise<string> {
  // Search for the filter set
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill(filterSetName);
  await page.waitForTimeout(1500);

  // Find the row and read the first table cell (the status chip)
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell") })
    .filter({ hasText: filterSetName })
    .first();
  await expect(row).toBeVisible({ timeout: 10000 });
  // nth(0) is the checkbox; nth(1) is the status chip
  const statusCell = row.getByRole("gridcell").nth(1);
  return (await statusCell.innerText()).trim();
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("S4R-10741: Filter Set status real-time update", () => {
  test.setTimeout(240000);

  test("TC-01[CC-S4R-10741] Filter Set status updates to 'In Use' after being assigned to a Product Recommendation without page reload", async ({
    page,
  }) => {
    const fsName = `automfs${randAlpha(8)}`;
    let prName = "";

    try {
      // --- Setup: create a filter set and verify initial "Not In Use" status ---
      await createFilterSet(page, fsName);

      // Confirm the filter set is visible in the list with "Not In Use"
      await goToFilterSets(page);
      const initialStatus = await getFilterSetStatus(page, fsName);
      expect(initialStatus.toLowerCase()).toContain("not in use");

      // --- Assign the filter set to a test-owned Product Recommendation ---
      prName = await duplicatePRWithFilterSet(page, fsName);

      // --- In-app navigation to Filter Sets via sidebar (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert: the filter set now shows "In Use" ---
      const updatedStatus = await getFilterSetStatus(page, fsName);
      expect(updatedStatus.toLowerCase()).toContain("in use");
      expect(updatedStatus.toLowerCase()).not.toContain("not in use");
    } finally {
      if (prName) {
        await deleteProductRecommendationByName(page, prName);
      }
      await deleteFilterSetByName(page, fsName);
    }
  });

  test("TC-02[CC-S4R-10741] Filter Set status reverts to 'Not In Use' after removing it from a Product Recommendation without page reload", async ({
    page,
  }) => {
    const fsName = `automfs${randAlpha(8)}`;
    let prName = "";

    try {
      // Setup: create filter set and our own PR (a duplicate) using it
      await createFilterSet(page, fsName);
      prName = await duplicatePRWithFilterSet(page, fsName);

      // Confirm the filter set is "In Use" via in-app navigation
      await navigateToFilterSetViaSidebar(page);
      const statusAfterAssign = await getFilterSetStatus(page, fsName);
      expect(statusAfterAssign.toLowerCase()).not.toContain("not in use");
      expect(statusAfterAssign.toLowerCase()).toContain("in use");

      // --- Edit the PR to remove the filter set ---
      await page.getByRole("button", { name: "Merchandising" }).click();
      await page.waitForTimeout(400);
      await page
        .getByRole("button", { name: "Product Recommendations" })
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
      await openPRForEdit(page, prName);

      // Clear the filter set field — hover to reveal the MUI clear button, then click it
      const filterSetCombo = page.getByRole("combobox", {
        name: /filter set/i,
      });
      await expect(filterSetCombo).toHaveValue(fsName, { timeout: 10000 });
      await filterSetCombo.hover();
      await page.waitForTimeout(400);
      const clearBtn = page
        .locator(
          'button[aria-label="Clear"], button[title="Clear"], .MuiAutocomplete-clearIndicator',
        )
        .last();
      if (await clearBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await clearBtn.click();
      } else {
        // Fallback: focus, select all and clear via keyboard
        await filterSetCombo.click();
        await page.keyboard.press("Control+A");
        await page.keyboard.press("Delete");
        await page.keyboard.press("Escape");
      }
      await page.waitForTimeout(300);

      // Save the changes
      await page.getByRole("button", { name: /^save$/i }).click();
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);

      // --- In-app navigation to Filter Sets (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert: filter set status is back to "Not In Use" without a page reload ---
      const statusAfterRemove = await getFilterSetStatus(page, fsName);
      expect(statusAfterRemove.toLowerCase()).toContain("not in use");
    } finally {
      if (prName) {
        await deleteProductRecommendationByName(page, prName);
      }
      await deleteFilterSetByName(page, fsName);
    }
  });

  test("TC-04[CC-S4R-10741] Filter Set status reverts to 'Not In Use' after deleting the Product Recommendation without page reload", async ({
    page,
  }) => {
    const fsName = `automfs${randAlpha(8)}`;
    let prName = "";

    try {
      // Setup: create filter set and our own PR (a duplicate) using it
      await createFilterSet(page, fsName);
      prName = await duplicatePRWithFilterSet(page, fsName);

      // Verify it's "In Use" via sidebar navigation
      await navigateToFilterSetViaSidebar(page);
      const statusAfterAssign = await getFilterSetStatus(page, fsName);
      expect(statusAfterAssign.toLowerCase()).not.toContain("not in use");
      expect(statusAfterAssign.toLowerCase()).toContain("in use");

      // --- Delete the Product Recommendation we created ---
      await page.getByRole("button", { name: "Merchandising" }).click();
      await page.waitForTimeout(400);
      await page
        .getByRole("button", { name: "Product Recommendations" })
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
      const prRow = prGridRows(page).filter({ hasText: prName }).first();
      await expect(prRow).toBeVisible({ timeout: 20000 });
      await prRow.hover();
      await page.waitForTimeout(300);
      await prRow.getByRole("button").last().click({ force: true });
      await page.getByRole("menuitem", { name: /delete/i }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(prName, { timeout: 5000 });
      await dialog
        .getByRole("button", { name: /^delete$/i })
        .first()
        .click();
      await expect(prGridRows(page).filter({ hasText: prName })).toHaveCount(
        0,
        { timeout: 15000 },
      );

      // --- In-app navigation to Filter Sets (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert: filter set status is "Not In Use" without a page reload ---
      const statusAfterDelete = await getFilterSetStatus(page, fsName);
      expect(statusAfterDelete.toLowerCase()).toContain("not in use");
    } finally {
      // Only ever deletes the PR this test created (no-op if already gone).
      if (prName) {
        await deleteProductRecommendationByName(page, prName);
      }
      await deleteFilterSetByName(page, fsName);
    }
  });

  test("TC-03[CC-S4R-10741] Both Filter Set statuses update correctly when switching Filter Sets on a Product Recommendation without page reload", async ({
    page,
  }) => {
    const fsNameA = `automfsa${randAlpha(7)}`;
    const fsNameB = `automfsb${randAlpha(7)}`;
    let prName = "";

    try {
      // Setup: create two filter sets
      await createFilterSet(page, fsNameA);
      await createFilterSet(page, fsNameB);

      // Assign Filter Set A to our own PR (a duplicate)
      prName = await duplicatePRWithFilterSet(page, fsNameA);

      // Verify Filter Set A is "In Use" via sidebar navigation
      await navigateToFilterSetViaSidebar(page);
      const statusAInitial = await getFilterSetStatus(page, fsNameA);
      expect(statusAInitial.toLowerCase()).not.toContain("not in use");
      expect(statusAInitial.toLowerCase()).toContain("in use");

      // --- Edit the PR: switch from Filter Set A to Filter Set B ---
      await page.getByRole("button", { name: "Merchandising" }).click();
      await page.waitForTimeout(400);
      await page
        .getByRole("button", { name: "Product Recommendations" })
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
      await openPRForEdit(page, prName);

      // Clear current filter set — hover to reveal the MUI clear button
      const filterSetComboEdit = page.getByRole("combobox", {
        name: /filter set/i,
      });
      await expect(filterSetComboEdit).toHaveValue(fsNameA, { timeout: 10000 });
      await filterSetComboEdit.hover();
      await page.waitForTimeout(400);
      const clearBtnEdit = page
        .locator(
          'button[aria-label="Clear"], button[title="Clear"], .MuiAutocomplete-clearIndicator',
        )
        .last();
      if (await clearBtnEdit.isVisible({ timeout: 5000 }).catch(() => false)) {
        await clearBtnEdit.click();
        await page.waitForTimeout(300);
      }

      // Assign Filter Set B using the combobox (same pattern as createProductRecommendation)
      await filterSetComboEdit.click();
      await page.waitForTimeout(300);
      await filterSetComboEdit.fill(fsNameB);
      await page.waitForTimeout(800);
      await page
        .getByRole("option", { name: new RegExp(fsNameB, "i") })
        .first()
        .click();
      await page.waitForTimeout(300);

      // Save
      await page.getByRole("button", { name: /^save$/i }).click();
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);

      // --- In-app navigation to Filter Sets (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert: Filter Set A is "Not In Use", Filter Set B is "In Use" ---
      const statusAUpdated = await getFilterSetStatus(page, fsNameA);
      expect(statusAUpdated.toLowerCase()).toContain("not in use");

      // Clear search and check Filter Set B
      const searchInput = page
        .getByRole("textbox", { name: /search/i })
        .first();
      await searchInput.clear();
      await page.waitForTimeout(500);
      const statusBUpdated = await getFilterSetStatus(page, fsNameB);
      expect(statusBUpdated.toLowerCase()).toContain("in use");
      expect(statusBUpdated.toLowerCase()).not.toContain("not in use");
    } finally {
      if (prName) {
        await deleteProductRecommendationByName(page, prName);
      }
      await deleteFilterSetByName(page, fsNameA);
      await deleteFilterSetByName(page, fsNameB);
    }
  });

  test("TC-05[CC-S4R-10741] Multiple Filter Sets update status correctly when multiple Product Recommendations are created without page reload", async ({
    page,
  }) => {
    const fsNameA = `automfsa${randAlpha(7)}`;
    const fsNameB = `automfsb${randAlpha(7)}`;
    const fsNameC = `automfsc${randAlpha(7)}`;
    let prName1 = "";
    let prName2 = "";

    try {
      // Setup: create three filter sets, all "Not In Use"
      await createFilterSet(page, fsNameA);
      await createFilterSet(page, fsNameB);
      await createFilterSet(page, fsNameC);

      // Create PR1 using Filter Set A
      prName1 = await duplicatePRWithFilterSet(page, fsNameA);

      // Create PR2 using Filter Set B
      prName2 = await duplicatePRWithFilterSet(page, fsNameB);

      // --- In-app navigation to Filter Sets (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert Filter Set A is "In Use" ---
      const statusA = await getFilterSetStatus(page, fsNameA);
      expect(statusA.toLowerCase()).toContain("in use");
      expect(statusA.toLowerCase()).not.toContain("not in use");

      // --- Assert Filter Set B is "In Use" ---
      const searchInput = page
        .getByRole("textbox", { name: /search/i })
        .first();
      await searchInput.clear();
      await page.waitForTimeout(500);
      const statusB = await getFilterSetStatus(page, fsNameB);
      expect(statusB.toLowerCase()).toContain("in use");
      expect(statusB.toLowerCase()).not.toContain("not in use");

      // --- Assert Filter Set C is still "Not In Use" ---
      await searchInput.clear();
      await page.waitForTimeout(500);
      const statusC = await getFilterSetStatus(page, fsNameC);
      expect(statusC.toLowerCase()).toContain("not in use");
    } finally {
      // Only ever deletes PRs this test created.
      if (prName1) await deleteProductRecommendationByName(page, prName1);
      if (prName2) await deleteProductRecommendationByName(page, prName2);
      await deleteFilterSetByName(page, fsNameA);
      await deleteFilterSetByName(page, fsNameB);
      await deleteFilterSetByName(page, fsNameC);
    }
  });

  test("TC-06[CC-S4R-10741] Filter Set status reverts to 'Not In Use' after the assigned Product Recommendation is deleted without page reload", async ({
    page,
  }) => {
    const fsName = `automfs${randAlpha(8)}`;
    let prName = "";

    try {
      // Setup: create a filter set and our own PR (a duplicate) that uses it
      await createFilterSet(page, fsName);
      prName = await duplicatePRWithFilterSet(page, fsName);

      // Confirm the filter set is "In Use" via in-app navigation
      await navigateToFilterSetViaSidebar(page);
      const statusInUse = await getFilterSetStatus(page, fsName);
      expect(statusInUse.toLowerCase()).not.toContain("not in use");
      expect(statusInUse.toLowerCase()).toContain("in use");

      // --- Delete the Product Recommendation we created ---
      await page.getByRole("button", { name: "Merchandising" }).click();
      await page.waitForTimeout(400);
      await page
        .getByRole("button", { name: "Product Recommendations" })
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
      const prRow = prGridRows(page).filter({ hasText: prName }).first();
      await expect(prRow).toBeVisible({ timeout: 20000 });
      await prRow.hover();
      await page.waitForTimeout(300);
      await prRow.getByRole("button").last().click({ force: true });
      await page.getByRole("menuitem", { name: /delete/i }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(prName, { timeout: 5000 });
      await dialog
        .getByRole("button", { name: /^delete$/i })
        .first()
        .click();
      await expect(prGridRows(page).filter({ hasText: prName })).toHaveCount(
        0,
        { timeout: 15000 },
      );

      // --- In-app navigation to Filter Sets (no reload) ---
      await navigateToFilterSetViaSidebar(page);

      // --- Assert: filter set status is "Not In Use" without a page reload ---
      const statusNotInUse = await getFilterSetStatus(page, fsName);
      expect(statusNotInUse.toLowerCase()).toContain("not in use");
    } finally {
      // Only ever deletes the PR this test created (no-op if already gone).
      if (prName) {
        await deleteProductRecommendationByName(page, prName);
      }
      await deleteFilterSetByName(page, fsName);
    }
  });
});
