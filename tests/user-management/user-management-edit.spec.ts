import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToUserManagement(page: Page) {
  await page.goto("/merchandising/users");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

function userRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Opens the Edit User page by clicking the "..." menu → Edit on the first table row. */
async function openEditPageViaMenu(page: Page) {
  const firstRow = userRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /^edit$/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Opens the Edit User page by clicking the user name link in the first table row. */
async function openEditPageViaRowClick(page: Page) {
  const firstRow = userRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  const urlBefore = page.url();
  await firstRow.getByRole("gridcell").nth(1).click();
  await page.waitForFunction(
    (before) => window.location.href !== before,
    urlBefore,
    { timeout: 15000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Navigates to the Rules page for the current test collection/area. */
async function goToRulesPage(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/**
 * Opens the area dropdown on the current page, optionally searches by name,
 * and returns whether that area option is visible. Closes the dropdown afterwards.
 */
async function isAreaVisibleInDropdown(
  page: Page,
  areaName: string,
): Promise<boolean> {
  const areaSpan = page.locator('span:has-text("Area")').first();
  await expect(areaSpan).toBeVisible({ timeout: 10000 });
  await areaSpan.click({ force: true });
  await page.waitForTimeout(500);

  const areaMenu = page.locator('[role="menu"]').last();
  await expect(areaMenu).toBeVisible({ timeout: 5000 });

  const option = page.getByRole("menuitem", {
    name: new RegExp(areaName, "i"),
  });
  const visible = await option.isVisible({ timeout: 3000 }).catch(() => false);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  return visible;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("User Management — Edit", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToUserManagement(page);
  });

  test('UM-E-01[CC] Validate that the user is able to open the Edit User page via "..." → Edit', async ({
    page,
  }) => {
    await openEditPageViaMenu(page);
    await expect(page.getByText(/^edit user$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("UM-E-02[CC] Validate that the user is able to open the Edit User page by clicking the user row", async ({
    page,
  }) => {
    await openEditPageViaRowClick(page);
    await expect(page.getByText(/^edit user$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("UM-E-03[CC] Validate that the Edit User page contains all required fields", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    // Page heading
    await expect(page.getByText(/^edit user$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Name field
    await expect(page.locator('input[name="name"]').first()).toBeVisible({
      timeout: 5000,
    });

    // Email field
    await expect(page.locator('input[name="email"]').first()).toBeVisible({
      timeout: 5000,
    });

    // Role dropdown / select
    await expect(
      page
        .locator(
          '[role="combobox"], select[name="role"], [data-testid*="role"]',
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // SAVE button
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("UM-E-04[CC] Validate that the Name field is pre-filled with the existing user name", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const currentValue = await nameInput.inputValue();
    expect(currentValue.trim().length).toBeGreaterThan(0);
  });

  test("UM-E-05[CC] Validate that the Email field is pre-filled with the existing user email", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    const emailInput = page.locator('input[name="email"]').first();
    await expect(emailInput).toBeVisible({ timeout: 10000 });
    const currentValue = await emailInput.inputValue();
    expect(currentValue).toMatch(/@/);
  });

  test("UM-E-06[CC] Validate that the CANCEL button returns to the User Management list", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/\/merchandising\/users/, { timeout: 10000 });
  });

  test("UM-E-07[CC] Validate that the SAVE button is enabled when the form has valid data", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeVisible({ timeout: 10000 });
    await expect(saveBtn).toBeEnabled();
  });

  test("UM-E-08[CC] Validate that clearing the Name field disables the SAVE button or shows a validation error", async ({
    page,
  }) => {
    await openEditPageViaMenu(page);

    const nameInput = page.locator('input[name="name"]').first();
    await nameInput.click();
    await page.keyboard.press("Control+A");
    await page.keyboard.press("Delete");

    // Blur the name field to trigger validateOnBlur
    await page.keyboard.press("Tab");
    await page.waitForTimeout(800);

    // Either the SAVE button becomes disabled or a validation message appears
    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    const isDisabled = await saveBtn.isDisabled().catch(() => false);

    // MUI renders helper/error text as <p> with Mui-error class, or as role="alert"
    const nameWrapper = nameInput.locator("../..").first();
    const hasError = await nameWrapper
      .locator('[class*="error" i], [class*="Error"], [role="alert"], p')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    expect(isDisabled || hasError).toBe(true);
  });

  test.skip("UM-E-09[CC] Validate that editing the Name field and saving shows a success notification", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const targetEmail = "aaamarcin@groupby.com";
    const targetName = "aamarcin";

    // ── Helper: search for the target user and return row count ───────────
    const searchForUser = async () => {
      const searchInput = page
        .locator(
          'input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]',
        )
        .first();
      await searchInput.fill(targetEmail);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1000);
      return userRows(page).count();
    };

    // ── Helper: open the edit page for the (only) visible row ─────────────
    // Clicking td.nth(1) (email cell) navigates directly — no hover/button needed.
    const openEditForRow = async () => {
      const row = userRows(page).first();
      await expect(row).toBeVisible({ timeout: 10000 });
      const urlBefore = page.url();
      await row.getByRole("gridcell").nth(1).click();
      await page.waitForFunction(
        (before) => window.location.href !== before,
        urlBefore,
        { timeout: 15000 },
      );
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1000);
    };

    // ── Step 1: Navigate to user management and search ────────────────────
    let rowCount = await searchForUser();

    // ── Step 2: Create the user if not found ──────────────────────────────
    if (rowCount === 0) {
      await page
        .getByRole("link", { name: /create/i })
        .first()
        .click();
      await page.waitForURL(/_create/, { timeout: 20000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);

      // Select GroupBy connection (first available option)
      await page.locator("#user-connection").click();
      await page.waitForTimeout(500);
      await page
        .getByRole("option", { name: /groupby/i })
        .first()
        .click();
      await page.waitForTimeout(300);

      await page.locator('input[name="email"]').first().fill(targetEmail);
      await page.locator('input[name="name"]').first().fill(targetName);

      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(2000);
      await expect(page).toHaveURL(/\/merchandising\/users(?!\/)/, {
        timeout: 15000,
      });

      rowCount = await searchForUser();
      expect(rowCount).toBeGreaterThan(0);
    }

    // ── Step 3: Open the edit page for the target user ────────────────────
    await openEditForRow();
    const editUrl = page.url(); // capture for restore step

    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });

    const originalName = await nameInput.inputValue();

    // ── Step 4: Change the name and save ──────────────────────────────────
    await nameInput.click();
    await page.keyboard.press("End");
    await nameInput.type(" edited");
    await page.waitForTimeout(300);

    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // ── Step 5: Assert success notification and no error notification ────
    await expect(
      page.locator(".notification-content-success").first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.locator(".notification-content-error").first(),
    ).not.toBeVisible({ timeout: 3000 });

    // ── Step 6: Restore the original name via the captured edit URL ──────
    await page.goto(editUrl);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    const nameInputRestore = page.locator('input[name="name"]').first();
    await expect(nameInputRestore).toBeVisible({ timeout: 10000 });
    await nameInputRestore.fill(originalName);
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });
  test.skip("UM-E-10[CC] Validate that checking an Area checkbox is immediately reflected in the Area dropdown (TC1 - area selection)", async ({
    page,
  }) => {
    test.setTimeout(120000);

    // ── Step 1: Go to User Management and search for "marcin" ─────────────────
    await goToUserManagement(page);
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    if (await searchBox.isVisible({ timeout: 3000 }).catch(() => false)) {
      await searchBox.fill("marcin");
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1000);
    }

    // ── Step 2: Click the marcin1@gmail.com row to open Edit ──────────────────
    await expect(userRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    const userRow = userRows(page)
      .filter({ hasText: "marcin1@gmail.com" })
      .first();
    await expect(userRow).toBeVisible({ timeout: 10000 });
    await userRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
    await expect(page.getByText(/edit user/i).first()).toBeVisible({
      timeout: 10000,
    });

    // ── Step 3: Scroll to AREAS section ──────────────────────────────────────
    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    // ── Step 4: Find the first unchecked area in the test collection ─────────
    // Target the test collection (productsClothing) to ensure the area exists
    // in the Rules page dropdown after saving
    const { collection } = getTestTarget();
    const uncheckedRow = page
      .locator(".checkBox")
      .filter({ hasText: collection })
      .filter({
        has: page.locator(
          'input[type="checkbox"]:not(:checked):not([disabled])',
        ),
      })
      .first();
    await expect(uncheckedRow).toBeVisible({ timeout: 10000 });

    // Extract area name and collection name — label: "areaName (collectionName)"
    const addLabelText =
      (await uncheckedRow
        .locator(".MuiFormControlLabel-label")
        .textContent()) ?? "";
    const areaToAdd = addLabelText.split("(")[0].trim();
    const collectionName = addLabelText.match(/\(([^)]+)\)/)?.[1]?.trim() ?? "";
    expect(areaToAdd.length).toBeGreaterThan(0);

    // ── Step 5: Check the area checkbox ──────────────────────────────────────
    await uncheckedRow.scrollIntoViewIfNeeded();
    await uncheckedRow.locator(".MuiButtonBase-root").first().click();
    await page.waitForTimeout(500);
    // Verify using the area name (uncheckedRow re-evaluates after click, so re-locate by name)
    await expect(
      page
        .locator(".checkBox")
        .filter({ hasText: areaToAdd })
        .locator('input[type="checkbox"]')
        .first(),
    ).toBeChecked({ timeout: 5000 });

    // ── Step 6: Save and verify success ──────────────────────────────────────
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await expect(
      page
        .locator(
          '[role="alert"], [class*="success" i], [class*="snackbar" i], [class*="notification" i]',
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // ── Step 7: Navigate to Rules page ───────────────────────────────────────
    await page.goto("/merchandising/rules");
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // ── Step 8: Select the correct Collection if not already selected ─────────
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    if (
      collectionName &&
      (await collectionSpan.isVisible({ timeout: 5000 }).catch(() => false))
    ) {
      const collectionParentText =
        (await collectionSpan.locator("..").textContent()) ?? "";
      if (!collectionParentText.includes(collectionName)) {
        await collectionSpan.click();
        await page.waitForTimeout(500);
        await page
          .getByRole("menuitem", { name: new RegExp(collectionName, "i") })
          .first()
          .click();
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(1000);
      }
    }

    // ── Step 9: Open Area dropdown and verify it is accessible ───────────────
    // Note: For admin users, the Rules area dropdown shows only actively
    // configured areas, not all permission references. The specific area from
    // user management may or may not be in the dropdown depending on whether
    // it is a fully configured area in the Rules feature.
    const areaSpan = page.locator('span:has-text("Area")').first();
    await expect(areaSpan).toBeVisible({ timeout: 10000 });
    await areaSpan.click({ force: true });
    await page.waitForTimeout(500);

    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 5000 });

    // Hard assertion: the newly added area must appear immediately in the dropdown
    await expect(
      page.getByRole("menuitem", { name: new RegExp(areaToAdd, "i") }),
    ).toBeVisible({ timeout: 10000 });

    // Close the dropdown
    await page.keyboard.press("Escape");

    // ── Step 10: Cleanup — search marcin, open edit, uncheck the area ─────────
    await goToUserManagement(page);
    const cleanupSearch = page
      .getByRole("textbox", { name: /search/i })
      .first();
    if (await cleanupSearch.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cleanupSearch.fill("marcin");
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1000);
    }
    await expect(userRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    const cleanupRow = userRows(page)
      .filter({ hasText: "marcin1@gmail.com" })
      .first();
    await expect(cleanupRow).toBeVisible({ timeout: 10000 });
    await cleanupRow.getByRole("gridcell").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    const addedRow = page
      .locator(".checkBox")
      .filter({ hasText: areaToAdd })
      .filter({ has: page.locator('input[type="checkbox"]:checked') })
      .first();
    if (await addedRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addedRow.scrollIntoViewIfNeeded();
      await addedRow.getByRole("checkbox").click();
      await page.waitForTimeout(300);
      await page
        .getByRole("button", { name: /^save$/i })
        .first()
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
    }
  });

  test.skip("UM-E-11[CC] Validate that unchecking an Area checkbox is immediately reflected in the Area dropdown (TC2 - area deselection)", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openEditPageViaMenu(page);

    // ── Scroll to AREAS section ──────────────────────────────────────────────
    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    const { collection } = getTestTarget();

    // ── Find the first checked, non-protected area checkbox ──────────────────
    const checkedRow = page
      .locator(".checkBox")
      .filter({ hasText: collection })
      .filter({ has: page.locator('input[type="checkbox"]:checked') })
      .first();
    await expect(checkedRow).toBeVisible({ timeout: 10000 });

    // Extract area name
    const removeLabelText =
      (await checkedRow.locator(".MuiFormControlLabel-label").textContent()) ??
      "";
    const areaToRemove = removeLabelText.split("(")[0].trim();
    expect(areaToRemove.length).toBeGreaterThan(0);

    // ── Uncheck the checkbox ─────────────────────────────────────────────────
    await checkedRow.scrollIntoViewIfNeeded();
    await checkedRow.locator(".MuiButtonBase-root").first().click();
    await page.waitForTimeout(500);
    await expect(
      page
        .locator(".checkBox")
        .filter({ hasText: areaToRemove })
        .locator('input[type="checkbox"]')
        .first(),
    ).not.toBeChecked({ timeout: 5000 });

    // ── Save and verify success ──────────────────────────────────────────────
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await expect(
      page
        .locator(
          '[role="alert"], [class*="success" i], [class*="snackbar" i], [class*="notification" i]',
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // ── Verify the area no longer appears in the Rules page Area dropdown ────
    await goToRulesPage(page);
    const isVisible = await isAreaVisibleInDropdown(page, areaToRemove);
    expect(isVisible).toBe(false);

    // ── Cleanup: re-check the area to restore original state ─────────────────
    await goToUserManagement(page);
    await openEditPageViaMenu(page);
    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    const removedRow = page
      .locator(".checkBox")
      .filter({ hasText: areaToRemove })
      .filter({ has: page.locator('input[type="checkbox"]:not(:checked)') })
      .first();
    if (await removedRow.isVisible({ timeout: 3000 }).catch(() => false)) {
      await removedRow.scrollIntoViewIfNeeded();
      await removedRow.locator(".MuiButtonBase-root").first().click();
      await page.waitForTimeout(300);
      await page
        .getByRole("button", { name: /^save$/i })
        .first()
        .click();
      await page.waitForLoadState("networkidle").catch(() => {});
    }
  });

  test.skip("UM-E-12[CC] Validate that multiple Area checkbox changes are simultaneously reflected in the Area dropdown (TC4 - multiple area changes)", async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openEditPageViaMenu(page);

    // ── Scroll to AREAS section ──────────────────────────────────────────────
    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    const { collection } = getTestTarget();

    // ── Find the first unchecked area (to add) ───────────────────────────────
    const uncheckedRow = page
      .locator(".checkBox")
      .filter({ hasText: collection })
      .filter({ has: page.locator('input[type="checkbox"]:not(:checked)') })
      .first();
    await expect(uncheckedRow).toBeVisible({ timeout: 10000 });

    const addLabelText =
      (await uncheckedRow
        .locator(".MuiFormControlLabel-label")
        .textContent()) ?? "";
    const areaToAdd = addLabelText.split("(")[0].trim();
    expect(areaToAdd.length).toBeGreaterThan(0);

    // ── Find the first checked area (to remove) ──────────────────────────────
    const checkedRow = page
      .locator(".checkBox")
      .filter({ hasText: collection })
      .filter({ has: page.locator('input[type="checkbox"]:checked') })
      .first();
    await expect(checkedRow).toBeVisible({ timeout: 10000 });

    const removeLabelText =
      (await checkedRow.locator(".MuiFormControlLabel-label").textContent()) ??
      "";
    const areaToRemove = removeLabelText.split("(")[0].trim();
    expect(areaToRemove.length).toBeGreaterThan(0);

    // Confirm they are different areas
    expect(areaToAdd).not.toBe(areaToRemove);

    // ── Check one area and uncheck the other in a single edit session ─────────
    await uncheckedRow.scrollIntoViewIfNeeded();
    await uncheckedRow.locator(".MuiButtonBase-root").first().click();
    await page.waitForTimeout(300);
    await checkedRow.scrollIntoViewIfNeeded();
    await checkedRow.locator(".MuiButtonBase-root").first().click();
    await page.waitForTimeout(500);

    await expect(
      page
        .locator(".checkBox")
        .filter({ hasText: areaToAdd })
        .locator('input[type="checkbox"]')
        .first(),
    ).toBeChecked({ timeout: 5000 });
    await expect(
      page
        .locator(".checkBox")
        .filter({ hasText: areaToRemove })
        .locator('input[type="checkbox"]')
        .first(),
    ).not.toBeChecked({ timeout: 5000 });

    // ── Save and verify success ──────────────────────────────────────────────
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await expect(
      page
        .locator(
          '[role="alert"], [class*="success" i], [class*="snackbar" i], [class*="notification" i]',
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // ── Verify both changes are reflected in the Rules page Area dropdown ────
    await goToRulesPage(page);

    const addedVisible = await isAreaVisibleInDropdown(page, areaToAdd);
    expect(addedVisible).toBe(true);

    const removedVisible = await isAreaVisibleInDropdown(page, areaToRemove);
    expect(removedVisible).toBe(false);

    // ── Cleanup: reverse both changes ────────────────────────────────────────
    await goToUserManagement(page);
    await openEditPageViaMenu(page);
    await page
      .getByText(/checkbox list of areas/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    // Uncheck the area we just added
    const toUncheck = page
      .locator(".checkBox")
      .filter({ hasText: areaToAdd })
      .filter({ has: page.locator('input[type="checkbox"]:checked') })
      .first();
    if (await toUncheck.isVisible({ timeout: 3000 }).catch(() => false)) {
      await toUncheck.scrollIntoViewIfNeeded();
      await toUncheck.locator(".MuiButtonBase-root").first().click();
      await page.waitForTimeout(300);
    }

    // Re-check the area we just removed
    const toRecheck = page
      .locator(".checkBox")
      .filter({ hasText: areaToRemove })
      .filter({ has: page.locator('input[type="checkbox"]:not(:checked)') })
      .first();
    if (await toRecheck.isVisible({ timeout: 3000 }).catch(() => false)) {
      await toRecheck.scrollIntoViewIfNeeded();
      await toRecheck.locator(".MuiButtonBase-root").first().click();
      await page.waitForTimeout(300);
    }

    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });
});
