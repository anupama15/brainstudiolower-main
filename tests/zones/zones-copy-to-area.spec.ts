import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import {
  getEnvironmentConfig,
  getEnvironment,
} from "../../config/environments";

/** Target area in the same collection as the source area. */
const SAME_COLLECTION_TARGET_AREA =
  getEnvironment() === "upper" ? /^marcinnew$/i : /^marcincopyaaa$/i;

/** Collection that owns the `marcinMerchandiser` area used for cross-collection copies. */
const OTHER_COLLECTION =
  getEnvironment() === "upper" ? "productionproduct" : "productsClothingTest";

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
  // Navigate directly to the full collection/area URL so the app has the
  // context it needs even when the browser's stored state is stale or absent.
  const { collection, area } = getEnvironmentConfig();
  await page.goto(`/merchandising/zones/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  await selectArea(page, area);

  // Some environments still show the "Select a collection and area to start"
  // empty state with an enabled APPLY button even after a direct URL navigation.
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

/** Escapes special regex characters in a string. */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Selects `collection` + `area` in the header dropdowns and applies them — the
 * URL alone doesn't switch the active collection/area.
 */
async function selectArea(
  page: Page,
  area: string,
  collection: string = getEnvironmentConfig().collection,
) {
  const collNav = page.getByRole("navigation", {
    name: /select a collection/i,
  });
  const areaNav = page.getByRole("navigation", { name: /area selection/i });
  const currentText = async (nav: Locator) =>
    ((await nav.locator("p").first().innerText()) ?? "").trim().toLowerCase();

  const collectionMatches =
    (await currentText(collNav)) === collection.toLowerCase();
  if (collectionMatches && (await currentText(areaNav)) === area.toLowerCase())
    return;

  if (!collectionMatches) {
    await collNav.getByRole("button").first().click();
    await page
      .getByRole("menuitem", {
        name: new RegExp(`^${escapeRegex(collection)}( default)?$`, "i"),
      })
      .first()
      .click();
    await page.waitForTimeout(800);
  }

  await areaNav.getByRole("button").first().click();
  await page
    .getByRole("menuitem", {
      name: new RegExp(`^${escapeRegex(area)}( default)?$`, "i"),
    })
    .first()
    .click();
  await page
    .locator('button:has-text("APPLY"):not([disabled])')
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(areaNav).toContainText(new RegExp(escapeRegex(area), "i"), {
    timeout: 15000,
  });
}

/**
 * Scans visible rows and returns the index of the first row whose Copyable
 * switch matches `wantChecked`.  If no such row exists, toggles row 0 to the
 * desired state and returns 0.
 */
async function ensureCopyableRowExists(
  page: Page,
  rows: Locator,
  wantChecked: boolean,
): Promise<number> {
  const rowCount = await rows.count();
  for (let i = 0; i < rowCount; i++) {
    const checked = await rows
      .nth(i)
      .getByRole("gridcell")
      .nth(3)
      .locator("input")
      .first()
      .isChecked()
      .catch(() => false);
    if (checked === wantChecked) return i;
  }
  // No matching row found — toggle row 0 to the desired state.
  const firstInput = rows
    .nth(0)
    .getByRole("gridcell")
    .nth(3)
    .locator("input")
    .first();
  await firstInput.click({ force: true });
  await page.waitForTimeout(500);
  return 0;
}

/**
 * Navigates to the Zones page, ensures a Copyable-ON row exists, opens the
 * "..." context menu on it and clicks "Copy to Area".
 * Returns the zone name of the row.
 */
async function openCopyToAreaDialog(page: Page): Promise<string> {
  await goToZones(page);
  const rows = zoneRows(page);
  await expect(rows.first()).toBeVisible({ timeout: 10000 });
  const onIdx = await ensureCopyableRowExists(page, rows, true);
  const zoneName = (
    (await rows.nth(onIdx).getByRole("gridcell").nth(1).innerText()) ?? ""
  ).trim();
  await rows.nth(onIdx).locator("button").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("menuitem", { name: /copy to area/i })
    .first()
    .click();
  await page.waitForTimeout(600);
  return zoneName;
}

/**
 * Copies a Copyable-ON zone to the first area matching `targetPattern`.
 * Silently accepts any overwrite confirmation so the copy always completes.
 * Returns { zoneName, selectedArea }.
 */
async function doCopy(
  page: Page,
  targetPattern: RegExp,
): Promise<{ zoneName: string; selectedArea: string }> {
  await goToZones(page);
  const rows = zoneRows(page);
  await expect(rows.first()).toBeVisible({ timeout: 10000 });
  const onIdx = await ensureCopyableRowExists(page, rows, true);

  const zoneName = (
    (await rows.nth(onIdx).getByRole("gridcell").nth(1).innerText()) ?? ""
  ).trim();

  await rows.nth(onIdx).locator("button").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("menuitem", { name: /copy to area/i })
    .first()
    .click();
  await page.waitForTimeout(600);

  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await dialog.getByRole("combobox").first().click();
  await expect(page.getByRole("option").first()).toBeVisible({ timeout: 8000 });

  const options = page.getByRole("option");
  const count = await options.count();
  let areaIdx = -1;
  let selectedArea = "";
  for (let i = 0; i < count; i++) {
    const txt = ((await options.nth(i).textContent()) ?? "").trim();
    if (targetPattern.test(txt)) {
      areaIdx = i;
      selectedArea = txt;
      break;
    }
  }
  expect(
    areaIdx,
    `area matching ${targetPattern} not found`,
  ).toBeGreaterThanOrEqual(0);

  await options.nth(areaIdx).click();
  await page.waitForTimeout(400);
  await dialog
    .getByRole("button", { name: /^copy$/i })
    .first()
    .click();
  await page.waitForTimeout(600);

  // Silently accept overwrite if zone already exists in the target area.
  const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
  if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await okBtn.click();
    await page.waitForTimeout(400);
  }

  await expect(page.getByRole("dialog").first()).toBeHidden({ timeout: 10000 });
  await expect(page.getByRole("alert").first()).toContainText(
    new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
    { timeout: 15000 },
  );

  return { zoneName, selectedArea };
}

test.describe("Zones Copy To Area", () => {
  test.setTimeout(60000);

  test('41 Validate that the user can turn ON "Copyable" checkbox for any zone type in the table', async ({
    page,
  }) => {
    await goToZones(page);

    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Find the first row where the Copyable switch is currently OFF.
    // If all zones already have Copyable ON, turn the first one OFF to set up
    // the toggle so the test can demonstrate turning it back ON.
    let offRowIdx = -1;
    for (let i = 0; i < rowCount; i++) {
      const isChecked = await rows
        .nth(i)
        .getByRole("gridcell")
        .nth(3)
        .locator("input")
        .first()
        .isChecked()
        .catch(() => false);
      if (!isChecked) {
        offRowIdx = i;
        break;
      }
    }

    if (offRowIdx === -1) {
      // All visible zones are Copyable ON — turn the first one OFF so we can
      // then demonstrate turning it back ON.
      const firstInput = rows
        .nth(0)
        .getByRole("gridcell")
        .nth(3)
        .locator("input")
        .first();
      await firstInput.click({ force: true });
      await expect(firstInput).not.toBeChecked({ timeout: 10000 });
      offRowIdx = 0;
    }

    const row = rows.nth(offRowIdx);
    // The Copyable column (td.nth(3)) contains a MUI Switch whose underlying
    // input is opacity-0; use force:true to dispatch the click event on it.
    const copyableInput = row
      .getByRole("gridcell")
      .nth(3)
      .locator("input")
      .first();

    // Confirm the switch is OFF before toggling.
    await expect(copyableInput).not.toBeChecked({ timeout: 5000 });

    // Toggle the switch ON.
    await copyableInput.click({ force: true });
    await page.waitForTimeout(500);

    // Verify the switch is now ON.
    await expect(copyableInput).toBeChecked({ timeout: 10000 });
  });

  test('42 Validate that the user can turn OFF "Copyable" checkbox for any zone type in the table', async ({
    page,
  }) => {
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);
    const copyableInput = rows
      .nth(onIdx)
      .getByRole("gridcell")
      .nth(3)
      .locator("input")
      .first();

    // Confirm the switch is ON before toggling.
    await expect(copyableInput).toBeChecked({ timeout: 5000 });

    // Toggle the switch OFF.
    await copyableInput.click({ force: true });
    await page.waitForTimeout(500);

    // Verify the switch is now OFF.
    await expect(copyableInput).not.toBeChecked({ timeout: 10000 });
  });

  test('43 Validate that the user can see COPY TO AREA btn after clicking on "..." if "Copyable" checkbox is turned ON', async ({
    page,
  }) => {
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);

    // Open the "..." context menu on the Copyable-ON row.
    await rows.nth(onIdx).locator("button").first().click();
    await page.waitForTimeout(400);

    // "Copy to Area" should appear as a menu item.
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('44 Validate that the user can\'t see COPY TO AREA btn after clicking on "..." if "Copyable" checkbox is turned OFF', async ({
    page,
  }) => {
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const offIdx = await ensureCopyableRowExists(page, rows, false);

    // Open the "..." context menu on the Copyable-OFF row.
    await rows.nth(offIdx).locator("button").first().click();
    await page.waitForTimeout(400);

    // "Copy to Area" must NOT appear as a menu item.
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }).first(),
    ).toBeHidden({ timeout: 5000 });
  });

  test("45 Validate that the Copy to Area pop-up window appears after clicking on COPY TO AREA btn", async ({
    page,
  }) => {
    await openCopyToAreaDialog(page);

    await expect(page.getByRole("dialog").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("46 Validate that the Copy to Area pop-up window has the correct fields", async ({
    page,
  }) => {
    const zoneName = await openCopyToAreaDialog(page);
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // 1. "Copy to Area" header
    await expect(dialog.getByText(/^copy to area$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. "Copy {zoneName} to:" text
    await expect(
      dialog
        .getByText(new RegExp(`copy\\s+${escapeRegex(zoneName)}\\s+to:`, "i"))
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. Select Area drop-down
    await expect(dialog.getByRole("combobox").first()).toBeVisible({
      timeout: 5000,
    });

    // 4. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 5. COPY button
    await expect(
      dialog.getByRole("button", { name: /^copy$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('47 Validate that the user is able to see the alphabetically sorted list of Areas after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    await openCopyToAreaDialog(page);
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Open the "Select Area" dropdown.
    await dialog.getByRole("combobox").first().click();
    await page.waitForTimeout(500);

    // Collect all option texts.
    const options = page.getByRole("option");
    const count = await options.count();
    expect(count).toBeGreaterThan(0);

    const optionTexts: string[] = [];
    for (let i = 0; i < count; i++) {
      optionTexts.push(((await options.nth(i).textContent()) ?? "").trim());
    }

    // Verify the list is sorted alphabetically (case-insensitive).
    const sorted = [...optionTexts].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
    expect(optionTexts).toEqual(sorted);
  });

  test('48 Validate that the user is able to select an Area and it appears in drop-down after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    await openCopyToAreaDialog(page);
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Open the "Select Area" dropdown.
    await dialog.getByRole("combobox").first().click();
    await page.waitForTimeout(500);

    // Pick the first available option.
    const firstOption = page.getByRole("option").first();
    await expect(firstOption).toBeVisible({ timeout: 5000 });
    const selectedAreaName = ((await firstOption.textContent()) ?? "").trim();
    expect(selectedAreaName.length).toBeGreaterThan(0);
    await firstOption.click();
    await page.waitForTimeout(400);

    // The selected area name should now be displayed inside the combobox.
    const comboboxText = (
      (await dialog.getByRole("combobox").first().textContent()) ?? ""
    ).trim();
    expect(comboboxText).toBe(selectedAreaName);
  });

  test("49 Validate that the user is able to click CANCEL btn to close that pop-up window", async ({
    page,
  }) => {
    await openCopyToAreaDialog(page);
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Click CANCEL — the dialog should close.
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(400);

    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("50 Validate that the user is able to click on COPY btn after selecting Area from the same collection", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);

    // Read the zone name before opening the dialog — needed to verify it after.
    const zoneName = (
      (await rows.nth(onIdx).getByRole("gridcell").nth(1).innerText()) ?? ""
    ).trim();
    expect(zoneName.length).toBeGreaterThan(0);

    // Open the Copy to Area dialog via "..." → Copy to Area.
    await rows.nth(onIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Open the Select Area dropdown.
    await dialog.getByRole("combobox").first().click();
    await page.waitForTimeout(500);

    // Target area depends on environment (see SAME_COLLECTION_TARGET_AREA).
    const targetArea = SAME_COLLECTION_TARGET_AREA;
    const options = page.getByRole("option");
    const optionCount = await options.count();
    let marcinIdx = -1;
    let selectedArea = "";
    for (let i = 0; i < optionCount; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      if (targetArea.test(txt)) {
        marcinIdx = i;
        selectedArea = txt;
        break;
      }
    }
    expect(
      marcinIdx,
      `expected '${targetArea.source}' area in the dropdown`,
    ).toBeGreaterThanOrEqual(0);

    await options.nth(marcinIdx).click();
    await page.waitForTimeout(400);

    // Click COPY to confirm.
    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // If the zone already exists in the target area an overwrite confirmation
    // dialog appears ("{name} exists. Would you like to overwrite it?").
    // Click "Ok" to proceed.
    const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
    if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await okBtn.click();
      await page.waitForTimeout(400);
    }

    // All dialogs should be closed after the copy completes.
    await expect(page.getByRole("dialog").first()).toBeHidden({
      timeout: 10000,
    });

    // A success toast should appear: Task "Copy zone to {area}" completed!
    await expect(page.getByRole("alert").first()).toContainText(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
      { timeout: 10000 },
    );

    // Navigate to the target area (same collection) and verify the zone is there.
    const envConfig = getEnvironmentConfig();
    await page.goto(
      `/merchandising/zones/${envConfig.collection}/${selectedArea}`,
    );
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await selectArea(page, selectedArea);

    // After navigating to a different area the app may show the empty-state
    // "Select a collection and area to start" banner. Click APPLY to load it.
    const emptyStateAfterNav = page
      .getByText(/select a collection and area to start/i)
      .first();
    if (
      await emptyStateAfterNav.isVisible({ timeout: 3000 }).catch(() => false)
    ) {
      const applyBtn = page.locator('button:has-text("APPLY")').first();
      if (await applyBtn.isEnabled().catch(() => false)) {
        await applyBtn.click({ timeout: 10000 }).catch(() => {});
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(1500);
      }
    }

    // Wait for the table to populate.
    await page
      .getByText(/^loading$/i)
      .first()
      .waitFor({ state: "hidden", timeout: 20000 })
      .catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Search for the copied zone by name to confirm it exists in the target area.
    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);

    await expect(
      zoneRows(page).filter({ hasText: zoneName }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("51 Validate that copied zone has all the same values as original Zone when copy to the same collection", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);

    // --- Step 1: open the original zone's edit page and capture its field values ---
    const zoneNameCell = rows.nth(onIdx).getByRole("gridcell").nth(1);
    const zoneName = ((await zoneNameCell.innerText()) ?? "").trim();
    expect(zoneName.length).toBeGreaterThan(0);

    // Click the zone name to navigate to the edit page.
    await zoneNameCell.click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const originalName = await nameInput.inputValue();

    const zoneTypeCombobox = page.getByRole("combobox").first();
    await expect(zoneTypeCombobox).toBeVisible({ timeout: 10000 });
    const originalZoneType = (
      (await zoneTypeCombobox.textContent()) ?? ""
    ).trim();

    const descriptionTextarea = page
      .locator("textarea:not([readonly])")
      .first();
    const originalDescription = await descriptionTextarea
      .inputValue()
      .catch(() => "");

    // --- Step 2: go back to the zones list ---
    const { collection, area } = getEnvironmentConfig();
    await page.goto(`/merchandising/zones/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // --- Step 3: copy the same zone to the target area ---
    const freshRows = zoneRows(page);
    // Find the row by name in case order changed.
    let targetRowIdx = 0;
    const freshCount = await freshRows.count();
    for (let i = 0; i < freshCount; i++) {
      const txt = (
        (await freshRows.nth(i).getByRole("gridcell").nth(1).innerText()) ?? ""
      ).trim();
      if (txt === zoneName) {
        targetRowIdx = i;
        break;
      }
    }

    await freshRows.nth(targetRowIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole("combobox").first().click();
    await page.waitForTimeout(500);

    const targetArea = SAME_COLLECTION_TARGET_AREA;
    const options = page.getByRole("option");
    const optionCount = await options.count();
    let areaIdx = -1;
    let selectedArea = "";
    for (let i = 0; i < optionCount; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      if (targetArea.test(txt)) {
        areaIdx = i;
        selectedArea = txt;
        break;
      }
    }
    expect(
      areaIdx,
      `expected '${targetArea.source}' area in the dropdown`,
    ).toBeGreaterThanOrEqual(0);

    await options.nth(areaIdx).click();
    await page.waitForTimeout(400);

    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Handle overwrite confirmation if zone already exists in target area.
    const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
    if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await okBtn.click();
      await page.waitForTimeout(400);
    }

    await expect(page.getByRole("dialog").first()).toBeHidden({
      timeout: 10000,
    });
    await expect(page.getByRole("alert").first()).toContainText(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
      { timeout: 15000 },
    );

    // --- Step 4: navigate to the target area ---
    const envConfig = getEnvironmentConfig();
    await page.goto(
      `/merchandising/zones/${envConfig.collection}/${selectedArea}`,
    );
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await selectArea(page, selectedArea);

    // Click APPLY if the empty-state banner appears.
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

    await page
      .getByText(/^loading$/i)
      .first()
      .waitFor({ state: "hidden", timeout: 20000 })
      .catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Search for the copied zone.
    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);

    const copiedRow = zoneRows(page).filter({ hasText: zoneName }).first();
    await expect(copiedRow).toBeVisible({ timeout: 10000 });

    // --- Step 5: open the copied zone's edit page and compare field values ---
    await copiedRow.getByRole("gridcell").nth(1).click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    const copiedName = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();
    const copiedZoneType = (
      (await page.getByRole("combobox").first().textContent()) ?? ""
    ).trim();
    const copiedDescription = await page
      .locator("textarea:not([readonly])")
      .first()
      .inputValue()
      .catch(() => "");

    expect(copiedName).toBe(originalName);
    expect(copiedZoneType).toBe(originalZoneType);
    expect(copiedDescription).toBe(originalDescription);
  });

  test("52 Validate that the user is able to click on COPY btn after selecting Area from different collection", async ({
    page,
  }) => {
    test.setTimeout(90000);
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);

    // Capture zone name for post-copy verification.
    const zoneName = (
      (await rows.nth(onIdx).getByRole("gridcell").nth(1).innerText()) ?? ""
    ).trim();
    expect(zoneName.length).toBeGreaterThan(0);

    // Open Copy to Area dialog via "..." → Copy to Area.
    await rows.nth(onIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Open the Select Area dropdown.
    await dialog.getByRole("combobox").first().click();
    // Wait for the dropdown options to render before scanning.
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    // Target: marcinMerchandiser (upper) / marcinmerchandiser (lower).
    // Case-insensitive match covers both.
    const options = page.getByRole("option");
    const optionCount = await options.count();
    let areaIdx = -1;
    let selectedArea = "";
    const allOptionTexts: string[] = [];
    for (let i = 0; i < optionCount; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      allOptionTexts.push(txt);
      if (/^marcinmerchandiser$/i.test(txt)) {
        areaIdx = i;
        selectedArea = txt;
        break;
      }
    }
    expect(
      areaIdx,
      `expected 'marcinMerchandiser' area in the dropdown. Available options: [${allOptionTexts.join(", ")}]`,
    ).toBeGreaterThanOrEqual(0);

    await options.nth(areaIdx).click();
    await page.waitForTimeout(400);

    // Click COPY.
    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Handle overwrite confirmation if zone already exists in target area.
    const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
    if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await okBtn.click();
      await page.waitForTimeout(400);
    }

    // All dialogs should close.
    await expect(page.getByRole("dialog").first()).toBeHidden({
      timeout: 10000,
    });

    // Success toast: Task "Copy zone to {area}" completed!
    await expect(page.getByRole("alert").first()).toContainText(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
      { timeout: 15000 },
    );

    // Navigate to the target area and verify the zone exists there.
    await page.goto(`/merchandising/zones/${OTHER_COLLECTION}/${selectedArea}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await selectArea(page, selectedArea, OTHER_COLLECTION);

    // Click APPLY if the empty-state banner appears.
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

    await page
      .getByText(/^loading$/i)
      .first()
      .waitFor({ state: "hidden", timeout: 20000 })
      .catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Search for the copied zone by name.
    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);

    await expect(
      zoneRows(page).filter({ hasText: zoneName }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("53 Validate that copied zone has all the same values as original Zone when copy to different collection", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await goToZones(page);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const onIdx = await ensureCopyableRowExists(page, rows, true);

    // --- Step 1: open the original zone's edit page and capture field values ---
    const zoneNameCell = rows.nth(onIdx).getByRole("gridcell").nth(1);
    const zoneName = ((await zoneNameCell.innerText()) ?? "").trim();
    expect(zoneName.length).toBeGreaterThan(0);

    await zoneNameCell.click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    const originalName = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();
    const originalZoneType = (
      (await page.getByRole("combobox").first().textContent()) ?? ""
    ).trim();
    const originalDescription = await page
      .locator("textarea:not([readonly])")
      .first()
      .inputValue()
      .catch(() => "");

    // --- Step 2: go back to the zones list ---
    const { collection, area } = getEnvironmentConfig();
    await page.goto(`/merchandising/zones/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // --- Step 3: copy the zone to marcinmerchandiser ---
    const freshRows = zoneRows(page);
    let targetRowIdx = 0;
    const freshCount = await freshRows.count();
    for (let i = 0; i < freshCount; i++) {
      const txt = (
        (await freshRows.nth(i).getByRole("gridcell").nth(1).innerText()) ?? ""
      ).trim();
      if (txt === zoneName) {
        targetRowIdx = i;
        break;
      }
    }

    await freshRows.nth(targetRowIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole("combobox").first().click();

    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    const options = page.getByRole("option");
    const optionCount = await options.count();
    let areaIdx = -1;
    let selectedArea = "";
    const foundOptions: string[] = [];
    for (let i = 0; i < optionCount; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      foundOptions.push(txt);
      if (/^marcinmerchandiser$/i.test(txt)) {
        areaIdx = i;
        selectedArea = txt;
        break;
      }
    }
    expect(
      areaIdx,
      `expected 'marcinMerchandiser' area. Available: [${foundOptions.join(", ")}]`,
    ).toBeGreaterThanOrEqual(0);

    await options.nth(areaIdx).click();
    await page.waitForTimeout(400);

    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
    if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await okBtn.click();
      await page.waitForTimeout(400);
    }

    await expect(page.getByRole("dialog").first()).toBeHidden({
      timeout: 10000,
    });
    await expect(page.getByRole("alert").first()).toContainText(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
      { timeout: 15000 },
    );

    // --- Step 4: navigate to the target area ---
    await page.goto(`/merchandising/zones/${OTHER_COLLECTION}/${selectedArea}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await selectArea(page, selectedArea, OTHER_COLLECTION);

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

    await page
      .getByText(/^loading$/i)
      .first()
      .waitFor({ state: "hidden", timeout: 20000 })
      .catch(() => {});
    await zoneRows(page)
      .first()
      .waitFor({ state: "visible", timeout: 20000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);

    const copiedRow = zoneRows(page).filter({ hasText: zoneName }).first();
    await expect(copiedRow).toBeVisible({ timeout: 10000 });

    // --- Step 5: open the copied zone's edit page and compare field values ---
    await copiedRow.getByRole("gridcell").nth(1).click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await expect(page.getByText(/^edit zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    const copiedName = await page
      .locator('input[name="name"]')
      .first()
      .inputValue();
    const copiedZoneType = (
      (await page.getByRole("combobox").first().textContent()) ?? ""
    ).trim();
    const copiedDescription = await page
      .locator("textarea:not([readonly])")
      .first()
      .inputValue()
      .catch(() => "");

    expect(copiedName).toBe(originalName);
    expect(copiedZoneType).toBe(originalZoneType);
    expect(copiedDescription).toBe(originalDescription);
  });

  test('55 Validate that the user is able to see Task "Copy zone to [area name]" completed! message after successful copy', async ({
    page,
  }) => {
    test.setTimeout(90000);
    const zoneName = await openCopyToAreaDialog(page);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Select the first available area.
    await dialog.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    const firstOption = page.getByRole("option").first();
    const selectedArea = ((await firstOption.textContent()) ?? "").trim();
    expect(selectedArea.length).toBeGreaterThan(0);
    await firstOption.click();
    await page.waitForTimeout(400);

    // Click COPY.
    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Handle overwrite confirmation if the zone already exists in the target area.
    const okBtn = page.getByRole("button", { name: /^ok$/i }).first();
    if (await okBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await okBtn.click();
      await page.waitForTimeout(400);
    }

    // Verify the exact toast message format:
    // Task "Copy zone to {area name}" completed!
    const alert = page.getByRole("alert").first();
    await expect(alert).toBeVisible({ timeout: 15000 });

    const alertText = ((await alert.textContent()) ?? "").trim();

    // Must contain the area name somewhere in the text.
    expect(alertText).toMatch(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}`, "i"),
    );
    // Must end with "completed!" (case-insensitive).
    expect(alertText).toMatch(/completed!/i);
  });

  test("56 Validate that the user can Copy to Area zone with the same name and see Confirmation dialog with OK and CANCEL buttons", async ({
    page,
  }) => {
    test.setTimeout(120000);
    // Use the standard target area per environment.
    const targetPattern = SAME_COLLECTION_TARGET_AREA;

    // --- Step 1: ensure the zone already exists in the target area ---
    const { zoneName, selectedArea } = await doCopy(page, targetPattern);

    // --- Step 2: copy the same zone to the same area again ---
    // This must trigger the overwrite confirmation dialog.
    await goToZones(page);
    const rows2 = zoneRows(page);
    await expect(rows2.first()).toBeVisible({ timeout: 10000 });

    // Find the same zone by name.
    let rowIdx = 0;
    const rowCount = await rows2.count();
    for (let i = 0; i < rowCount; i++) {
      const txt = (
        (await rows2.nth(i).getByRole("gridcell").nth(1).innerText()) ?? ""
      ).trim();
      if (txt === zoneName) {
        rowIdx = i;
        break;
      }
    }

    await rows2.nth(rowIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    const options = page.getByRole("option");
    const count = await options.count();
    let areaIdx = -1;
    for (let i = 0; i < count; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      if (txt === selectedArea) {
        areaIdx = i;
        break;
      }
    }
    expect(areaIdx).toBeGreaterThanOrEqual(0);
    await options.nth(areaIdx).click();
    await page.waitForTimeout(400);

    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    // --- Step 3: verify the overwrite confirmation dialog ---
    const confirmDialog = page.getByRole("dialog").first();
    await expect(confirmDialog).toBeVisible({ timeout: 10000 });

    // "Confirmation" heading.
    await expect(
      confirmDialog.getByText(/^confirmation$/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // Body text: "A zone with the name [zone name] exists. Would you like to overwrite it?"
    await expect(
      confirmDialog
        .getByText(
          new RegExp(
            `a zone with the name.*${escapeRegex(zoneName)}.*exists.*would you like to overwrite`,
            "i",
          ),
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // OK button.
    await expect(
      confirmDialog.getByRole("button", { name: /^ok$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // CANCEL button.
    await expect(
      confirmDialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without overwriting.
    await confirmDialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(400);
    await expect(confirmDialog).toBeHidden({ timeout: 5000 });
  });

  test("57 Validate that clicking OK on the overwrite confirmation overwrites the zone", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const targetPattern = SAME_COLLECTION_TARGET_AREA;

    // --- Step 1: ensure the zone exists in the target area ---
    const { zoneName, selectedArea } = await doCopy(page, targetPattern);

    // --- Step 2: copy the same zone again to trigger the overwrite dialog ---
    await goToZones(page);
    const rows2 = zoneRows(page);
    await expect(rows2.first()).toBeVisible({ timeout: 10000 });

    let rowIdx = 0;
    const rowCount = await rows2.count();
    for (let i = 0; i < rowCount; i++) {
      const txt = (
        (await rows2.nth(i).getByRole("gridcell").nth(1).innerText()) ?? ""
      ).trim();
      if (txt === zoneName) {
        rowIdx = i;
        break;
      }
    }

    await rows2.nth(rowIdx).locator("button").first().click();
    await page.waitForTimeout(400);
    await page
      .getByRole("menuitem", { name: /copy to area/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    const options = page.getByRole("option");
    const count = await options.count();
    let areaIdx = -1;
    for (let i = 0; i < count; i++) {
      const txt = ((await options.nth(i).textContent()) ?? "").trim();
      if (txt === selectedArea) {
        areaIdx = i;
        break;
      }
    }
    expect(areaIdx).toBeGreaterThanOrEqual(0);
    await options.nth(areaIdx).click();
    await page.waitForTimeout(400);

    await dialog
      .getByRole("button", { name: /^copy$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    // --- Step 3: the overwrite dialog must appear — click OK ---
    const confirmDialog = page.getByRole("dialog").first();
    await expect(confirmDialog).toBeVisible({ timeout: 10000 });
    await expect(
      confirmDialog.getByText(/would you like to overwrite/i).first(),
    ).toBeVisible({ timeout: 5000 });

    await confirmDialog.getByRole("button", { name: /^ok$/i }).first().click();
    await page.waitForTimeout(400);

    // --- Step 4: dialog closes and success toast appears ---
    await expect(page.getByRole("dialog").first()).toBeHidden({
      timeout: 10000,
    });
    await expect(page.getByRole("alert").first()).toContainText(
      new RegExp(`copy zone to ${escapeRegex(selectedArea)}.*completed`, "i"),
      { timeout: 15000 },
    );
  });
});
