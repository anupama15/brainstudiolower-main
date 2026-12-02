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
    if ((await cells.count()) < 3) continue;
    const cell = (await cells.nth(3).innerText()).trim();
    const prop = cell.split(" (")[0].trim();
    if (prop) used.push(prop);
  }
  return used;
}

/** Creates one facet with a distinct (unused) property name. */
async function createFacet(page: Page) {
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

  await page.locator('input[name="name"]').fill(`cc-facet-${Date.now()}`);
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
    console.log("ℹ️ No facets found — creating one");
    await createFacet(page);
    await goToFacets(page);
  }
}

/** The "Copyable to other areas" checkbox for a facet row (column index 6). */
function copyableCheckbox(row: Locator): Locator {
  return row.locator('[role="gridcell"]').nth(7).getByRole("switch");
}

/** Sets the first row's Copyable checkbox to the desired state.
 *  Toggling persists and shows the "Task 'Update facet' completed!" toast. */
async function setCopyable(page: Page, desired: boolean) {
  const checkbox = copyableCheckbox(
    page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first(),
  );
  if ((await checkbox.isChecked()) !== desired) {
    await checkbox.click();
    await expect(
      page.getByText('Task "Update facet" completed!').first(),
    ).toBeVisible({
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
  }
}

/** Opens the "..." context menu for the first facet row. */
async function openFirstRowMenu(page: Page) {
  const row = page
    .locator('[role="grid"] [role="rowgroup"] [role="row"]')
    .first();
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click();
  await page.waitForTimeout(400);
}

test.describe("Facet Copyable to Other Areas", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureFacetExists(page);
  });

  test("18[CC] Validate that the user can see Copyable to other areas checkbox for every Facet in the table", async ({
    page,
  }) => {
    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
    const total = await rows.count();
    expect(total).toBeGreaterThan(0);

    // Every facet row exposes a switch in the "Copyable" column (index 7)
    for (let i = 0; i < total; i++) {
      const copyableCell = rows.nth(i).locator('[role="gridcell"]').nth(7);
      await expect(copyableCell).toBeVisible({ timeout: 10000 });
      await expect(copyableCell.getByRole("switch")).toHaveCount(1);
    }
  });

  test("19[CC] Validate that the user can turn ON Copyable to other areas checkbox", async ({
    page,
  }) => {
    // Start from OFF
    await setCopyable(page, false);

    const checkbox = copyableCheckbox(
      page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first(),
    );
    await expect(checkbox).not.toBeChecked();

    // Turn ON
    await checkbox.click();
    await expect(
      page.getByText('Task "Update facet" completed!').first(),
    ).toBeVisible({
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await expect(
      copyableCheckbox(
        page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first(),
      ),
    ).toBeChecked({ timeout: 10000 });

    // Cleanup: turn OFF again
    await setCopyable(page, false);
  });

  test("20[CC] Validate that the user can turn OFF Copyable to other areas checkbox", async ({
    page,
  }) => {
    // Start from ON
    await setCopyable(page, true);

    const checkbox = copyableCheckbox(
      page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first(),
    );
    await expect(checkbox).toBeChecked();

    // Turn OFF
    await checkbox.click();
    await expect(
      page.getByText('Task "Update facet" completed!').first(),
    ).toBeVisible({
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await expect(
      copyableCheckbox(
        page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first(),
      ),
    ).not.toBeChecked({ timeout: 10000 });
  });

  test("21[CC] Validate that the user is able to see Copy to Area btn if Copyable to other areas checkbox is turned ON", async ({
    page,
  }) => {
    // Ensure Copyable is ON
    await setCopyable(page, true);

    // The "..." menu offers "Copy to Area"
    await openFirstRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");

    // Cleanup: turn OFF
    await setCopyable(page, false);
  });

  test("22[CC] Validate that the user is NOT able to see Copy to Area btn if Copyable to other areas checkbox is turned OFF", async ({
    page,
  }) => {
    // Ensure Copyable is OFF
    await setCopyable(page, false);

    // The "..." menu does NOT offer "Copy to Area"
    await openFirstRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toHaveCount(0, { timeout: 5000 });
    await page.keyboard.press("Escape");
  });
});
