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
    await page.waitForLoadState("networkidle").catch(() => {});

    // Click APPLY (the non-disabled button)
    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1500);
}

/** Returns the set of property names already used by existing facets.
 *  Each Display Name cell reads "propertyName (displayName)", so the property
 *  name is the text before " (". */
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

  // Open the create form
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
  console.log("✅ Selected unused property name:", chosenProp);

  // Display Name (required)
  const displayName = `cc-facet-${Date.now()}`;
  const nameInput = page.locator('input[name="name"]');
  await nameInput.fill(displayName);

  // Save the new facet
  await page.getByRole("button", { name: "CREATE" }).click();

  // Submitting leaves the create form (URL no longer ends in /_create)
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
    // Reload a clean list so the newly created facet appears as a real row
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

test.describe("Facet Read", () => {
  test.setTimeout(120000);

  test("1[CC] Validate that the user can open existing Facets by clicking on it's Display Name and scroll up/down", async ({
    page,
  }) => {
    // Step 1: Open the Facets list page
    await goToFacets(page);

    // Step 2: Ensure at least one facet exists — create one if the list is empty.
    // An empty list renders a single "No data available" row.
    const isEmpty = await page
      .getByText("No data available")
      .first()
      .isVisible()
      .catch(() => false);
    if (isEmpty) {
      console.log("ℹ️ No facets found — creating one");
      await createFacet(page);
      // Reload a clean list so the newly created facet appears as a real row
      await goToFacets(page);
    }

    // A real facet row has the Display Name in its 3rd cell
    const displayNameCell = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .first()
      .locator('[role="gridcell"]')
      .nth(3);
    await expect(displayNameCell).toBeVisible({ timeout: 15000 });

    // Step 3: Open the first facet by clicking on its Display Name
    const displayNameText = (await displayNameCell.innerText()).trim();
    console.log("ℹ️ Opening facet:", displayNameText);
    await displayNameCell
      .getByText(displayNameText, { exact: false })
      .first()
      .click();

    // Step 4: Verify the facet detail/edit form opened. The facet id is added to
    // the URL via a client-side query-param change (no full page load).
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByText("Property Name", { exact: false }).first(),
    ).toBeVisible({ timeout: 10000 });
    // The opened facet's Display Name is reflected in the form's name input
    await expect(page.locator('input[name="name"]')).toHaveValue(/.+/, {
      timeout: 10000,
    });

    // Step 5: Scroll the facet detail panel down, then back up
    const scrollPanel = page.locator('section[class*="isDrawerOpen"]').first();
    await expect(scrollPanel).toBeVisible({ timeout: 10000 });

    const initialTop = await scrollPanel.evaluate((el) => el.scrollTop);

    // Scroll down
    await scrollPanel.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await page.waitForTimeout(500);
    const afterScrollDown = await scrollPanel.evaluate((el) => el.scrollTop);
    expect(
      afterScrollDown,
      "panel should scroll down past its starting position",
    ).toBeGreaterThan(initialTop);

    // Scroll back up
    await scrollPanel.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.waitForTimeout(500);
    const afterScrollUp = await scrollPanel.evaluate((el) => el.scrollTop);
    expect(
      afterScrollUp,
      "panel should scroll back up toward the top",
    ).toBeLessThan(afterScrollDown);

    console.log(
      `✅ Scroll verified — down: ${afterScrollDown}px, up: ${afterScrollUp}px`,
    );
  });

  test('2[CC] Validate that the user can JUST open existing Facet by clicking on "..." -> "Edit" btn and close Facet without changes and without any confirmation modal window', async ({
    page,
  }) => {
    // Step 1: Open the Facets list and make sure a facet exists
    await goToFacets(page);
    await ensureFacetExists(page);

    // Step 2: Open the facet via "..." -> "Edit"
    await openFirstFacetViaEditMenu(page);

    // Step 3: Close the facet (CANCEL) without making any changes
    await page.getByRole("button", { name: "CANCEL" }).first().click();
    await page.waitForTimeout(1000);

    // Step 4: No confirmation modal should appear
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/discard all the changes/i)).toHaveCount(0);

    // Step 5: The Edit drawer is closed (back on the list, no facet id in URL)
    await expect(page).not.toHaveURL(/[?&]id=\d+/, { timeout: 10000 });
    await expect(page.getByText("Edit Facet", { exact: true })).toHaveCount(0);
  });

  test("3[CC] Validate that the user can open existing Facet, edit Facet and click on close Facet without changes and WITH confirmation modal window", async ({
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
    await nameInput.fill(`${original}-edited`);
    await page.waitForTimeout(500);

    // Step 4: Click close (CANCEL) — the drawer button, before the dialog appears
    await page.getByRole("button", { name: "CANCEL" }).first().click();

    // Step 5: A confirmation modal must appear with the discard-changes warning
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog).toContainText("You have made some changes");
    await expect(dialog).toContainText(
      "Do you want to discard all the changes you have made?",
    );
    await expect(dialog).toContainText("This cannot be reversed");

    // The modal offers DISCARD CHANGES and CANCEL actions
    await expect(
      dialog.getByRole("button", { name: /discard changes/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();

    // Step 6: Discard the changes to close the facet without saving (cleanup)
    await dialog.getByRole("button", { name: /discard changes/i }).click();
    await expect(page).not.toHaveURL(/[?&]id=\d+/, { timeout: 10000 });
  });
});
