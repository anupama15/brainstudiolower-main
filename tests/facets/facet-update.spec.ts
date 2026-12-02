import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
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

/** Creates a facet, choosing a Property Name from the dropdown that is not
 *  already used by any other facet. Must be called from the Facets list page. */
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

  // Display Name (required)
  await page.locator('input[name="name"]').fill(`cc-facet-${Date.now()}`);

  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Guarantees at least one facet exists, creating one if the list is empty.
 *  An empty list renders a single "No data available" row. */
async function ensureFacetExists(page: Page) {
  const isEmpty = await page
    .getByText("No data available")
    .first()
    .isVisible()
    .catch(() => false);
  if (isEmpty) {
    console.log("ℹ️ No facets found — creating one");
    await createFacet(page);
    await goToFacets(page);
  }
}

/** Opens the first facet's "..." row menu and clicks "Edit". */
async function openFirstFacetViaEditMenu(page: Page) {
  const firstRow = page
    .locator('[role="grid"] [role="rowgroup"] [role="row"]')
    .first();
  await firstRow.hover();
  // The "..." action menu is the row's only button (a "more" icon button)
  await firstRow.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: "Edit" }).click();

  // The Edit drawer opens (id is added to the URL via client-side routing)
  await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 20000 });
  await expect(page.getByText("Edit Facet", { exact: true })).toBeVisible({
    timeout: 10000,
  });
}

test.describe("Facet Update", () => {
  test.setTimeout(120000);

  test("4[CC] Validate that the user can open Facet, edit Facet and save Facet with changes and WITH confirmation message", async ({
    page,
  }) => {
    // Step 1: Open the Facets list and make sure a facet exists
    await goToFacets(page);
    await ensureFacetExists(page);

    // Step 2: Open the facet via "..." -> "Edit"
    await openFirstFacetViaEditMenu(page);

    // Step 3: Edit the facet (change the Display Name)
    const nameInput = page.locator('input[name="name"]');
    const original = await nameInput.inputValue();
    const updated = `${original}-upd`;
    await nameInput.fill(updated);
    await page.waitForTimeout(500);

    // Step 4: Save the changes
    await page.getByRole("button", { name: "SAVE" }).click();

    // Step 5: A confirmation message must appear
    await expect(page.getByText('Task "Update facet" completed!')).toBeVisible({
      timeout: 20000,
    });

    // Step 6: The Edit drawer is closed and we are back on the facets list
    await expect(page).not.toHaveURL(/[?&]id=\d+/, { timeout: 10000 });
  });
});
