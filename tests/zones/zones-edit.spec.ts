import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";

/** The Search input on the Zones page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** Data rows of the Zones grid (excludes the header row). */
function zoneRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Navigates to the Zones page (Merchandising -> Zones). */
async function goToZones(page: Page) {
  await page.goto("/merchandising/zones");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // If the collection/area context isn't applied yet the page shows an empty
  // state ("Select a collection and area to start"). Click APPLY to load it —
  // but only when the button is actually enabled.
  const emptyState = page
    .getByText(/select a collection and area to start/i)
    .first();
  if (await emptyState.isVisible({ timeout: 3000 }).catch(() => false)) {
    const applyBtn = page.locator('button:has-text("APPLY")').first();
    if (await applyBtn.isEnabled().catch(() => false)) {
      await applyBtn.click({ timeout: 10000 }).catch(() => {});
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
    }
  }

  // Wait for the "Loading" spinner to disappear and the list to be ready.
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await searchInput(page)
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  // Wait for the grid rows to render before returning.
  await zoneRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/**
 * Navigates to the Zones listing and opens the first row's Edit Zone page.
 * Returns the zone name read from the Name column.
 */
async function openFirstZoneEdit(page: Page): Promise<string> {
  await goToZones(page);
  const firstRow = zoneRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  const nameCell = firstRow.getByRole("gridcell").nth(1);
  const zoneName = ((await nameCell.innerText()) ?? "").trim();
  const zonesUrl = page.url();
  await nameCell.click();
  await page.waitForURL((u) => u.toString() !== zonesUrl, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  return zoneName;
}

test.describe("Zones Edit", () => {
  test.setTimeout(90000);

  let renamedZone: { original: string; edited: string } | undefined;

  test.afterEach(async ({ page }) => {
    if (!renamedZone) return;
    const { original, edited } = renamedZone;
    renamedZone = undefined;

    await goToZones(page);
    await searchInput(page).fill(edited);
    await page.waitForTimeout(1000);
    const row = zoneRows(page)
      .filter({
        has: page.getByRole("gridcell", { name: edited, exact: true }),
      })
      .first();
    if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;

    await row.getByRole("gridcell").nth(1).click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.locator('input[name="name"]').first().fill(original);
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await expect(page.getByText(/update\s+zone/i).first()).toBeVisible({
      timeout: 15000,
    });
    console.log(`↩️ Renamed "${edited}" back to "${original}"`);
  });

  test("24 Validate that the user is able to click on zone Name/line to open Edit Zone page", async ({
    page,
  }) => {
    await goToZones(page);

    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Read the zone name from the Name column (2nd cell, after the checkbox).
    const nameCell = firstRow.getByRole("gridcell").nth(1);
    const zoneName = ((await nameCell.innerText()) ?? "").trim();
    expect(zoneName.length).toBeGreaterThan(0);

    // Click the zone name / row link to navigate to the Edit Zone page.
    const zonesUrl = page.url();
    await nameCell.click();

    // The URL should change away from the zones listing page.
    await page.waitForURL((u) => u.toString() !== zonesUrl, {
      timeout: 15000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Verify we are on the Edit Zone page — the URL should contain the zone
    // path segment and the page should show the "Edit Zone" heading.
    const currentUrl = page.url();
    expect(currentUrl).toContain("/merchandising/zones/");

    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // The Name input should be pre-filled with the zone name we clicked on.
    await expect(page.locator('input[name="name"]').first()).toHaveValue(
      zoneName,
      { timeout: 10000 },
    );
  });

  test('25 Validate that the user is able to click on "..." -> Edit to open Edit Zone page', async ({
    page,
  }) => {
    await goToZones(page);
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Click the "..." (3-dot) action button on the row to open the context menu.
    await firstRow.locator("button").first().click();
    await page.waitForTimeout(400);

    // Click the "Edit" option in the context menu.
    await page
      .getByRole("menuitem", { name: /^edit$/i })
      .first()
      .click();

    // Wait for navigation to the Edit Zone page.
    await page.waitForURL(/\/merchandising\/zones\//, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    expect(page.url()).toContain("/merchandising/zones/");
    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("26 Validate that the user is able to see the list of fields below after going to Merchandising -> Zones-> Edit page", async ({
    page,
  }) => {
    const zoneName = await openFirstZoneEdit(page);

    // 1. Edit Zone header
    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. SAVE button
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. ZONE INFO text
    await expect(page.getByText(/zone\s*info/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 5. Name (required) input field with previously selected name
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await expect(nameInput).toHaveValue(zoneName, { timeout: 5000 });

    // 6. Zone Type (required) drop-down
    await expect(page.getByRole("combobox").first()).toBeVisible({
      timeout: 5000,
    });

    // 7. VIEW button
    await expect(
      page.getByRole("button", { name: /^view$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 8. Custom Value field — plain textarea for standard zones, or a
    // contenteditable rich-text editor when Zone Type is "Rich Content".
    const textarea = page.locator("textarea:not([readonly])").first();
    const richEditor = page.locator('[contenteditable="true"]').first();
    const hasTextarea = await textarea
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    const hasRichEditor = await richEditor
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    expect(
      hasTextarea || hasRichEditor,
      "Custom Value field (textarea or rich-text editor) should be visible",
    ).toBe(true);
  });

  test("28 Validate that the user can open existing Zone, edit it and click on CANCEL btn to close Zone without changes and WITH confirmation modal window", async ({
    page,
  }) => {
    await openFirstZoneEdit(page);

    // Make a change to trigger the unsaved-changes guard on CANCEL.
    const nameInput = page.locator('input[name="name"]').first();
    const originalName = await nameInput.inputValue();
    await nameInput.fill(originalName + " changed");
    await page.waitForTimeout(300);

    // Click CANCEL — the confirmation modal should appear.
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Verify the confirmation modal content.
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByText(/do you want to discard all the changes/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/this cannot be reversed/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("button", { name: /discard changes/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("29 Validate that the user is able to click on CANCEL btn in confirmation modal window and 1. Confirmation window will be closed 2. The user stays on Edit page", async ({
    page,
  }) => {
    await openFirstZoneEdit(page);

    // Make a change and open the CANCEL confirmation modal.
    const nameInput = page.locator('input[name="name"]').first();
    const originalName = await nameInput.inputValue();
    await nameInput.fill(originalName + " changed");
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Click CANCEL inside the modal → modal should close, user stays on edit page.
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // 1. Confirmation window is closed.
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeHidden({ timeout: 5000 });

    // 2. The user stays on the Edit Zone page.
    expect(page.url()).toContain("/merchandising/zones/");
    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("30 Validate that the user is able to click on DISCARD CHANGES btn in confirmation modal window and 1. Edit page closed 2. The user is redirected to Zones main page", async ({
    page,
  }) => {
    await openFirstZoneEdit(page);

    // Make a change and open the CANCEL confirmation modal.
    const nameInput = page.locator('input[name="name"]').first();
    const originalName = await nameInput.inputValue();
    await nameInput.fill(originalName + " changed");
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Click "Discard changes" → user should be redirected to the Zones main page.
    await page
      .getByRole("button", { name: /discard changes/i })
      .first()
      .click();

    // 1. Edit page is closed and 2. User is redirected to Zones main page.
    // The edit URL carries ?id=…; after discard the app returns to the zones
    // list which has no id query param.
    await page.waitForURL((u) => !u.searchParams.has("id"), { timeout: 15000 });
    await expect(page.getByText(/^edit zone$/i)).toBeHidden({ timeout: 5000 });
    expect(page.url()).toContain("/merchandising/zones");
  });

  test("33 Validate that the user can open existing Zone, make some changes, click on SAVE button", async ({
    page,
  }) => {
    const originalName = await openFirstZoneEdit(page);

    // Make a change.
    const nameInput = page.locator('input[name="name"]').first();
    const newName = "zone-edited-" + Date.now().toString().slice(-6);
    await nameInput.fill(newName);
    renamedZone = { original: originalName, edited: newName };
    await page.waitForTimeout(300);

    // Click SAVE.
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    // Verify success: "Update zone" completed message appears.
    await expect(page.getByText(/update\s+zone/i).first()).toBeVisible({
      timeout: 15000,
    });
  });
});
