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
 * Opens the Duplicate form for the first zone row.
 * Returns the source zone name read from the Name column.
 */
async function openDuplicateForm(page: Page): Promise<string> {
  await goToZones(page);
  const firstRow = zoneRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  const sourceZoneName = (
    (await firstRow.getByRole("gridcell").nth(1).innerText()) ?? ""
  ).trim();
  expect(sourceZoneName.length).toBeGreaterThan(0);
  await firstRow.locator("button").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("menuitem", { name: /duplicate/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  return sourceZoneName;
}

test.describe("Zones Duplicate", () => {
  test.setTimeout(90000);

  let createdZoneName: string | undefined;

  test.afterEach(async ({ page }) => {
    if (!createdZoneName) return;
    const zoneName = createdZoneName;
    createdZoneName = undefined;

    await goToZones(page);
    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);

    // hasText is a substring match, so require the exact name in the Name cell.
    const row = zoneRows(page)
      .filter({
        has: page.getByRole("gridcell", { name: zoneName, exact: true }),
      })
      .first();
    if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;

    await row.getByRole("button", { name: /more options/i }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(row).toBeHidden({ timeout: 15000 });
    console.log(`🧹 Deleted zone "${zoneName}"`);
  });

  test('37 Validate that the user can duplicate Zone via clicking on "..." -> Duplicate button -> Create button', async ({
    page,
  }) => {
    await goToZones(page);

    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Read the source zone name from the Name column (2nd cell, after checkbox).
    const nameCell = firstRow.getByRole("gridcell").nth(1);
    const sourceZoneName = ((await nameCell.innerText()) ?? "").trim();
    expect(sourceZoneName.length).toBeGreaterThan(0);

    // Click the "..." (3-dot) action button on the first row.
    await firstRow.locator("button").first().click();
    await page.waitForTimeout(400);

    // Click "Duplicate" from the context menu.
    await page
      .getByRole("menuitem", { name: /duplicate/i })
      .first()
      .click();

    // Wait for the Duplicate (Create) page to open — URL ends with /_create.
    await page.waitForURL(/_create/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Verify the "Create Zone" heading is shown on the duplicate page.
    await expect(page.getByText(/create zone/i).first()).toBeVisible({
      timeout: 10000,
    });

    // The Name input should be pre-filled with the source zone name + "_COPY"
    // (the app appends "_COPY2", "_COPY3", etc. if duplicates already exist).
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    const duplicateName = await nameInput.inputValue();
    expect(duplicateName).toContain(sourceZoneName);
    expect(duplicateName).toContain("_COPY");

    // Click the CREATE button to confirm the duplication.
    createdZoneName = duplicateName;
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Wait for navigation away from the _create page.
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Verify the success message: Task "Create zone" completed!
    await expect(
      page.getByText(/create\s+zone.*completed|task.*create\s+zone/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test('38 Validate that the user is able to see added "_COPY" text to existing Zone name (eg: name "zone" -> after duplicate it will be "zone_COPY")', async ({
    page,
  }) => {
    const sourceZoneName = await openDuplicateForm(page);

    const nameValue = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();

    // The name must start with the source zone name and end with _COPY (or _COPY2, _COPY3…).
    expect(nameValue).toContain(sourceZoneName);
    expect(nameValue).toMatch(/_COPY\d*$/);
  });

  test("39 Validate that the user has same pre-filled field at opened Zone create window after clicking on Duplicate button", async ({
    page,
  }) => {
    const sourceZoneName = await openDuplicateForm(page);

    // Name field — contains the source zone name with _COPY suffix.
    const nameValue = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();
    expect(nameValue).toContain(sourceZoneName);
    expect(nameValue).toContain("_COPY");

    // Zone Type dropdown — pre-filled with the source zone's type.
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 5000 });
    const zoneTypeText = ((await combobox.textContent()) ?? "").trim();
    expect(
      zoneTypeText.length,
      "Zone Type dropdown should show a pre-filled value",
    ).toBeGreaterThan(0);

    // Custom value field — may be a plain textarea OR a rich-text contenteditable
    // editor (e.g. when Zone Type is "Rich Content" on upper env).
    const textarea = page.locator("textarea:not([readonly])").first();
    const richEditor = page.locator('[contenteditable="true"]').first();

    let customValueText = "";
    if (await textarea.isVisible({ timeout: 3000 }).catch(() => false)) {
      customValueText = ((await textarea.inputValue()) ?? "").trim();
    } else if (
      await richEditor.isVisible({ timeout: 3000 }).catch(() => false)
    ) {
      customValueText = ((await richEditor.textContent()) ?? "").trim();
    } else {
      throw new Error(
        "Custom value field not found (neither textarea nor rich-text editor is visible)",
      );
    }

    expect(
      customValueText.length,
      "Custom value field should show pre-filled content",
    ).toBeGreaterThan(0);
  });

  test('40 Validate that the user is able to see Task "Create zone" completed! message after successful duplicate', async ({
    page,
  }) => {
    await openDuplicateForm(page);
    createdZoneName = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();

    // Click CREATE to confirm the duplication.
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Wait for navigation away from the _create page.
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Verify the exact success toast: Task "Create zone" completed!
    await expect(
      page.getByText(/task "create zone" completed!/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });
});
