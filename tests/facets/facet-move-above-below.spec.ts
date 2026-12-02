import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the test collection/area.
 *  Both envs use collection "productsClothing" and area "marcinautomation".
 *  The area is always "marcinautomation" (same convention as the rules tests).
 *  The Facets page lives under /merchandising/navigations/{collection}/{area}. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  // Check if the correct area is already selected; if not, select marcinautomation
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

/** Returns the property names already used by existing facets (text before " ("). */
async function getUsedPropertyNames(page: Page): Promise<string[]> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  const used: string[] = [];
  for (let i = 0; i < count; i++) {
    const cells = rows.nth(i).locator('[role="gridcell"]');
    // Skip the empty-state row ("No data available"), which has a single cell
    if ((await cells.count()) < 3) continue;
    const cell = (await cells.nth(3).innerText()).trim();
    const prop = cell.split(" (")[0].trim();
    if (prop) used.push(prop);
  }
  return used;
}

/** Number of real facet rows (excludes the single-cell "No data available" row). */
async function countFacets(page: Page): Promise<number> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  let real = 0;
  for (let i = 0; i < count; i++) {
    if ((await rows.nth(i).locator('[role="gridcell"]').count()) >= 3) real++;
  }
  return real;
}

/** Creates one facet, choosing a Property Name from the dropdown that is not
 *  already used by any other facet (so every created facet has a distinct
 *  property name). Must be called from the Facets list page. */
