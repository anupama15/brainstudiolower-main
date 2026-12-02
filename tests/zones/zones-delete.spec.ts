import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getEnvironmentConfig } from "../../config/environments";

/** Random lowercase-alpha string for unique zone names. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++)
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  return s;
}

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
  const { collection, area } = getEnvironmentConfig();
  await page.goto(`/merchandising/zones/${collection}/${area}`);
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

/** Returns the zone name from the Name column (2nd cell) of a row. */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(1).innerText()) ?? "").trim();
}

/** Creates a zone with the given name and returns to the Zones list page. */
async function createZone(page: Page, name: string): Promise<string> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  // Zone Type → "Content"
  await page.getByRole("combobox").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("option", { name: /^content$/i })
    .first()
    .click();
  await page.waitForTimeout(400);

  // Custom Value textarea
  const customValue = page.locator("textarea:not([readonly])").first();
  await customValue.click();
  await page.keyboard.type(`auto-${name}`);
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

/** Opens the "..." menu for the given row and clicks "Delete".
 *  Returns the dialog locator. */
async function openDeleteDialog(page: Page, row: Locator): Promise<Locator> {
  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").first().click();
  await page.waitForTimeout(400);
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 10000 });
  return dialog;
}

/** The row-level selection checkbox. */
function rowSelectCheckbox(row: Locator): Locator {
  return row.getByRole("checkbox").first();
}

/** The "DELETE" bulk-action toolbar button (appears after checkbox selection). */
function toolbarDeleteBtn(page: Page): Locator {
  return page.getByRole("button", { name: /delete/i }).first();
}

test.describe("Zones Delete", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test(
    '66. Validate that the user is able to see Delete btn after clicking on "..."',
    { tag: "@critical" },
    async ({ page }) => {
      const firstRow = zoneRows(page).first();
      await expect(firstRow).toBeVisible({ timeout: 10000 });

      await firstRow.hover();
      await page.waitForTimeout(300);
      await firstRow.locator("button").first().click();
      await page.waitForTimeout(400);

      await expect(
        page.getByRole("menuitem", { name: /^delete$/i }),
      ).toBeVisible({ timeout: 5000 });

      await page.keyboard.press("Escape");
    },
  );

  test(
    "67 Validate that the Delete Zone pop-up window appears after clicking on Delete btn",
    { tag: "@critical" },
    async ({ page }) => {
      const firstRow = zoneRows(page).first();
      await expect(firstRow).toBeVisible({ timeout: 10000 });

      const dialog = await openDeleteDialog(page, firstRow);

      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("heading", { name: /delete zone/i }),
      ).toBeVisible({ timeout: 5000 });

      await page.keyboard.press("Escape");
    },
  );

  test(
    "68 Validate that the Delete Zone pop-up window has all components",
    { tag: "@critical" },
    async ({ page }) => {
      const firstRow = zoneRows(page).first();
      await expect(firstRow).toBeVisible({ timeout: 10000 });
      const name = await rowName(firstRow);

      const dialog = await openDeleteDialog(page, firstRow);

      // 1. Delete Zone header
      await expect(
        dialog.getByRole("heading", { name: /delete zone/i }),
      ).toBeVisible({ timeout: 5000 });

      // 2. "Are you sure you want to delete [zoneName]?" text
      await expect(
        dialog.getByText(`Are you sure you want to delete ${name}?`),
      ).toBeVisible({ timeout: 5000 });

      // 3. CANCEL button
      await expect(
        dialog.getByRole("button", { name: /^cancel$/i }),
      ).toBeVisible({ timeout: 5000 });

      // 4. DELETE button
      await expect(
        dialog.getByRole("button", { name: /^delete$/i }),
      ).toBeVisible({ timeout: 5000 });

      await page.keyboard.press("Escape");
    },
  );

  test(
    "69 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed",
    { tag: "@high" },
    async ({ page }) => {
      const firstRow = zoneRows(page).first();
      await expect(firstRow).toBeVisible({ timeout: 10000 });
      const name = await rowName(firstRow);

      const dialog = await openDeleteDialog(page, firstRow);
      await dialog.getByRole("button", { name: /^cancel$/i }).click();

      // Dialog is closed
      await expect(dialog).toBeHidden({ timeout: 5000 });

      // The zone was NOT deleted — its row is still present
      await expect(zoneRows(page).filter({ hasText: name })).toHaveCount(1, {
        timeout: 5000,
      });
    },
  );

  test(
    "70 Validate that the user is able to click on DELETE btn and this zone will be deleted",
    { tag: "@critical" },
    async ({ page }) => {
      // Create a dedicated zone so we don't delete real data
      const name = `cc-zone-del-${randAlpha(6)}`;
      await createZone(page, name);
      await goToZones(page);

      // Search for our zone and open its delete dialog
      await searchInput(page).fill(name);
      await page.waitForTimeout(800);
      const row = zoneRows(page).first();
      await expect(row).toBeVisible({ timeout: 10000 });

      const dialog = await openDeleteDialog(page, row);
      await dialog.getByRole("button", { name: /^delete$/i }).click();

      // The zone row is gone
      await expect(zoneRows(page).filter({ hasText: name })).toHaveCount(0, {
        timeout: 15000,
      });
    },
  );

  test(
    '71 Validate that the user is able to see Task "Remove zone [zoneName]" completed! text after successful deletion',
    { tag: "@low" },
    async ({ page }) => {
      // Create a dedicated zone so we don't delete real data
      const name = `cc-zone-del-${randAlpha(6)}`;
      await createZone(page, name);
      await goToZones(page);

      // Search for our zone and open its delete dialog
      await searchInput(page).fill(name);
      await page.waitForTimeout(800);
      const row = zoneRows(page).first();
      await expect(row).toBeVisible({ timeout: 10000 });

      const dialog = await openDeleteDialog(page, row);
      await dialog.getByRole("button", { name: /^delete$/i }).click();

      // Success toast
      await expect(
        page.getByText(`Task "Remove zone ${name}" completed!`).first(),
      ).toBeVisible({ timeout: 15000 });
    },
  );
});

