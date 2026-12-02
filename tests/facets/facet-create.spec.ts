import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the test collection/area.
 *  Both envs use collection "productsClothing" and area "marcinautomation".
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
  await page.waitForTimeout(1000);
}

test.describe("Facet Creation", () => {
  test.setTimeout(90000);

  test("59[CC] Validate that the user is able to click on CREATE button", async ({
    page,
  }) => {
    // Step 1: Open the Facets page
    await goToFacets(page);

    // Step 2: Locate the CREATE control (rendered as a link to the _create page)
    const createBtn = page.getByRole("link", { name: /create/i }).first();

    // Step 3: Verify the CREATE button is visible and enabled
    await expect(createBtn).toBeVisible({ timeout: 40000 });
    await expect(createBtn).toBeEnabled();

    // Step 4: Verify the button has a real clickable area
    const box = await createBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);

    // Step 5: Click on the CREATE button
    await createBtn.click();
  });
});