async function createFacet(page: Page) {
  const usedProps = await getUsedPropertyNames(page);

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  // Property Name (required) — the first text input opens a searchable dropdown
  const propInput = page.locator('input[type="text"]').first();
  await propInput.click();
  await page.waitForTimeout(1000);

  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 10000 });

  const optionCount = await options.count();
  let chosenProp = "";
  for (let i = 0; i < optionCount; i++) {
    const text = (await options.nth(i).innerText()).trim();
    const prop = text.split(" (")[0].trim();
    if (prop && !usedProps.includes(prop)) {
      await options.nth(i).click();
      chosenProp = prop;
      break;
    }
  }
  expect(chosenProp, "an unused property name should be available").not.toBe(
    "",
  );
  console.log("✅ Created facet with property:", chosenProp);

  // Display Name (required) — unique per facet
  const displayName = `cc-facet-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await page.locator('input[name="name"]').fill(displayName);

  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Guarantees at least `min` facets exist, each with a distinct property name. */
async function ensureAtLeastFacets(page: Page, min: number) {
  let count = await countFacets(page);
  let guard = 0;
  while (count < min) {
    console.log(`ℹ️ ${count}/${min} facets — creating another`);
    await createFacet(page);
    await goToFacets(page);
    count = await countFacets(page);
    if (++guard > min + 5) throw new Error("Unable to create enough facets");
  }
  console.log(`✅ ${count} facets available`);
}

/** Display-Name cell text of a facet row (3rd cell — "property (displayName)"). */
async function rowName(row: Locator): Promise<string> {
  return (await row.locator('[role="gridcell"]').nth(3).innerText()).trim();
}

/** Opens the "..." menu on the given row and clicks "Move Above/Below". */
async function openMoveDialog(page: Page, row: Locator) {
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: /move above\/below/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  return dialog;
}

test.describe("Facet Move Above/Below", () => {
  test.setTimeout(180000);

  // Every test needs at least 5 facets (each with a distinct property name)
  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureAtLeastFacets(page, 5);
  });

  test('9[CC] Validate that the user can BOOST Facet Priority number via clicking on "..." -> Move Above/Below -> add valid Priority number (eg: 1)', async ({
    page,
  }) => {
    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
    const total = await rows.count();

    // Boost the LAST facet to the top (priority 1)
    const lastRow = rows.nth(total - 1);
    const movedName = await rowName(lastRow);
    // Stored priorities can have gaps; the moved facet takes the top row's priority value
    const topPriority = (
      await rows.first().locator('[role="gridcell"]').nth(2).innerText()
    ).trim();
    console.log(`Boosting "${movedName}" to priority 1`);

    const dialog = await openMoveDialog(page, lastRow);

    // "Above" is the default selection; ensure it is checked
    await dialog.getByRole("radio", { name: /above/i }).check();
    await expect(dialog.getByRole("radio", { name: /above/i })).toBeChecked();

    // Enter a valid priority number: 1 (top)
    const priorityInput = dialog.locator('input[type="number"]');
    await priorityInput.fill("1");

    const moveBtn = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveBtn).toBeEnabled({ timeout: 5000 });
    await moveBtn.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // The boosted facet is now first, with the previous top row's priority
    const newFirst = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    await expect(newFirst).toContainText(movedName, { timeout: 10000 });
    await expect(newFirst.locator('[role="gridcell"]').nth(2)).toHaveText(
      topPriority,
    );
  });

  test('10[CC] Validate that the user can BURY Facets Priority number via clicking on "..." -> Move Above/Below -> add valid Priority number (eg: last position)', async ({
    page,
  }) => {
    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
    // Grid is paginated, so read the total facet count from the footer ("1 - 24 of 26")
    const footer = page.locator(".MuiDataGrid-footerContainer");
    const rangeText = await footer.getByText(/\d+ - \d+ of \d+/).innerText();
    const total = Number(rangeText.match(/of (\d+)/)![1]);

    // Bury the FIRST facet to the last position
    const firstRow = rows.first();
    const movedName = await rowName(firstRow);
    console.log(`Burying "${movedName}" to last position (${total})`);

    const dialog = await openMoveDialog(page, firstRow);

    // Select "Below"
    await dialog.getByRole("radio", { name: /below/i }).check();
    await expect(dialog.getByRole("radio", { name: /below/i })).toBeChecked();

    const priorityInput = dialog.locator('input[type="number"]');
    await priorityInput.fill(String(total));

    const moveBtn = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveBtn).toBeEnabled({ timeout: 5000 });
    await moveBtn.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Go to the last page (last footer button) if there is more than one page
    const lastPageBtn = footer.locator("button").last();
    if (await lastPageBtn.isEnabled()) {
      await lastPageBtn.click();
      await page.waitForTimeout(1000);
    }

    // The buried facet is now in the last row
    const updatedRows = page.locator(
      '[role="grid"] [role="rowgroup"] [role="row"]',
    );
    await expect(updatedRows.last()).toContainText(movedName, {
      timeout: 10000,
    });
  });

  test("11[CC] Validate that the user is able to see Move Above/Below pop-up window with all components", async ({
    page,
  }) => {
    const firstRow = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const dialog = await openMoveDialog(page, firstRow);

    // Header: "Move Above/Below"
    await expect(
      dialog.getByRole("heading", { name: /move above\/below/i }),
    ).toBeVisible({ timeout: 5000 });

    // "Move [facet name]:" text
    await expect(dialog.getByText(/move .+:/i)).toBeVisible({ timeout: 5000 });

    // Above radio button
    await expect(dialog.getByRole("radio", { name: /above/i })).toBeVisible();
    // Below radio button
    await expect(dialog.getByRole("radio", { name: /below/i })).toBeVisible();

    // Priority number field — accepts only integers (HTML number input)
    const priorityInput = dialog.locator('input[type="number"]');
    await expect(priorityInput).toBeVisible();
    expect(await priorityInput.getAttribute("type")).toBe("number");

    // Cancel button
    await expect(dialog.getByRole("button", { name: /cancel/i })).toBeVisible();
    // Move button
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeVisible();

    // Close the dialog
    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });

  test('12,13[CC] Validate that the user sees "Must be a valid priority value." text and DISABLED Move button after adding invalid priority number', async ({
    page,
  }) => {
    const firstRow = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const dialog = await openMoveDialog(page, firstRow);

    const priorityInput = dialog.locator('input[type="number"]');

    // Enter an invalid priority value (0 — below the minimum of 1)
    await priorityInput.fill("0");
    await page.waitForTimeout(300);

    // Validation message is shown
    await expect(
      dialog.getByText(/must be a valid priority value/i),
    ).toBeVisible({ timeout: 5000 });

    // Move button is disabled
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeDisabled({
      timeout: 5000,
    });

    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });

  test("14[CC] Validate that the user sees ENABLED Move button after adding valid priority number", async ({
    page,
  }) => {
    const firstRow = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const dialog = await openMoveDialog(page, firstRow);

    const priorityInput = dialog.locator('input[type="number"]');

    // First an invalid value disables Move...
    await priorityInput.fill("0");
    await page.waitForTimeout(300);
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeDisabled({
      timeout: 5000,
    });

    // ...then a valid value (1) enables it and clears the validation message
    await priorityInput.fill("1");
    await page.waitForTimeout(300);
    await expect(
      dialog.getByText(/must be a valid priority value/i),
    ).toHaveCount(0, { timeout: 5000 });
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeEnabled({
      timeout: 5000,
    });

    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });
});
