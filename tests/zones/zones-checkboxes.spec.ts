import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";

/** The Search input on the Zones page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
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

/** Data rows of the Zones grid (excludes the header row). */
function zoneRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** The "[N] Zones Selected" text locator. */
function selectedCountText(page: Page): Locator {
  return page.getByText(/\d+\s+Zones?\s+Selected/i).first();
}

/** The header checkbox (next to the "Name" column header). */
function headerCheckbox(page: Page): Locator {
  return page.getByRole("checkbox", { name: "Select all rows" }).first();
}

/** The selection checkbox for a given row (1st checkbox, before Name). */
function rowSelectCheckbox(row: Locator): Locator {
  return row.getByRole("checkbox", { name: "Select row" }).first();
}

/** The "Copyable" toggle switch for a given row. */
function rowCopyableSwitch(row: Locator): Locator {
  return row.getByRole("switch").first();
}

/** The "COPY TO AREA" bulk-action button. */
function copyToAreaBtn(page: Page): Locator {
  return page.getByRole("button", { name: /copy to area/i }).first();
}

/** The "DELETE" bulk-action button. */
function deleteBtn(page: Page): Locator {
  return page.getByRole("button", { name: /delete/i }).first();
}

test.describe("Zones Checkboxes", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test("13 Validate that the user can select/deselect all checkboxes via clicking on the checkbox near Name column name", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // The header checkbox sits next to the "Name" column header
    const header = headerCheckbox(page);
    await expect(header).toBeVisible({ timeout: 10000 });

    // Click the header checkbox → every row checkbox becomes selected
    await header.click();
    await page.waitForTimeout(400);
    for (let i = 0; i < rowCount; i++) {
      await expect(rowSelectCheckbox(rows.nth(i))).toBeChecked({
        timeout: 5000,
      });
    }

    // Click the header checkbox again → every row checkbox becomes deselected
    await header.click();
    await page.waitForTimeout(400);
    for (let i = 0; i < rowCount; i++) {
      await expect(rowSelectCheckbox(rows.nth(i))).not.toBeChecked({
        timeout: 5000,
      });
    }
  });

  test("14 Validate that [n] Zones Selected text appears after clicking on the checkbox near Name column name", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();

    await headerCheckbox(page).click();
    await page.waitForTimeout(500);

    // "[n] Zones Selected" is shown and n equals the number of selected rows
    await expect(selectedCountText(page)).toBeVisible({ timeout: 10000 });
    const t = (await selectedCountText(page).textContent()) ?? "";
    const n = Number(t.match(/(\d+)/)?.[1] ?? -1);
    expect(n).toBe(rowCount);
  });

  test("15 Validate that COPY TO AREA btn appears after clicking on the checkbox near Name column name", async ({
    page,
  }) => {
    await expect(zoneRows(page).first()).toBeVisible({
      timeout: 10000,
    });

    await headerCheckbox(page).click();
    await page.waitForTimeout(500);

    await expect(copyToAreaBtn(page)).toBeVisible({ timeout: 10000 });
  });

  test('16 Validate that the user is able to see enabled COPY TO AREA btn if "Copyable" checkbox is turned ON for all Zones', async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();

    // Select only the zones whose "Copyable" switch is turned ON.
    let selectedCopyable = 0;
    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      if (
        await rowCopyableSwitch(row)
          .isChecked()
          .catch(() => false)
      ) {
        await rowSelectCheckbox(row).click();
        await page.waitForTimeout(150);
        selectedCopyable++;
      }
    }
    expect(
      selectedCopyable,
      "expected at least one zone with Copyable turned ON",
    ).toBeGreaterThan(0);

    // With every selected zone Copyable, COPY TO AREA is visible and enabled.
    await expect(copyToAreaBtn(page)).toBeVisible({ timeout: 10000 });
    await expect(copyToAreaBtn(page)).toBeEnabled({ timeout: 10000 });
  });

  test("18 Validate that DELETE btn appears after clicking on the checkbox near Name column name", async ({
    page,
  }) => {
    await expect(zoneRows(page).first()).toBeVisible({
      timeout: 10000,
    });

    await headerCheckbox(page).click();
    await page.waitForTimeout(500);

    await expect(deleteBtn(page)).toBeVisible({ timeout: 10000 });
  });

  test("19 Validate that the user can select/deselect checkboxes one by one via clicking on it", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const count = Math.min(3, await rows.count());
    expect(count).toBeGreaterThan(0);

    // Select one by one
    for (let i = 0; i < count; i++) {
      await rowSelectCheckbox(rows.nth(i)).click();
      await page.waitForTimeout(200);
      await expect(rowSelectCheckbox(rows.nth(i))).toBeChecked({
        timeout: 5000,
      });
    }

    // Deselect one by one
    for (let i = 0; i < count; i++) {
      await rowSelectCheckbox(rows.nth(i)).click();
      await page.waitForTimeout(200);
      await expect(rowSelectCheckbox(rows.nth(i))).not.toBeChecked({
        timeout: 5000,
      });
    }
  });

  test("20Validate that [n] Zones Selected text appears after clicking on the checkbox one by one (starting from 1st)", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const count = Math.min(3, await rows.count());
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      await rowSelectCheckbox(rows.nth(i)).click();
      await page.waitForTimeout(300);

      await expect(selectedCountText(page)).toBeVisible({ timeout: 10000 });
      const t = (await selectedCountText(page).textContent()) ?? "";
      const n = Number(t.match(/(\d+)/)?.[1] ?? -1);
      expect(n).toBe(i + 1);
    }
  });

  test("21Validate that COPY TO AREA btn appears after clicking on the checkboxes one by one (starting from 1st)", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    await rowSelectCheckbox(rows.nth(0)).click();
    await page.waitForTimeout(400);

    await expect(copyToAreaBtn(page)).toBeVisible({ timeout: 10000 });
  });

  test("23 Validate that DELETE btn appears after clicking on the checkboxes one by one (starting from 1st)", async ({
    page,
  }) => {
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    await rowSelectCheckbox(rows.nth(0)).click();
    await page.waitForTimeout(400);

    await expect(deleteBtn(page)).toBeVisible({ timeout: 10000 });
  });
});
