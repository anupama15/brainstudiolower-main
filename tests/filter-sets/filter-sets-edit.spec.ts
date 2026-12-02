import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Toast that appears after saving an edit. */
const TASK_COMPLETED_REGEX = /update filter set.*completed/i;

/** Random lowercase-alpha string. The Filter Set Name field rejects digits
 *  ("Must contain only letters or symbols"). */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Filters the table to rows last-modified by the test user (marcin1). The
 *  Search field matches both Name and Last Modified columns, so typing
 *  "marcin1" isolates rows owned by us — without picking up rows from other
 *  marcin* users (e.g. "marcinkufel"). */
async function searchForMine(page: Page) {
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill("marcin1");
  await page.waitForTimeout(1500);
}

/** Data rows of the Filter Sets MUI DataGrid. */
function gridRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** The Display Name (3rd cell, index 2) of the given row. */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(2).innerText()) ?? "").trim();
}

/** True when the page is on the Edit Filter Set view (URL has `?id=` and the
 *  name input is rendered). */
async function waitOnEditPage(page: Page) {
  await page.waitForURL(/[?&]id=\d+/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.locator('input[name="name"]')).toBeVisible({
    timeout: 10000,
  });
  await page.waitForTimeout(800);
}

/** Opens the Edit page by clicking the Filter Set Name cell. */
async function openEditByNameClick(page: Page, row: Locator) {
  await row.getByRole("gridcell").nth(2).click();
  await waitOnEditPage(page);
}

/** Opens the Edit page via the row's "..." action menu → Edit. */
async function openEditByMenu(page: Page, row: Locator) {
  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await waitOnEditPage(page);
}

/** Creates a fresh raw-filter Filter Set with known starting values so the
 *  save-and-verify test (#6) doesn't depend on the contents of pre-existing
 *  rows. Returns the chosen name. */
