import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the active env's collection/area.
 *  The Facets page lives under /merchandising/navigations/{collection}/{area}. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  // Check if the correct area is already selected; if not, select it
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
    if ((await cells.count()) < 3) continue;
    const cell = (await cells.nth(3).innerText()).trim();
    const prop = cell.split(" (")[0].trim();
    if (prop) used.push(prop);
  }
  return used;
}

/** Creates a facet with a distinct (unused) property name and the given Display Name. */
async function createNamedFacet(page: Page, displayName: string) {
  const usedProps = await getUsedPropertyNames(page);

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  const propInput = page.locator('input[type="text"]').first();
  await propInput.click();
  await page.waitForTimeout(1000);

  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 10000 });
  const optionCount = await options.count();
  let chosenProp = "";
  for (let i = 0; i < optionCount; i++) {
    const prop = (await options.nth(i).innerText()).split(" (")[0].trim();
    if (prop && !usedProps.includes(prop)) {
      await options.nth(i).click();
      chosenProp = prop;
      break;
    }
  }
  expect(chosenProp, "an unused property name should be available").not.toBe(
    "",
  );

  await page.locator('input[name="name"]').fill(displayName);
  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Guarantees at least one facet exists, creating one if the list is empty. */
async function ensureFacetExists(page: Page) {
  const isEmpty = await page
    .getByText("No data available")
    .first()
    .isVisible()
    .catch(() => false);
  if (isEmpty) {
    await createNamedFacet(page, `cc-facet-${Date.now()}`);
    await goToFacets(page);
  }
}

/** Display Name (text inside parentheses) of a facet row. */
async function rowDisplayName(row: Locator): Promise<string> {
  const cell = (
    await row.locator('[role="gridcell"]').nth(3).innerText()
  ).trim();
  return cell.match(/\(([^)]+)\)/)?.[1] ?? cell;
}

/** Opens the "..." menu on the given row and clicks "Delete". Returns the dialog. */
async function openDeleteDialog(page: Page, row: Locator): Promise<Locator> {
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: /delete/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  return dialog;
}

test.describe("Facet Delete", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureFacetExists(page);
  });

  test('36[CC] Validate that the user is able to see Delete btn after clicking on "..."', async ({
    page,
  }) => {
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click();

    await expect(page.getByRole("menuitem", { name: /delete/i })).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press("Escape");
  });

  test("37[CC] Validate that the Delete Facet pop-up window appears after clicking on Delete btn", async ({
    page,
  }) => {
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const dialog = await openDeleteDialog(page, row);

    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: /delete facet/i }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("38[CC] Validate that the Delete Facet pop-up window has all components", async ({
    page,
  }) => {
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const displayName = await rowDisplayName(row);
    const dialog = await openDeleteDialog(page, row);

    // 1. "Are you sure you want to delete [facetName]?" text
    await expect(
      dialog.getByText(`Are you sure you want to delete ${displayName}?`),
    ).toBeVisible({ timeout: 5000 });
    // 2. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    // 3. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
  });

  test("39[CC] Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed", async ({
    page,
  }) => {
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    const displayName = await rowDisplayName(row);
    const dialog = await openDeleteDialog(page, row);

    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });

    // The facet was NOT deleted — its row is still present
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .filter({ hasText: displayName }),
    ).toHaveCount(1, { timeout: 5000 });
  });

  test("40[CC] Validate that the user is able to click on DELETE btn and this facet will be deleted", async ({
    page,
  }) => {
    // beforeEach -> ensureFacetExists() guarantees at least one row in the table.
    // Use the first existing facet rather than creating a new one.
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    await expect(row).toBeVisible({ timeout: 10000 });
    const name = await rowDisplayName(row);

    const dialog = await openDeleteDialog(page, row);
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    // The facet row is gone
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .filter({ hasText: name }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test('41[CC] Validate that the user is able to see Task "Remove facet [facetName]" completed! text after successful deletion', async ({
    page,
  }) => {
    // beforeEach -> ensureFacetExists() guarantees at least one row in the table.
    // Use the first existing facet rather than creating a new one.
    const row = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first();
    await expect(row).toBeVisible({ timeout: 10000 });
    const name = await rowDisplayName(row);

    const dialog = await openDeleteDialog(page, row);
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    // Success toast confirming the removal
    await expect(
      page.getByText(`Task "Remove facet ${name}" completed!`).first(),
    ).toBeVisible({ timeout: 10000 });
  });
});
