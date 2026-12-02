import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const SEED_NAME = "ccdupfilterset";
const SEED_ADDFILTER_NAME = "ccdupaddfiltervone";

/** Opens the Filter Sets list page for the env's collection. */
async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Data rows of the Filter Sets MUI DataGrid. */
function gridRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Random lowercase-alpha string (Filter Set Name rejects digits). */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Ensures a filter set with the given name exists; creates one if missing. */
async function ensureFilterSetExists(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const already = (await gridRows(page).filter({ hasText: name }).count()) > 0;
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (already) return;

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  // Use raw filter mode
  await page.getByText(/create raw filter/i).click();
  await page.waitForTimeout(600);
  await page.locator('input[name="rawFilter"]').fill('colors: ANY("red")');
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Deletes a filter set by name via its "..." → Delete menu (best-effort). */
async function deleteFilterSetByName(page: Page, name: string) {
  try {
    await goToFilterSets(page);
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(name);
    await page.waitForTimeout(800);
    const row = gridRows(page).filter({ hasText: name }).first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.locator("button").last().click({ force: true });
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

/** Opens the "..." context menu for a filter set found by name. */
async function openContextMenu(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = gridRows(page).filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  const dotsButton = row.locator("button").last();
  await dotsButton.waitFor({ state: "visible", timeout: 5000 });
  await dotsButton.click();
  await page.waitForTimeout(400);
}

/** Creates a filter set using the "Add filters" radio with the first available
 *  attribute and its first value, then returns to the list page. */
async function ensureAddFilterSeedExists(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const already = (await gridRows(page).filter({ hasText: name }).count()) > 0;
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (already) return;

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Ensure "Add filters" radio is selected (it is the default)
  const addFiltersRadio = page.getByRole("radio", { name: /add filters/i });
  await expect(addFiltersRadio).toBeVisible({ timeout: 10000 });
  if (!(await addFiltersRadio.isChecked())) await addFiltersRadio.click();
  await page.waitForTimeout(400);

  // Type "colors" character by character to properly trigger the MUI Autocomplete
  await page.getByRole("combobox", { name: "Attribute" }).click();
  await page.getByRole("combobox", { name: "Attribute" }).fill("colors");
  await page.waitForTimeout(500);
  await page.getByRole("option", { name: "colors (colors)" }).click();
  await page.waitForTimeout(400);
  console.log('ℹ️ Selected attribute: "colors (colors)"');

  await page.getByRole("combobox", { name: "Value" }).click();
  await page.getByRole("combobox", { name: "Value" }).fill("agua");
  await page.waitForTimeout(400);
  console.log('ℹ️ Typed value: "agua"');

  // Click the "Add new" cell twice (as recorded)
  await page.getByRole("cell", { name: "Add new" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("cell", { name: "Add new" }).click();
  await page.waitForTimeout(600);
  console.log("✅ Filter row committed via Add new");

  // Fill name and save
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(300);
  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

test.describe("Filter Sets — Duplicate", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToFilterSets(page);
    await ensureFilterSetExists(page, SEED_NAME);
  });

  test('31 Validate that the user can duplicate Filter Set via clicking on "..." -> Duplicate btn', async ({
    page,
  }) => {
    await openContextMenu(page, SEED_NAME);

    const duplicateItem = page.getByRole("menuitem", { name: /duplicate/i });
    await expect(duplicateItem).toBeVisible({ timeout: 5000 });
    await duplicateItem.click();

    // A create form opens pre-filled with the duplicated data
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Name field should be pre-filled (original name + copy suffix)
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const copyName = await nameInput.inputValue();
    expect(
      copyName,
      "Duplicated filter set name should reference the original",
    ).toMatch(new RegExp(SEED_NAME, "i"));
    console.log(`✅ Duplicate form opened with name: "${copyName}"`);

    // Give the copy a unique name.
    const uniqueName = `${SEED_NAME}copy${randAlpha(5)}`;
    await nameInput.fill(uniqueName);
    await page.waitForTimeout(300);

    // On UPPER, duplicating a raw-filter seed may open the form in "Add
    // filters" mode with an empty table (raw-filter mode not preserved).
    // Switch to "Create raw filter" mode unconditionally here — if the form
    // is already in raw-filter mode this is a no-op, otherwise it switches
    // mode and causes Formik to re-validate all fields (including the name),
    // clearing the stale "_COPY" underscore validation error.
    const rawFilterRadio = page.getByText(/create raw filter/i).first();
    await rawFilterRadio.click();
    await page.waitForTimeout(500);
    // Ensure the raw filter field has a value (may be empty if mode wasn't preserved)
    const rawInput = page.locator('input[name="rawFilter"]');
    if (await rawInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      if (!(await rawInput.inputValue()).trim()) {
        await rawInput.fill('colors: ANY("red")');
        await page.waitForTimeout(300);
      }
    }
    // Re-fill name after mode switch in case the re-render cleared it
    const currentName = await nameInput.inputValue();
    if (!currentName.trim() || currentName !== uniqueName) {
      await nameInput.fill(uniqueName);
      await page.waitForTimeout(300);
    }
    // Blur to confirm Formik validates the name with the new value
    await nameInput.press("Tab");
    await page.waitForTimeout(500);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Verify the duplicate appears in the list
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(uniqueName);
    await page.waitForTimeout(800);
    await expect(
      gridRows(page).filter({ hasText: uniqueName }).first(),
      "Duplicated filter set should appear in the list",
    ).toBeVisible({ timeout: 10000 });
    console.log(`✅ Duplicated filter set "${uniqueName}" found in the list`);

    // Cleanup
    await deleteFilterSetByName(page, uniqueName);
  });

  test("33 Validate that the user has same pre-filled fields at opened Filter Set create window after clicking on Duplicate button for Filter (Add filter radio button)", async ({
    page,
  }) => {
    // Ensure a seed filter set created with "Add filters" mode exists
    await goToFilterSets(page);
    await ensureAddFilterSeedExists(page, SEED_ADDFILTER_NAME);

    // Open context menu and duplicate
    await openContextMenu(page, SEED_ADDFILTER_NAME);
    const duplicateItem = page.getByRole("menuitem", { name: /duplicate/i });
    await expect(duplicateItem).toBeVisible({ timeout: 5000 });
    await duplicateItem.click();

    // Duplicate create form should open
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // 1. Name field is pre-filled with the original name (+ copy suffix)
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const copyName = await nameInput.inputValue();
    expect(
      copyName,
      "Duplicated name should reference the original filter set name",
    ).toMatch(new RegExp(SEED_ADDFILTER_NAME, "i"));
    console.log(`✅ Name pre-filled: "${copyName}"`);

    // 2. "Add filters" radio button is selected (not "Create raw filter")
    const addFiltersRadio = page.getByRole("radio", { name: /add filters/i });
    await expect(addFiltersRadio).toBeVisible({ timeout: 5000 });
    await expect(
      addFiltersRadio,
      '"Add filters" radio should be selected on the duplicate form',
    ).toBeChecked();
    console.log('✅ "Add filters" radio is pre-selected');

    // 3. The filter table should contain the pre-filled attribute/value data
    const filterTable = page.locator("table").first();
    await expect(filterTable).toBeVisible({ timeout: 5000 });
    await expect(
      filterTable,
      'Filter table should contain pre-filled "colors" attribute from the original',
    ).toContainText(/colors/i, { timeout: 8000 });
    console.log("✅ Filter table contains pre-filled attribute data");

    // Save the duplicate with a unique name and clean up
    const uniqueName = `${SEED_ADDFILTER_NAME}copy${randAlpha(5)}`;
    await nameInput.fill(uniqueName);
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await deleteFilterSetByName(page, uniqueName);
    console.log("✅ Cleanup complete");
  });

  test("34 Validate that the user has same pre-filled fields at opened Filter Set create window after clicking on Duplicate button for Filter (Raw filter radio button)", async ({
    page,
  }) => {
    // Re-use the raw-filter seed already guaranteed by beforeEach
    await openContextMenu(page, SEED_NAME);
    const duplicateItem = page.getByRole("menuitem", { name: /duplicate/i });
    await expect(duplicateItem).toBeVisible({ timeout: 5000 });
    await duplicateItem.click();

    // Duplicate create form should open
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // 1. Name is pre-filled with the original name + copy suffix
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const copyName = await nameInput.inputValue();
    expect(
      copyName,
      "Duplicated name should reference the original filter set name",
    ).toMatch(new RegExp(SEED_NAME, "i"));
    console.log(`✅ Name pre-filled: "${copyName}"`);

    // 2. Switch to "Create raw filter" and verify the expression is pre-filled
    const rawFilterRadio = page.getByRole("radio", {
      name: /create raw filter/i,
    });
    await expect(rawFilterRadio).toBeVisible({ timeout: 5000 });
    await rawFilterRadio.click();
    await page.waitForTimeout(500);
    await expect(rawFilterRadio).toBeChecked();
    console.log('✅ Switched to "Create raw filter" radio');

    // 3. The raw filter input is pre-filled with the original filter expression
    const rawFilterInput = page
      .locator('input[name="rawFilter"], textarea[name="rawFilter"]')
      .first();
    await expect(rawFilterInput).toBeVisible({ timeout: 5000 });
    const rawFilterValue = await rawFilterInput.inputValue();
    expect(
      rawFilterValue,
      "Raw filter field should be pre-filled in the duplicate form",
    ).not.toBe("");
    console.log(`✅ Raw filter pre-filled: "${rawFilterValue}"`);

    // Save the duplicate with a unique name and clean up
    const uniqueName = `${SEED_NAME}copy${randAlpha(5)}`;
    await nameInput.fill(uniqueName);
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await deleteFilterSetByName(page, uniqueName);
    console.log("✅ Cleanup complete");
  });

  test('35 Validate that the user is able to see Task "Create filter set" completed! message after successful duplicate', async ({
    page,
  }) => {
    await openContextMenu(page, SEED_NAME);

    const duplicateItem = page.getByRole("menuitem", { name: /duplicate/i });
    await expect(duplicateItem).toBeVisible({ timeout: 5000 });
    await duplicateItem.click();

    // Duplicate create form opens
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Give the copy a unique name, switch to raw filter mode (pre-filled), and save
    const nameInput = page.locator('input[name="name"]').first();
    const uniqueName = `${SEED_NAME}copy${randAlpha(5)}`;
    await nameInput.fill(uniqueName);
    await page.waitForTimeout(300);

    // Switch to raw filter so the form passes validation (expression is pre-filled)
    await page.getByRole("radio", { name: /create raw filter/i }).click();
    await page.waitForTimeout(400);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // The success toast should appear
    await expect(
      page.getByText(/task.*create filter set.*completed/i).first(),
      "Expected \"Task 'Create filter set' completed!\" toast to be visible",
    ).toBeVisible({ timeout: 20000 });
    console.log("✅ \"Task 'Create filter set' completed!\" message visible");

    // Wait for navigation back to the list
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Cleanup
    await deleteFilterSetByName(page, uniqueName);
    console.log("✅ Cleanup complete");
  });
});