async function createSeedFilterSet(
  page: Page,
  name: string,
  rawFilter: string,
) {
  await goToFilterSets(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  await page.getByText(/create raw filter/i).click();
  await page.waitForTimeout(600);

  await page.locator('input[name="rawFilter"]').fill(rawFilter);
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

/** Creates a fresh regular-filter Filter Set with the FIRST attribute property
 *  and FIRST autocomplete value the form offers. The Value field's
 *  autocomplete is only reliable on the LOWER environment — on UPPER the
 *  facet autocomplete API returns no results, leaving ADD NEW disabled — so
 *  Test 7 skips on UPPER. Returns the property + value labels that were
 *  picked so the test can later assert they appear on the edit page. */
async function createSeedRegularFilterSet(
  page: Page,
  name: string,
): Promise<{ property: string; value: string }> {
  await goToFilterSets(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  // Default mode is "filter" (regular table mode) — don't switch.

  // System attributes always pass the app's "is-allowed-attribute" check
  // (custom `attributes.*` ones may be non-TEXTUAL / non-filterable).
  const propCombo = page.getByRole("combobox").first();
  const valueInput = page.locator('input[placeholder="Value"]').first();
  let property = "";
  let value = "";
  for (const candidate of ["colors", "brands", "categories", "sizes"]) {
    await propCombo.click();
    await page.waitForTimeout(800);
    const opt = page
      .getByRole("option")
      .filter({ hasText: new RegExp(`^${candidate}\\b`, "i") })
      .first();
    if ((await opt.count()) === 0) {
      await page.keyboard.press("Escape");
      continue;
    }
    await opt.click();
    await page.waitForTimeout(1500);

    // The autocomplete shows options on focus (no typing).
    await valueInput.click();
    await page.waitForTimeout(2500);
    const firstVal = page.getByRole("option").first();
    if (!(await firstVal.isVisible().catch(() => false))) {
      await page.keyboard.press("Escape");
      continue;
    }
    property = candidate;
    value = ((await firstVal.innerText()) ?? "").trim();
    await firstVal.click();
    break;
  }
  if (!value) {
    throw new Error("No valid attribute with autocomplete values found");
  }
  await page.waitForTimeout(1500);

  // Commit the row
  await page
    .getByRole("button", { name: /^add new$/i })
    .first()
    .click();
  await page.waitForTimeout(2000);

  // Name + CREATE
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

  return { property, value };
}

test.describe("Filter Sets Edit", () => {
  test.setTimeout(180000);

  test.beforeEach(async ({ page }) => {
    await goToFilterSets(page);
    await searchForMine(page);
  });

  /** Skips the test when no rows match (no marcin1-owned filter sets yet). */
  async function skipIfNoMine(page: Page) {
    const cnt = await gridRows(page).count();
    const noData = await page
      .getByText(/no data available/i)
      .first()
      .isVisible()
      .catch(() => false);
    if (cnt === 0 || noData) {
      test.skip(true, "No filter sets last-modified by marcin1");
    }
  }

  test("21.Validate that the user is able to click on Filter Set Name to open Edit Filter Set page", async ({
    page,
  }) => {
    await skipIfNoMine(page);

    const row = gridRows(page).first();
    await openEditByNameClick(page, row);

    await expect(page).toHaveURL(/[?&]id=\d+/);
    // CANCEL + SAVE are present on the edit page
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible();
  });

  test('22.Validate that the user is able to click on "..." -> Edit to open Edit Filter Set page', async ({
    page,
  }) => {
    await skipIfNoMine(page);

    const row = gridRows(page).first();
    await openEditByMenu(page, row);

    await expect(page).toHaveURL(/[?&]id=\d+/);
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible();
  });

  test("25.Validate that clicking CANCEL after edits opens the discard-changes confirmation modal", async ({
    page,
  }) => {
    await skipIfNoMine(page);

    const row = gridRows(page).first();
    await openEditByNameClick(page, row);

    // Make a small change so the form becomes dirty
    const nameInput = page.locator('input[name="name"]');
    const orig = await nameInput.inputValue();
    await nameInput.fill(orig + "x");
    await page.waitForTimeout(500);

    // Click the page-level CANCEL → confirmation dialog appears
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(dialog).toContainText("You have made some changes");
    await expect(dialog).toContainText(
      "Do you want to discard all the changes you have made?",
    );
    await expect(dialog).toContainText("This cannot be reversed.");
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible();
  });

  test("26.Validate that clicking CANCEL in the confirmation modal closes the modal and the user stays on the Edit page", async ({
    page,
  }) => {
    await skipIfNoMine(page);

    const row = gridRows(page).first();
    await openEditByNameClick(page, row);
    const editURL = page.url();

    const nameInput = page.locator('input[name="name"]');
    const orig = await nameInput.inputValue();
    await nameInput.fill(orig + "x");
    await page.waitForTimeout(500);

    // Open confirm
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL inside the dialog
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await page.waitForTimeout(1000);

    // Dialog gone, still on edit page, edits preserved
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(page.url()).toBe(editURL);
    await expect(nameInput).toHaveValue(orig + "x");
  });

  test("27.Validate that clicking DISCARD CHANGES in the confirmation modal closes the Edit page and redirects to the Filter Sets list", async ({
    page,
  }) => {
    await skipIfNoMine(page);

    const row = gridRows(page).first();
    await openEditByNameClick(page, row);

    const nameInput = page.locator('input[name="name"]');
    const orig = await nameInput.inputValue();
    await nameInput.fill(orig + "x");
    await page.waitForTimeout(500);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog.getByRole("button", { name: /^discard changes$/i }).click();
    await page.waitForTimeout(1500);

    // Back on the Filter Sets list page (no `?id=` in URL)
    await page.waitForURL((u) => !/[?&]id=\d+/.test(u.toString()), {
      timeout: 10000,
    });
    await expect(page.getByRole("grid").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("29.Validate that the user can edit a Filter Set, click SAVE, see the success toast, and re-open it to find the changes applied (Filter name and Raw filter)", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Create a fresh seed filter set so we know the starting values exactly.
    const seedName = `ccfsedit${randAlpha(8)}`;
    const seedRaw = 'colors: ANY("red")';
    await createSeedFilterSet(page, seedName, seedRaw);

    // Find and open the seed row by its (unique) name.
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(seedName);
    await page.waitForTimeout(1500);

    const row = gridRows(page).first();
    await expect(row).toBeVisible({ timeout: 10000 });
    expect(await rowName(row)).toBe(seedName);
    await openEditByNameClick(page, row);

    const nameInput = page.locator('input[name="name"]');
    const rawInput = page.locator('input[name="rawFilter"]');
    await expect(nameInput).toHaveValue(seedName);
    await expect(rawInput).toHaveValue(seedRaw);

    // Edit both the Filter Set Name and the Raw filter expression
    const newName = `${seedName}edit`;
    const newRaw = 'colors: ANY("blue")';
    await nameInput.fill(newName);
    await rawInput.fill(newRaw);
    await page.waitForTimeout(500);

    // Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    // Toast: 'Task "Update filter set" completed!'
    await expect(page.getByText(TASK_COMPLETED_REGEX).first()).toBeVisible({
      timeout: 15000,
    });

    // Land back on the list page
    await page.waitForURL((u) => !/[?&]id=\d+/.test(u.toString()), {
      timeout: 15000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Re-open the row by its NEW name and verify both values were persisted
    await search.fill(newName);
    await page.waitForTimeout(1500);
    const editedRow = gridRows(page).first();
    await expect(editedRow).toBeVisible({ timeout: 10000 });
    expect(await rowName(editedRow)).toBe(newName);

    await openEditByNameClick(page, editedRow);
    await expect(nameInput).toHaveValue(newName);
    await expect(rawInput).toHaveValue(newRaw);
  });

  test("29.1.Validate that the user can edit a Filter Set with regular filter mode, click SAVE, see the success toast, and re-open it to find the changes applied (Filter name and added filter row)", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // The Value field's autocomplete API is broken on UPPER (returns no
    // options, so ADD NEW stays disabled). Skip until that's fixed.
    if (process.env.TEST_ENV?.toLowerCase() === "upper") {
      test.skip(true, "Regular-filter autocomplete is broken on upper env");
    }

    // Create a fresh seed regular-filter Filter Set so we know the starting
    // values exactly.
    const seedName = `ccfsregedit${randAlpha(6)}`;
    const { property, value } = await createSeedRegularFilterSet(
      page,
      seedName,
    );

    // Find and open the seed row by its (unique) name.
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(seedName);
    await page.waitForTimeout(1500);

    const row = gridRows(page).first();
    await expect(row).toBeVisible({ timeout: 10000 });
    expect(await rowName(row)).toBe(seedName);
    await openEditByNameClick(page, row);

    // Confirm we're in regular-filter mode and the committed row is present.
    await expect(
      page.locator('input[type="radio"][value="filter"]').first(),
    ).toBeChecked();
    const editRows = page.locator("tbody tr");
    await expect(editRows).toHaveCount(2); // header row + 1 committed row
    await expect(editRows.nth(1)).toContainText(property);
    await expect(editRows.nth(1)).toContainText(value);

    // Edit Name and add a SECOND filter row (so the saved filter set has
    // a different filter than the seed).
    const nameInput = page.locator('input[name="name"]');
    const newName = `${seedName}edit`;
    await nameInput.fill(newName);
    await page.waitForTimeout(300);

    // Pick the same property again (header form row, combo[0])
    const propCombo = page.getByRole("combobox").first();
    await propCombo.click();
    await page.waitForTimeout(800);
    await page
      .getByRole("option")
      .filter({ hasText: new RegExp(property, "i") })
      .first()
      .click();
    await page.waitForTimeout(1500);

    // Pick a DIFFERENT value from the autocomplete options
    const valueInput = page.locator('input[placeholder="Value"]').first();
    await valueInput.click();
    await page.waitForTimeout(2500);
    const valOptions = page.getByRole("option");
    const optCount = await valOptions.count();
    let secondValue = "";
    for (let i = 0; i < optCount; i++) {
      const t = (
        (await valOptions
          .nth(i)
          .innerText()
          .catch(() => "")) ?? ""
      ).trim();
      if (t && t !== value) {
        secondValue = t;
        await valOptions.nth(i).click();
        break;
      }
    }
    expect(secondValue, "needs a second autocomplete option to pick").not.toBe(
      "",
    );
    await page.waitForTimeout(1500);

    await page
      .getByRole("button", { name: /^add new$/i })
      .first()
      .click();
    await page.waitForTimeout(1500);

    // SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    // Toast
    await expect(page.getByText(TASK_COMPLETED_REGEX).first()).toBeVisible({
      timeout: 15000,
    });

    // Land back on the list page
    await page.waitForURL((u) => !/[?&]id=\d+/.test(u.toString()), {
      timeout: 15000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Re-open by NEW name and verify changes persisted
    await search.fill(newName);
    await page.waitForTimeout(1500);
    const editedRow = gridRows(page).first();
    await expect(editedRow).toBeVisible({ timeout: 10000 });
    expect(await rowName(editedRow)).toBe(newName);

    await openEditByNameClick(page, editedRow);
    await expect(nameInput).toHaveValue(newName);
    await expect(
      page.locator('input[type="radio"][value="filter"]').first(),
    ).toBeChecked();

    // Both committed rows (original + added) should be present
    const editedRows = page.locator("tbody tr");
    await expect(editedRows).toHaveCount(3); // header + 2 committed
    const allText = (
      (await page
        .locator("tbody")
        .first()
        .innerText()
        .catch(() => "")) ?? ""
    ).trim();
    expect(allText).toContain(value);
    expect(allText).toContain(secondValue);
  });
});