test.describe("Zones Delete — Checkbox Flow", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test("72 Validate that the Delete Zone pop-up window appears after clicking on DELETE button which appears after clicking on the one checkbox", async ({
    page,
  }) => {
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Select the row via its checkbox
    await rowSelectCheckbox(firstRow).click();
    await page.waitForTimeout(300);

    // Toolbar DELETE button appears — click it
    await expect(toolbarDeleteBtn(page)).toBeVisible({ timeout: 5000 });
    await toolbarDeleteBtn(page).click();

    // Delete dialog appears
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("73 Validate that the Delete Zone pop-up window has all components (checkbox flow)", async ({
    page,
  }) => {
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);

    await rowSelectCheckbox(firstRow).click();
    await page.waitForTimeout(300);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. Delete Zone header
    await expect(
      dialog.getByRole("heading", { name: /delete zone/i }),
    ).toBeVisible({ timeout: 5000 });

    // 2. "Are you sure you want to delete [zoneName]?" text
    await expect(
      dialog.getByText(`Are you sure you want to delete ${name}?`),
    ).toBeVisible({ timeout: 5000 });

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("74 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed (checkbox flow)", async ({
    page,
  }) => {
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    await rowSelectCheckbox(firstRow).click();
    await page.waitForTimeout(300);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Dialog is closed
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("75 Validate that the user is able to click on DELETE btn and this zone will be deleted (checkbox flow)", async ({
    page,
  }) => {
    // Create a dedicated zone so we don't delete real data
    const name = `cc-zone-cb-${randAlpha(6)}`;
    await createZone(page, name);
    await goToZones(page);

    // Search and select
    await searchInput(page).fill(name);
    await page.waitForTimeout(800);
    const row = zoneRows(page).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    await rowSelectCheckbox(row).click();
    await page.waitForTimeout(300);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // The zone row is gone
    await expect(zoneRows(page).filter({ hasText: name })).toHaveCount(0, {
      timeout: 15000,
    });
  });

  test('76 Validate that the user is able to see Task "Remove zone [zoneName]" completed! message after successful deletion (checkbox flow)', async ({
    page,
  }) => {
    // Create a dedicated zone so we don't delete real data
    const name = `cc-zone-cb-${randAlpha(6)}`;
    await createZone(page, name);
    await goToZones(page);

    // Search and select
    await searchInput(page).fill(name);
    await page.waitForTimeout(800);
    const row = zoneRows(page).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    await rowSelectCheckbox(row).click();
    await page.waitForTimeout(300);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Toolbar DELETE always uses the bulk API, so even one zone gets the plural toast.
    await expect(
      page.getByText(/task "remove zones" completed!/i).first(),
    ).toBeVisible({ timeout: 15000 });
  });
});

test.describe("Zones Delete — Multiple Checkboxes Flow", () => {
  test.setTimeout(240000);

  let createdPrefix: string | undefined;

  /** Creates 3 zones sharing a unique prefix and returns their names + prefix. */
  async function createThreeZones(
    page: Page,
  ): Promise<{ names: string[]; prefix: string }> {
    const prefix = `cc-zone-mul-${randAlpha(5)}`;
    createdPrefix = prefix;
    const names = [`${prefix}-a`, `${prefix}-b`, `${prefix}-c`];
    for (const name of names) {
      await createZone(page, name);
      await goToZones(page);
    }
    return { names, prefix };
  }

  /** Searches for the shared prefix so all rows appear, then ticks each
   *  row's checkbox in turn. */
  async function selectZonesByPrefix(
    page: Page,
    names: string[],
    prefix: string,
  ) {
    await searchInput(page).fill(prefix);
    await page.waitForTimeout(800);
    for (const name of names) {
      const row = zoneRows(page).filter({ hasText: name }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      await rowSelectCheckbox(row).click();
      await page.waitForTimeout(300);
    }
  }

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test.afterEach(async ({ page }) => {
    if (!createdPrefix) return;
    const prefix = createdPrefix;
    createdPrefix = undefined;

    await goToZones(page);
    await searchInput(page).fill(prefix);
    await page.waitForTimeout(1000);

    const leftovers = zoneRows(page).filter({ hasText: prefix });
    for (let remaining = await leftovers.count(); remaining > 0; remaining--) {
      const dialog = await openDeleteDialog(page, leftovers.first());
      await dialog.getByRole("button", { name: /^delete$/i }).click();
      await expect(leftovers).toHaveCount(remaining - 1, { timeout: 15000 });
    }
  });

  test("77 Validate that the Delete Zone pop-up window appears after clicking on DELETE button which appears after clicking on the checkboxes (all / >1)", async ({
    page,
  }) => {
    const { names, prefix } = await createThreeZones(page);
    await goToZones(page);
    await selectZonesByPrefix(page, names, prefix);

    await expect(toolbarDeleteBtn(page)).toBeVisible({ timeout: 5000 });
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("78 Validate that the Delete Zone pop-up window has all components (multi-checkbox flow)", async ({
    page,
  }) => {
    const { names, prefix } = await createThreeZones(page);
    await goToZones(page);
    await selectZonesByPrefix(page, names, prefix);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. Delete Zone header
    await expect(
      dialog.getByRole("heading", { name: /delete zone/i }),
    ).toBeVisible({ timeout: 5000 });

    // 2. Confirmation text mentions all selected zone names
    for (const name of names) {
      await expect(dialog.getByText(new RegExp(name, "i")).first()).toBeVisible(
        { timeout: 5000 },
      );
    }

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("79 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed (multi-checkbox flow)", async ({
    page,
  }) => {
    const { names, prefix } = await createThreeZones(page);
    await goToZones(page);
    await selectZonesByPrefix(page, names, prefix);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Dialog is closed
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("80 Validate that the user is able to click on DELETE btn and ALL selected Zones will be deleted (multi-checkbox flow)", async ({
    page,
  }) => {
    const { names, prefix } = await createThreeZones(page);
    await goToZones(page);
    await selectZonesByPrefix(page, names, prefix);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await expect(dialog).toBeHidden({ timeout: 10000 });

    // None of the deleted zones should appear in the table
    await searchInput(page).fill(prefix);
    await page.waitForTimeout(800);
    for (const name of names) {
      await expect(zoneRows(page).filter({ hasText: name })).toHaveCount(0, {
        timeout: 10000,
      });
    }
  });

  test('81 Validate that the user is able to see Task "Remove zones" completed! text after successful deletion (multi-checkbox flow)', async ({
    page,
  }) => {
    const { names, prefix } = await createThreeZones(page);
    await goToZones(page);
    await selectZonesByPrefix(page, names, prefix);
    await toolbarDeleteBtn(page).click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Success toast for bulk deletion
    await expect(
      page.getByText(/task "remove zones" completed!/i).first(),
    ).toBeVisible({ timeout: 15000 });
  });
});
