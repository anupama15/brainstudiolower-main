import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToAttributeManagement(page: Page) {
  const { collection } = getTestTarget();

  await page.goto(`/merchandising/attributes/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

function gridRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("Attribute Management — Edit", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAttributeManagement(page);
  });

  test("AM-E-01 Validate that clicking the EDIT button opens the edit view with Metadata section, ADD NEW, SAVE and CANCEL buttons", async ({
    page,
  }) => {
    const editBtn = page
      .getByRole("grid")
      .getByRole("button", { name: /^edit$/i })
      .first();

    await expect(editBtn).toBeVisible({ timeout: 10000 });
    await editBtn.click();
    await page.waitForTimeout(800);

    // METADATA section heading
    await expect(page.getByText(/^metadata$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Either existing key/value pairs or the empty-state message
    const hasMetadata = await page.getByText(/^key:/i).first().isVisible();
    if (!hasMetadata) {
      await expect(page.getByText(/no metadata exists/i).first()).toBeVisible({
        timeout: 5000,
      });
    }

    // ADD NEW button
    await expect(
      page.getByRole("button", { name: /add new/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // SAVE button
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("AM-E-02 Validate that clicking EDIT on a row with a disabled VIEW button shows 'No metadata exists. Please add new'", async ({
    page,
  }) => {
    // A disabled VIEW means the attribute has no metadata — target that row's EDIT button
    const rowWithDisabledView = gridRows(page)
      .filter({
        has: page.locator(
          'button[disabled]:has-text("VIEW"), button[aria-disabled="true"]:has-text("VIEW"), button.Mui-disabled:has-text("VIEW")',
        ),
      })
      .first();

    await expect(rowWithDisabledView).toBeVisible({ timeout: 10000 });

    const editBtn = rowWithDisabledView
      .getByRole("button", { name: /^edit$/i })
      .first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();
    await page.waitForTimeout(800);

    await expect(
      page.getByText(/no metadata exists\.\s*please add new/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("AM-E-03 Validate that clicking EDIT on a row with an enabled VIEW button shows Key input, Value input and REMOVE button", async ({
    page,
  }) => {
    // An enabled VIEW means the attribute has existing metadata
    const rowWithEnabledView = gridRows(page)
      .filter({
        has: page.locator(
          'button:has-text("VIEW"):not([disabled]):not([aria-disabled="true"]):not(.Mui-disabled)',
        ),
      })
      .first();

    await expect(rowWithEnabledView).toBeVisible({ timeout: 10000 });

    const editBtn = rowWithEnabledView
      .getByRole("button", { name: /^edit$/i })
      .first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();
    await page.waitForTimeout(800);

    // Key label and its input field
    await expect(page.getByText(/^key:/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .locator("input[value]")
        .filter({ hasNot: page.locator('[type="checkbox"]') })
        .first(),
    ).toBeVisible({
      timeout: 5000,
    });

    // Value label and its input field
    await expect(page.getByText(/^value:/i).first()).toBeVisible({
      timeout: 5000,
    });

    // REMOVE button
    await expect(
      page.getByRole("button", { name: /^remove$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("AM-E-04 Validate that clicking ADD NEW while in edit mode disables the SAVE button", async ({
    page,
  }) => {
    const editBtn = page
      .getByRole("grid")
      .getByRole("button", { name: /^edit$/i })
      .first();

    await expect(editBtn).toBeVisible({ timeout: 10000 });
    await editBtn.click();
    await page.waitForTimeout(800);

    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeVisible({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(500);

    // Empty key/value inputs leave SAVE disabled
    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await expect(saveBtn).toBeDisabled({ timeout: 5000 });
  });

  test("AM-E-05 Validate that filling Key and Value after ADD NEW enables SAVE, and revert the added entry", async ({
    page,
  }) => {
    const TEST_KEY = "automation-test-key";
    const TEST_VALUE = "automation-test-value";

    // Remember the first row's attribute name to re-locate it after save
    const firstRow = gridRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const attrName = (
      (await firstRow.getByRole("gridcell").nth(1).textContent()) ?? ""
    ).trim();

    const editBtn = firstRow.getByRole("button", { name: /^edit$/i }).first();
    await editBtn.click();
    await page.waitForTimeout(800);

    await page
      .getByRole("button", { name: /add new/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Scope inputs to the last REMOVE button's row — that's the newly added empty entry
    const lastRemoveBtn = page
      .getByRole("button", { name: /^remove$/i })
      .last();
    await expect(lastRemoveBtn).toBeVisible({ timeout: 5000 });
    // .last() gives the innermost div containing the REMOVE button (the new metadata row)
    const newEntryRow = page
      .locator("div")
      .filter({ has: lastRemoveBtn })
      .last();
    const rowInputs = newEntryRow.locator('input[type="text"]');
    await rowInputs.first().fill(TEST_KEY);
    await page.waitForTimeout(300);
    await rowInputs.last().fill(TEST_VALUE);
    await page.waitForTimeout(300);

    // SAVE must be enabled once both fields are filled
    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeEnabled({ timeout: 5000 });
    await saveBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // ── Revert: re-open edit, remove the entry we just added ─────────────────
    const targetRow = gridRows(page).filter({ hasText: attrName }).first();
    await targetRow
      .getByRole("button", { name: /^edit$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    // Find the row whose Key input contains our test key and click its REMOVE
    const keyInput = page.locator(`input[value="${TEST_KEY}"]`).first();
    await expect(keyInput).toBeVisible({ timeout: 10000 });
    const testEntryRow = page
      .locator("div")
      .filter({ has: keyInput })
      .filter({ has: page.getByRole("button", { name: /^remove$/i }) })
      .last();
    await testEntryRow.getByRole("button", { name: /^remove$/i }).click();
    await page.waitForTimeout(500);

    const revertSave = page.getByRole("button", { name: /^save$/i }).first();
    await expect(revertSave).toBeEnabled({ timeout: 5000 });
    await revertSave.click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });

  test("AM-E-06 Validate that clicking CANCEL after EDIT + ADD NEW discards the new entry and closes the edit view", async ({
    page,
  }) => {
    const editBtn = page
      .getByRole("grid")
      .getByRole("button", { name: /^edit$/i })
      .first();

    await expect(editBtn).toBeVisible({ timeout: 10000 });
    await editBtn.click();
    await page.waitForTimeout(800);

    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeVisible({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(500);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Edit view must be gone — SAVE and CANCEL buttons should no longer be visible
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).not.toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).not.toBeVisible({ timeout: 5000 });
  });

  test("AM-E-07 Validate that toggling Dynamic Faceting, Retrievable and Part Number switches saves to the table, then revert", async ({
    page,
  }) => {
    // Target a Textual attribute so Part Number toggle is enabled
    const targetRow = gridRows(page)
      .filter({ has: page.getByRole("gridcell", { name: /^textual$/i }) })
      .first();
    await expect(targetRow).toBeVisible({ timeout: 10000 });

    // Gridcell index: 1=Name, 6=DynFaceting, 8=Retrievable, 9=PartNumber
    const cell = (row: typeof targetRow, i: number) =>
      row.getByRole("gridcell").nth(i);
    const attrName = ((await cell(targetRow, 1).textContent()) ?? "").trim();
    const origDyn = ((await cell(targetRow, 6).textContent()) ?? "").trim();
    const origRetr = ((await cell(targetRow, 8).textContent()) ?? "").trim();
    const origPart = ((await cell(targetRow, 9).textContent()) ?? "").trim();

    await targetRow
      .getByRole("button", { name: /^edit$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    for (const name of ["Dynamic Faceting", "Retrievable", "Part Number"]) {
      await targetRow.getByRole("checkbox", { name }).click();
      await page.waitForTimeout(300);
    }

    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeEnabled({ timeout: 5000 });
    await saveBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Verify each toggled value flipped in the table
    const savedRow = gridRows(page).filter({ hasText: attrName }).first();
    const newDyn = ((await cell(savedRow, 6).textContent()) ?? "").trim();
    const newRetr = ((await cell(savedRow, 8).textContent()) ?? "").trim();
    const newPart = ((await cell(savedRow, 9).textContent()) ?? "").trim();

    expect(newDyn.toLowerCase()).not.toBe(origDyn.toLowerCase());
    expect(newRetr.toLowerCase()).not.toBe(origRetr.toLowerCase());
    expect(newPart.toLowerCase()).not.toBe(origPart.toLowerCase());

    // ── Revert ───────────────────────────────────────────────────────────────
    await savedRow
      .getByRole("button", { name: /^edit$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    for (const name of ["Dynamic Faceting", "Retrievable", "Part Number"]) {
      await savedRow.getByRole("checkbox", { name }).click();
      await page.waitForTimeout(300);
    }

    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });
});
