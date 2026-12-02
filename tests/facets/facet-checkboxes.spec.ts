import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the test collection/area. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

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
    await page.waitForLoadState("networkidle").catch(() => {});

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1500);
}

/** Returns the number of real facet rows (excludes empty-state rows). */
async function countFacets(page: Page): Promise<number> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  let real = 0;
  for (let i = 0; i < count; i++) {
    if ((await rows.nth(i).locator('[role="gridcell"]').count()) >= 3) real++;
  }
  return real;
}

function facetRows(page: Page) {
  return page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
}

function rowCheckbox(row: ReturnType<typeof facetRows>) {
  return row.locator('[role="gridcell"]').nth(1).getByRole("checkbox");
}

function getCopyableToggle(row: ReturnType<typeof facetRows>) {
  return row.locator('[role="gridcell"]').nth(7).getByRole("switch");
}

test.describe("Facet row checkboxes", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
  });

  test("53 Validate that the user is able to see checkboxes at the left for each and every Facet line", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one facet row to validate",
    ).toBeGreaterThan(0);

    const rows = facetRows(page);
    const total = await rows.count();

    let realRowIndex = 0;
    for (let i = 0; i < total; i++) {
      const row = rows.nth(i);
      const cellCount = await row.locator('[role="gridcell"]').count();

      // Skip empty-state rows
      if (cellCount < 3) continue;

      // The row-selection checkbox lives inside the first <td>
      const checkbox = rowCheckbox(row);

      await expect(
        checkbox,
        `Row ${realRowIndex + 1}: expected a checkbox to be present in the first cell`,
      ).toHaveCount(1);

      await expect(
        checkbox,
        `Row ${realRowIndex + 1}: expected the checkbox to be visible`,
      ).toBeVisible();

      realRowIndex++;
    }

    console.log(
      `✅ Verified checkbox visible on all ${realRowIndex} facet row(s)`,
    );
  });

  test("54 Validate that the user can select a line via clicking on a checkbox", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one facet row to validate",
    ).toBeGreaterThan(0);

    const firstRow = facetRows(page).first();
    const checkbox = rowCheckbox(firstRow);

    // Checkbox should be unchecked initially
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();

    // Click the checkbox to select the row
    await checkbox.click();
    await page.waitForTimeout(300);

    // Checkbox should now be checked
    await expect(checkbox).toBeChecked();
    console.log("✅ Row selected successfully via checkbox click");

    // Uncheck to restore state
    await checkbox.click();
    await page.waitForTimeout(300);
    await expect(checkbox).not.toBeChecked();
    console.log("✅ Row deselected successfully — state restored");
  });

  test('55 Validate that the user is able to see "N Facets Selected" message after selecting a checkbox(-s)', async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least 2 facet rows to validate",
    ).toBeGreaterThanOrEqual(2);

    const rows = facetRows(page);

    // --- Select 1 row ---
    const checkbox1 = rowCheckbox(rows.first());
    await expect(checkbox1).toBeVisible();
    await checkbox1.click();
    await page.waitForTimeout(400);

    await expect(
      page.getByText(/1\s+facets?\s+selected/i),
      'Expected "1 Facet(s) Selected" message to appear',
    ).toBeVisible();
    console.log('✅ "1 Facets Selected" message visible');

    // --- Select a 2nd row ---
    const checkbox2 = rowCheckbox(rows.nth(1));
    await checkbox2.click();
    await page.waitForTimeout(400);

    await expect(
      page.getByText(/2\s+facets?\s+selected/i),
      'Expected "2 Facets Selected" message to appear',
    ).toBeVisible();
    console.log('✅ "2 Facets Selected" message visible');

    // --- Restore: deselect both ---
    await checkbox1.click();
    await checkbox2.click();
    await page.waitForTimeout(400);
    await expect(checkbox1).not.toBeChecked();
    await expect(checkbox2).not.toBeChecked();
    console.log("✅ State restored — both checkboxes unchecked");
  });

  test("56 Validate that the user is able to see COPY TO AREA btn after selecting checkbox(-s)", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one facet row to validate",
    ).toBeGreaterThan(0);

    const firstRow = facetRows(page).first();
    const checkbox = rowCheckbox(firstRow);

    await expect(checkbox).toBeVisible();

    // Before selecting — COPY TO AREA button should not be visible
    await expect(
      page.getByRole("button", { name: /copy to area/i }),
    ).not.toBeVisible();

    // Select the row
    await checkbox.click();
    await page.waitForTimeout(400);

    // COPY TO AREA button should now appear
    await expect(
      page.getByRole("button", { name: /copy to area/i }),
      'Expected "COPY TO AREA" button to be visible after selecting a row',
    ).toBeVisible();
    console.log('✅ "COPY TO AREA" button visible after checkbox selection');

    // Restore — deselect the row
    await checkbox.click();
    await page.waitForTimeout(400);
    await expect(checkbox).not.toBeChecked();
    console.log("✅ State restored — checkbox unchecked");
  });

  test("57 Validate that the user is able to see DELETE btn after selecting checkbox(-s)", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one facet row to validate",
    ).toBeGreaterThan(0);

    const firstRow = facetRows(page).first();
    const checkbox = rowCheckbox(firstRow);

    await expect(checkbox).toBeVisible();

    // Before selecting — DELETE button should not be visible
    await expect(
      page.locator("button").filter({ hasText: /^delete$/i }),
    ).not.toBeVisible();

    // Select the row
    await checkbox.click();
    await page.waitForTimeout(600);

    // DELETE button should now appear
    await expect(
      page.locator("button").filter({ hasText: /^delete$/i }),
      'Expected "DELETE" button to be visible after selecting a row',
    ).toBeVisible({ timeout: 8000 });
    console.log('✅ "DELETE" button visible after checkbox selection');

    // Restore — deselect the row
    await checkbox.click();
    await page.waitForTimeout(400);
    await expect(checkbox).not.toBeChecked();
    console.log("✅ State restored — checkbox unchecked");
  });

  test('58 Validate that the user is able to see disabled COPY TO AREA btn if "Copyable to other areas" toggle button is not selected', async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one facet row to validate",
    ).toBeGreaterThan(0);

    const firstRow = facetRows(page).first();

    // The Copyable toggle is in column index 6
    const copyableSwitch = getCopyableToggle(firstRow);

    // Ensure Copyable is OFF — turn it off if currently ON
    const wasOn = await copyableSwitch.isChecked();
    if (wasOn) {
      await copyableSwitch.click();
      await expect(page.getByText(/task .* completed/i).first()).toBeVisible({
        timeout: 20000,
      });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500);
    }
    await expect(copyableSwitch).not.toBeChecked();
    console.log("ℹ️ Copyable toggle is OFF");

    // Select the row
    const selectionCheckbox = rowCheckbox(firstRow);
    await selectionCheckbox.click();
    await page.waitForTimeout(400);

    // COPY TO AREA button should be visible but disabled
    const copyToAreaBtn = page.getByRole("button", { name: /copy to area/i });
    await expect(
      copyToAreaBtn,
      'Expected "COPY TO AREA" button to be visible',
    ).toBeVisible({ timeout: 8000 });
    await expect(
      copyToAreaBtn,
      'Expected "COPY TO AREA" button to be disabled when Copyable is OFF',
    ).toBeDisabled();
    console.log('✅ "COPY TO AREA" button is visible and disabled');

    // Restore — deselect row and turn Copyable back ON if it was originally ON
    await selectionCheckbox.click();
    await page.waitForTimeout(400);
    if (wasOn) {
      await copyableSwitch.click();
      await expect(page.getByText(/task .* completed/i).first()).toBeVisible({
        timeout: 20000,
      });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500);
      console.log("✅ Copyable toggle restored to ON");
    }
    console.log("✅ State restored");
  });
});
